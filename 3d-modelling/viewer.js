const $ = id => document.getElementById(id);
const all = selector => Array.from(document.querySelectorAll(selector));
const clamp = (value,min,max) => Math.max(min, Math.min(value,max));
const explorer = $("explorer"), stage = $("stage"), canvas = $("world");
const views = all("[data-view]"), divider = $("divider");
const coarse = matchMedia("(pointer: coarse)");
const small = matchMedia("(max-width: 640px)");
const state = {height:1, layer:"detail", compare:false, split:.5};
let renderer, grids, frame, tipTimeout, requested = "marina";
let phase = "preview";
let pose = null;
let resetCompare = false;
const rad = Math.PI/180;

// The survey is aligned to British National Grid easting 616120 to 617080,
// northing 243660 to 244300. Model Y is height OD and Z increases south.
const W = 960, H = 640, west = 616120, north = 244300;
const cameras = {
  // East and north relative to 616000, 244000. Height, yaw, pitch and framing in metres.
  marina: [742,41,6,-26,21,200,80],
  house: [692,75,12,-5,19,78,42],
  yachts: [815,56,4,-38,22,60,32],
  east: [889,44,7,-20,22,195,84],
  overview: [600,-20,3,-16,41,1180,655]
};
const portrait = {
  marina: [711,42,7,-26,27,109,105],
  house: [692,75,12,-5,23,69,64],
  yachts: [815,56,4,-38,25,42,48],
  east: [889,44,7,-20,26,121,118],
  overview: [600,-20,3,-76,59,900,1125]
};

const steps = all("#steps details");
for (const [index, step] of steps.entries()) {
  step.addEventListener("toggle", () => {
    if (!step.open) return;
    steps.forEach(other => { if (other !== step) other.open = false; });
    const {shot,caption,alt} = step.dataset;
    $("process-image").src = "media/process-" + shot + ".webp";
    $("process-image").alt = alt;
    $("step-label").textContent = "0" + (index+1) + " / 04";
    $("step-title").textContent = caption;
  });
}
function markLocation() {
  const current = location.hash || "#model";
  for (const link of all(".head-row nav a")) {
    if (link.hash === current) link.setAttribute("aria-current","location");
    else link.removeAttribute("aria-current");
  }
}
markLocation();
addEventListener("hashchange", markLocation);

function hint(message) {
  $("tip").textContent = message;
  $("tip").hidden = false;
  clearTimeout(tipTimeout);
  tipTimeout = setTimeout(() => { $("tip").hidden = true; }, 2200);
}
function updateHints() {
  if (phase === "gallery") {
    $("hints").textContent = "Model previews";
    return;
  }
  $("hints").textContent = coarse.matches || small.matches
    ? "Drag to orbit · Pinch to zoom · Tap to inspect"
    : "Drag to orbit  ·  Shift-drag to pan  ·  Scroll to zoom  ·  Click to inspect";
}
function changePhase(next) {
  phase = next;
  explorer.dataset.state = next;
  canvas.tabIndex = next === "live" ? 0 : -1;
  canvas.setAttribute("aria-hidden", next !== "live");
  $("tools").hidden = next !== "live";
  $("camera-bar").hidden = next === "preview";
  $("entry").hidden = next !== "preview";
  $("progress").hidden = next !== "loading";
  explorer.setAttribute("aria-busy", next === "loading");
  updateHints();
}

function preview(name) {
  const descriptions = {
    marina:"The Wet Dock, looking towards the Old Custom House",
    house:"Brick and stone exterior of the Old Custom House from the water",
    yachts:"Close view of modelled yachts, ropes and pontoons",
    east:"Quayside buildings along the eastern part of the waterfront",
    overview:"Full extent of the 3D model, including the Wet Dock and New Cut"
  };
  const img = $("cover").querySelector("img");
  $("cover").querySelector("source").srcset = name === "marina"
    ? "media/portrait.webp" : "media/" + name + ".webp";
  img.src = "media/" + (name === "marina" ? "cover" : name) + ".webp";
  img.alt = descriptions[name];
  img.classList.toggle("wide", name === "overview");
}

// Transfer compressed GLBs. A server may already have decoded the gzip layer.
async function asset(file) {
  const response = await fetch("scene/" + file);
  if (!response.ok) throw Error("Could not load " + file + " (" + response.status + ")");
  const data = await response.arrayBuffer();
  const header = new Uint8Array(data,0,2);
  if (header[0] !== 31 || header[1] !== 139) return data;
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).arrayBuffer();
}
async function launch() {
  if (phase === "loading" || phase === "live") return;
  $("notice").hidden = true;
  const gl = canvas.getContext("webgl2",{antialias:true,alpha:true,premultipliedAlpha:false});
  if (!gl || !window.DecompressionStream) {
    changePhase("gallery");
    $("notice").textContent = "Browse five views of the model here. For interactive 3D, open this page in a recent browser with WebGL 2 enabled.";
    $("notice").hidden = false;
    selectCamera(requested);
    return;
  }
  $("progress").textContent = "Loading the waterfront…";
  changePhase("loading");
  try {
    const {bitmap,loadGlb,loadGrids,createRenderer} = await import("./engine.js");
    const [modern,blocks,past,survey,shadow] = await Promise.all([
      asset("modern.glb.gz").then(loadGlb),
      asset("massing.glb.gz").then(loadGlb),
      asset("c1400.glb.gz").then(loadGlb),
      asset("survey.bin.gz"),
      asset("shade.png").then(data => bitmap(data))
    ]);
    $("progress").textContent = "Drawing the marina…";
    grids = loadGrids(survey,W,H);
    renderer = createRenderer(canvas,[past,blocks,modern],grids,shadow,W,H,1.85);
    selectCamera(requested);
    draw();
    if (gl.isContextLost()) throw Error("Graphics unavailable");
    changePhase("live");
  } catch (error) {
    console.warn("Waterfront preview", error);
    changePhase("gallery");
    selectCamera(requested);
    $("notice").textContent = "The interactive scene couldn’t load. The five model previews are available here. ";
    const retry = document.createElement("button");
    retry.textContent = "Try again";
    retry.type = "button";
    retry.addEventListener("click", () => location.reload());
    $("notice").append(retry);
    $("notice").hidden = false;
  }
}

function selectCamera(name) {
  requested = name;
  views.forEach(button => button.setAttribute("aria-pressed", button.dataset.view === name));
  $("reading").hidden = true;
  if (phase === "gallery") {
    preview(name);
    return;
  }
  const upright = stage.clientHeight > stage.clientWidth * 1.06;
  const [e,n,h,heading,tilt,span,depth] = (upright ? portrait : cameras)[name];
  pose = {e,n,h,yaw:heading*rad,pitch:tilt*rad,span,depth,zoom:1,fixed:true};
  redraw();
}
function camera() {
  const width = stage.clientWidth, height = stage.clientHeight;
  const {e,n,h,yaw,pitch,span,depth,zoom} = pose;
  const a = Math.sin(yaw), b = Math.cos(yaw), c = Math.cos(pitch), d = Math.sin(pitch);
  const right = [b,0,-a], up = [-a*d,c,-b*d], forward = [a*c,d,b*c];
  const x = e-600, z = -20-n;
  const scale = Math.min(width/span,height/depth) * zoom;
  const cx = width/2 - (x*b-z*a)*scale;
  const cy = height/2 + (-x*a*d+h*c-z*b*d)*scale;
  const fraction = state.compare ? state.split : state.layer === "detail" ? 0 : 1;
  return {width,height,right,up,forward,scale,cx,cy,fraction};
}
function draw() {
  frame = 0;
  if (!renderer || !pose || !stage.clientWidth || !stage.clientHeight) return;
  const cam = camera();
  const budget = coarse.matches ? 1800000 : 3700000;
  const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(budget/(cam.width*cam.height)));
  const width = Math.round(cam.width*dpr), height = Math.round(cam.height*dpr);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  renderer.render(cam,state);
  const length = [500,200,100,50,20,10,5,2,1,.5].find(x => x*cam.scale <= Math.min(110,cam.width*.20)) || .5;
  $("scale-caption").textContent = length + " m";
  $("scale-line").style.width = length*cam.scale + "px";
}
function redraw() {
  if (!frame && phase === "live") frame = requestAnimationFrame(draw);
}
new ResizeObserver(() => {
  if (state.compare && stage.clientWidth) setSplit(state.split);
  if (pose?.fixed && phase === "live") selectCamera(requested);
  else redraw();
  updateHints();
}).observe(stage);
window.addEventListener("pageshow", redraw);

function manual() {
  pose.fixed = false;
  views.forEach(button => button.setAttribute("aria-pressed", "false"));
  $("reading").hidden = $("tip").hidden = true;
  redraw();
}
function orbit(dx,dy) {
  pose.yaw -= dx*.006;
  pose.pitch = clamp(pose.pitch+dy*.005,13*rad,Math.PI/2);
  manual();
}
function pan(dx,dy) {
  const {scale} = camera();
  const across = -dx/scale, along = dy/(scale*Math.sin(pose.pitch));
  const a = Math.sin(pose.yaw), b = Math.cos(pose.yaw);
  pose.e = clamp(pose.e+b*across-a*along,120,1080);
  pose.n = clamp(pose.n+a*across+b*along,-340,300);
  manual();
}
function zoom(factor,x,y) {
  const {width,height,scale} = camera();
  const fit = Math.min(width/1180,height/655);
  const next = clamp(scale*factor,fit*.76,Math.max(25,width/16))/scale;
  pose.zoom *= next;
  pan(((x ?? width/2)-width/2)*(1-next), ((y ?? height/2)-height/2)*(1-next));
}

function setSplit(fraction) {
  const margin = 24/stage.clientWidth;
  const other = ($("reset").offsetWidth+parseFloat(getComputedStyle(explorer).getPropertyValue("--edge"))+23)/stage.clientWidth;
  state.split = clamp(fraction,margin,1-other);
  const percent = state.split*100;
  divider.style.left = percent + "%";
  divider.setAttribute("aria-valuemin", Math.round(margin*100));
  divider.setAttribute("aria-valuemax", Math.round(100-other*100));
  divider.setAttribute("aria-valuenow", Math.round(percent));
  $("reading").hidden = true;
  redraw();
}
function updateLayers() {
  $("surface").value = state.layer;
  $("compare").setAttribute("aria-pressed",state.compare);
  divider.hidden = !state.compare;
  const label = $("surface").selectedOptions[0].textContent;
  const note = state.layer === "past" ? "c. 1400 · Proposed shoreline" : label;
  $("layer-note").hidden = !state.compare && state.layer !== "past";
  $("layer-note").textContent = note + (state.compare ? "  |  Textured 3D" : "");
  $("reading").hidden = true;
  redraw();
}
$("surface").addEventListener("change", ({target}) => {
  state.layer = target.value;
  resetCompare = false;
  if (state.layer === "detail") state.compare = false;
  if (state.layer === "past") selectCamera("overview");
  updateLayers();
});
$("compare").addEventListener("click", () => {
  state.compare = !state.compare;
  if (state.compare) {
    resetCompare = state.layer === "detail";
    if (resetCompare) state.layer = "blocks";
    setSplit(.5);
  } else if (resetCompare) state.layer = "detail";
  updateLayers();
});
divider.addEventListener("pointerdown", event => divider.setPointerCapture(event.pointerId));
divider.addEventListener("pointermove", event => {
  if (!divider.hasPointerCapture(event.pointerId)) return;
  setSplit((event.clientX-stage.getBoundingClientRect().left)/stage.clientWidth);
});
divider.addEventListener("keydown", event => {
  const step = event.shiftKey ? .1 : .02;
  const values = {ArrowLeft:state.split-step,ArrowRight:state.split+step,Home:0,End:1};
  if (!Object.hasOwn(values,event.key)) return;
  event.preventDefault();
  setSplit(values[event.key]);
});

function inspect(x,y) {
  const k = renderer.render(camera(),state,[x,y]);
  redraw();
  $("reading").hidden = k < 0;
  if (k < 0) return;
  const e = west+k%W+.5, n = north-Math.floor(k/W)-.5;
  $("position").textContent = "E " + e + "  ·  N " + n;
  $("read-ground").textContent = (grids.dtm[k]/100).toFixed(2) + " m";
  $("read-surface").textContent = (grids.dsm[k]/100).toFixed(2) + " m";
  const water = grids.flags[k]&3;
  const earlier = state.layer === "past" && (!state.compare || x < stage.clientWidth*state.split);
  const note = earlier ? "Proposed " + (grids.flags[k]&4 ? "tide" : "land") + " c. 1400 ≈ " +
    (grids.old[k]/100).toFixed(1) + " m OD. " : "";
  $("reading-note").textContent = note + (water
    ? "Modern heights in metres OD over water. They do not give riverbed depth."
    : "Modern survey heights relative to Ordnance Datum.");
}
$("close-reading").onclick = () => {
  $("reading").hidden = true;
  canvas.focus({preventScroll:true});
};

const touches = new Map();
let press;
const position = event => {
  const rect = stage.getBoundingClientRect();
  return {x:event.clientX-rect.left,y:event.clientY-rect.top};
};
function pair() {
  const [a,b] = touches.values();
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,gap:Math.hypot(a.x-b.x,a.y-b.y)};
}
canvas.oncontextmenu = event => event.preventDefault();
canvas.addEventListener("pointerdown", event => {
  if (phase !== "live" || touches.size >= 2) return;
  canvas.focus({preventScroll:true});
  canvas.setPointerCapture(event.pointerId);
  canvas.classList.add("dragging");
  const point = position(event);
  touches.set(event.pointerId,point);
  press = touches.size === 1 && event.button === 0 && !event.shiftKey ? point : null;
  $("tip").hidden = true;
});
canvas.addEventListener("pointermove", event => {
  const last = touches.get(event.pointerId);
  if (!last) return;
  const point = position(event);
  if (touches.size === 2) {
    const old = pair();
    touches.set(event.pointerId,point);
    const next = pair();
    if (old.gap > 4 && next.gap > 4) zoom(next.gap/old.gap,old.x,old.y);
    pan(next.x-old.x,next.y-old.y);
    return;
  }
  if (press && Math.hypot(point.x-press.x,point.y-press.y) < 4) return;
  press = null;
  touches.set(event.pointerId,point);
  const move = event.shiftKey || (event.buttons&6) ? pan : orbit;
  move(point.x-last.x,point.y-last.y);
});
function release(event) {
  if (!touches.delete(event.pointerId)) return;
  if (event.type === "pointerup" && press) inspect(press.x,press.y);
  press = null;
  if (!touches.size) canvas.classList.remove("dragging");
}
for (const type of ["pointerup","pointercancel","lostpointercapture"]) canvas.addEventListener(type,release);
canvas.addEventListener("wheel",event => {
  if (phase !== "live") return;
  if (document.activeElement !== canvas && !isExpanded() && !event.ctrlKey && !event.metaKey) {
    hint("Click the model to enable scroll zoom");
    return;
  }
  event.preventDefault();
  const {x,y} = position(event);
  const delta = event.deltaY*(event.deltaMode === 1 ? 16 : 1);
  zoom(Math.exp(-clamp(delta,-170,170)*.0024),x,y);
},{passive:false});
canvas.addEventListener("keydown", event => {
  const arrows = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  if (Object.hasOwn(arrows,event.key)) {
    const [x,y] = arrows[event.key];
    if (event.shiftKey) pan(x*35,y*35);
    else orbit(x*18,y*18);
  } else if (event.key === "Home") selectCamera(requested);
  else if (event.key === "+" || event.key === "=") zoom(1.25);
  else if (event.key === "-") zoom(.8);
  else if (event.key === "Enter") inspect(stage.clientWidth/2,stage.clientHeight/2);
  else return;
  event.preventDefault();
});

function isExpanded() {
  return document.fullscreenElement === explorer || explorer.classList.contains("expanded");
}
function updateExpand() {
  const expanded = isExpanded();
  const label = expanded ? "Exit full screen" : "Full screen";
  $("fullscreen").setAttribute("aria-label", label);
  $("fullscreen").title = label;
  $("fullscreen").querySelector("use").setAttribute("href",expanded ? "#reduce-icon" : "#expand-icon");
  document.documentElement.classList.toggle("expanded",expanded);
  for (const el of all("header, footer, main > section:not(.hero), .hero .shell > :not(#explorer)")) el.inert = expanded;
  redraw();
}
async function toggleExpand() {
  if (document.fullscreenElement === explorer) await document.exitFullscreen();
  else if (explorer.classList.contains("expanded")) explorer.classList.remove("expanded");
  else {
    try { await explorer.requestFullscreen(); }
    catch { explorer.classList.add("expanded"); }
  }
  updateExpand();
}
document.addEventListener("fullscreenchange",updateExpand);
document.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;
  if (explorer.classList.contains("expanded")) toggleExpand();
  $("reading").hidden = true;
  canvas.blur();
});
$("fullscreen").onclick = toggleExpand;
$("zoom-in").onclick = () => zoom(1.3);
$("zoom-out").onclick = () => zoom(1/1.3);
$("reset").onclick = () => selectCamera(requested);
views.forEach(button => button.onclick = () => selectCamera(button.dataset.view));
$("launch").onclick = launch;

all("[data-camera]").forEach(link => link.addEventListener("click", event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  state.layer = "detail";
  state.compare = false;
  updateLayers();
  selectCamera(link.dataset.camera);
  if (phase === "preview") launch();
  explorer.scrollIntoView({block:"center"});
  views.find(button => button.dataset.view === requested).focus({preventScroll:true});
}));
canvas.addEventListener("webglcontextlost", event => {
  event.preventDefault();
  renderer = null;
  changePhase("gallery");
  selectCamera(requested);
  $("notice").textContent = "3D rendering paused. Browse the previews while graphics recover.";
  $("notice").hidden = false;
  if (isExpanded()) toggleExpand();
});
canvas.addEventListener("webglcontextrestored",launch);
if (navigator.connection?.saveData || coarse.matches || small.matches) changePhase("preview");
else launch();
