// Binary glTF reader and WebGL 2 renderer for the Ipswich waterfront models.
async function bitmap(bytes, type="image/png") {
  const blob = new Blob([bytes], {type});
  const img = new Image();
  const url = URL.createObjectURL(blob);
  try {
    img.src = url;
    await img.decode();
    return img;
  } finally { URL.revokeObjectURL(url); }
}

async function loadGlb(bytes) {
  const header = new DataView(bytes);
  if (header.getUint32(0, true) !== 0x46546c67 || header.getUint32(8, true) !== bytes.byteLength)
    throw Error("Invalid model");
  const len = header.getUint32(12, true);
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, len)));
  const offset = 28 + len;
  function data(i) {
    const accessor = doc.accessors[i];
    const v = doc.bufferViews[accessor.bufferView];
    const Type = {5121:Uint8Array,5123:Uint16Array, 5125:Uint32Array, 5126:Float32Array}[accessor.componentType];
    return new Type(bytes, offset + v.byteOffset, v.byteLength / Type.BYTES_PER_ELEMENT);
  }
  const meshes = doc.meshes.flatMap((m,group) => m.primitives.map(p=>{
    const a=p.attributes,material=doc.materials[p.material];
    return {pos:data(a.POSITION),normal:data(a.NORMAL),index:data(p.indices),group,
      uv:a.TEXCOORD_0!==undefined?data(a.TEXCOORD_0):null,
      color:a.COLOR_0!==undefined?data(a.COLOR_0):null,
      finish:material.extras?.finish,texture:material.pbrMetallicRoughness.baseColorTexture?.index};
  }));
  const images=await Promise.all(doc.images.map(spec=>{
    const item=doc.bufferViews[spec.bufferView];
    return bitmap(new Uint8Array(bytes,offset+item.byteOffset,item.byteLength),spec.mimeType);
  }));
  return {meshes, image:images[0], images};
}

function loadGrids(bytes, width, height) {
  const size = width*height;
  const read = i => {
    const a = new Int16Array(bytes, 2*i*size, size);
    for (let k=0; k<size; ++k) if (k%width) a[k] += a[k-1];
    return a;
  };
  return {dtm:read(0), dsm:read(1), old:read(2), flags:new Uint8Array(bytes, size*6)};
}

function skirt(positions, w, h) {
  // Add cutaway sides to the terrain mesh at its outer edges.
  const perimeter = [], pos=[], index=[], normal=[];
  for (let i=0; i<positions.length; i+=3) {
    const x=positions[i], z=positions[i+2];
    if (Math.abs(x)===w/2 || Math.abs(z)===h/2)
      perimeter.push({x,z,y:positions[i+1],angle:Math.atan2(z,x)});
  }
  perimeter.sort((a,b)=>a.angle-b.angle);
  for (let i=0; i<perimeter.length; i++) {
    const a=perimeter[i], b=perimeter[(i+1)%perimeter.length], k=pos.length/3;
    pos.push(a.x,a.y,a.z, b.x,b.y,b.z, b.x,-18,b.z, a.x,-18,a.z);
    for(let j=0;j<4;j++) normal.push(Math.sign(b.z-a.z),0,Math.sign(a.x-b.x));
    index.push(k,k+1,k+2, k,k+2,k+3);
  }
  return {pos:new Float32Array(pos), index:new Uint32Array(index), normal:new Float32Array(normal)};
}

function surfaceGrid(grid, w, h) {
  const pos=new Float32Array(w*h*3), normal=new Float32Array(w*h*3);
  const index=new Uint32Array((w-1)*(h-1)*6);
  let j=0;
  for(let z=0;z<h;z++) for(let x=0;x<w;x++) {
    const k=z*w+x;
    pos[k*3]=(x===0?0:x===w-1?w:x+.5) - w/2;
    pos[k*3+1]=grid.dsm[k]/100;
    pos[k*3+2]=(z===0?0:z===h-1?h:z+.5) - h/2;
    normal[k*3]=(grid.dsm[k]-grid.dtm[k])/100;
    if(x<w-1 && z<h-1) {
      index[j++]=k;index[j++]=k+w;index[j++]=k+1;
      index[j++]=k+1;index[j++]=k+w;index[j++]=k+w+1;
    }
  }
  return {pos,normal,index};
}

function createRenderer(canvas, scenes, grids, shadow, w, h, waterLevel) {
  const g = canvas.getContext("webgl2",{antialias:true,alpha:true,premultipliedAlpha:false});
  if (!g) throw Error("WebGL 2 is unavailable");
  const program = g.createProgram();
  function shader(type, src,target=program) {
    const s=g.createShader(type);
    g.shaderSource(s,src);
    g.compileShader(s);
    if (!g.getShaderParameter(s,g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(s));
    g.attachShader(target,s);
    g.deleteShader(s);
  }
  shader(g.VERTEX_SHADER, `#version 300 es
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec2 uv0;
    layout(location=3) in vec4 vertexColor;
    out vec2 st;
    out vec3 tintColour;
    uniform bool inMirror;
    uniform float waterLevel;
    uniform vec3 rightAxis, upAxis, toCamera;
    uniform vec4 placement;
    uniform float exaggeration;
    uniform int kind;
    out vec3 n, p;
    void main(){
      p=position;
      if(inMirror) p.y=2.*waterLevel-p.y;
      st=uv0;
      tintColour=pow(vertexColor.rgb,vec3(1./2.2));
      if (kind!=2 || p.y>-17.) p.y*=exaggeration;
      n=normal;
      vec2 screen=vec2(dot(p,rightAxis),dot(p,upAxis));
      gl_Position=vec4(screen*placement.xy+placement.zw,-dot(p,toCamera)/1200.,1.);
    }`);
  shader(g.FRAGMENT_SHADER, `#version 300 es
    precision highp float; precision highp int;
    in vec3 n,p;
    uniform vec2 extent;
    uniform int kind;
    uniform float exaggeration;
    uniform bool showShadow, picking;
    uniform sampler2D atlas, shade;
    out vec4 frag;
    // Sun and dock reflections in local metres. This code only shades the illustrated view.
    uniform highp sampler2DShadow sunDepth;
    uniform sampler2D reflected, waterMask, detailNoise;
    uniform vec2 viewport;
    uniform vec3 toCamera;
    uniform bool inMirror;
    uniform int finish;
    in vec2 st;
    in vec3 tintColour;
    const vec3 sun=vec3(-.57,1.,.72);

    float sunlight(vec3 pos,vec3 normal){
      // The sun pass uses a shear to look along the light direction. Keep the
      // distribution fixed in world space when zooming, panning or exaggerating relief.
      vec3 q=pos+.09*normal;
      vec2 xy=(q.xz-sun.xz*q.y)/vec2(1120.,792.)+.5;
      vec2 px=1./vec2(textureSize(sunDepth,0));
      float depth=.5-(q.y+.13)/240.;
      float lit=0.;
      for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++)
        lit+=texture(sunDepth,vec3(xy+vec2(x,y)*px*.90,depth));
      return lit/9.;
    }

    vec3 basin(vec3 pos,vec3 base,float shadow,float dock){
      // Several directional wave scales. Mip filtering keeps ripples quiet at map scale.
      vec2 q=pos.xz;
      q.y+=.12*q.x+.26*sin(q.x*.31);
      vec3 w=texture(detailNoise,q*vec2(.0019,.0093)).rgb-.5;
      w+=.7*(texture(detailNoise,(q+w.xy*.24)*vec2(.004,.026)).rgb-.5);
      w+=.55*(texture(detailNoise,(q+w.xy*.12)*vec2(.009,.068)).rgb-.5);
      vec2 distortion=w.xy*vec2(.012,.031);
      float glint=smoothstep(.41,.82,w.g)*.55;
      float fresnel=.26+.37*pow(1.-max(0.,toCamera.y),2.);
      vec3 water=mix(vec3(.10,.28,.29),vec3(.034,.282,.32),dock);
      water=mix(water,base,0.39);
      water*=.95+0.22*w.r+0.14*w.b+.045*sin(q.x*.089+q.y*.12);
      vec2 reflectedUV=gl_FragCoord.xy/viewport+distortion;
      vec4 mirror=texture(reflected,reflectedUV);
      vec3 blueSky=vec3(.46,.65,.737);
      vec3 sky=mix(blueSky,mirror.rgb,mirror.a*dock);
      water=mix(water,sky,clamp(fresnel+.17*w.r,0.,.74));
      water*=mix(vec3(.39,.52,.59),vec3(1.),shadow);
      return water+(.055*w.b+glint)*(.24+.76*shadow);
    }

    vec3 illustrated(vec3 pos,vec3 N,vec2 uv){
      float sunAmount=inMirror ? .80 : sunlight(pos,normalize(n));
      vec3 base;
      if(kind==5){
        base=texture(atlas,uv).rgb;
        float wet=texture(waterMask,uv).r;
        if(wet>.255) return basin(pos,base,sunAmount,smoothstep(.63,.9,wet));
      }else{
        base=tintColour;
        if(kind==7) base*=texture(atlas,st).rgb;
      }
      // Diffuse skylight and warm, directional light. Glazing has a cooler reflection.
      float lambert=max(0.,dot(N,normalize(sun)));
      float ao=clamp(.68+.126*N.y,.53,.82);
      vec3 indirect=vec3(.94,.985,1.045)*ao;
      vec3 direct=vec3(1.05,.995,.90)*(.064+.448*lambert)*sunAmount;
      if(kind==5) {
        indirect*=.91;
        direct*=1.04;
        // Near-ground grain and wide joint lines fade before they can shimmer.
        vec2 metres=pos.xz;
        vec2 joint=metres*vec2(1.22,2.44);
        joint.x+=.5*mod(floor(joint.y),2.);
        vec2 edge=abs(fract(joint)-.5);
        float nearby=1.-smoothstep(.06,.23,length(fwidth(metres)));
        float seam=smoothstep(.438,.5,max(edge.x,edge.y));
        vec3 grain=texture(detailNoise,metres*.049).rgb-.5;
        float pavement=smoothstep(.49,.665,base.r)*(1.-smoothstep(.025,.08,base.g-base.r));
        base*=1.+dot(grain,vec3(.139,.077,.047))-.18*seam*nearby*pavement;
      }
      if(finish==3){
        vec2 q=pos.xz+pos.y*vec2(.82,-.59);
        float branch=texture(detailNoise,q*.005).g-.5;
        float leaf=texture(detailNoise,q*.021).r-.5;
        float speck=texture(detailNoise,q*.047).b-.5;
        base*=vec3(.88,.927,.98)*(1.+branch*.34+leaf*.51+speck*.42);
        direct+=vec3(.058,.072,.02)*sunAmount;
      }
      vec3 col=base*(indirect+direct);
      float glazing=finish==1?1.:finish==2?smoothstep(.05,.15,base.b-base.r):0.;
      if(glazing>.001){
        float rim=pow(1.-abs(clamp(dot(N,toCamera),-1.,1.)),3.);
        col=mix(col,vec3(.76,.87,.93),glazing*(.06+.21*rim+.07*sunAmount));
      }
      if(finish!=3 && kind!=5) {
        vec3 halfVector=normalize(toCamera+normalize(sun));
        col+=pow(max(0.,dot(N,halfVector)),28.)*(.032+.19*glazing)*sunAmount;
      }
      // Shoulder roll-off retains highlights on gelcoat, railings and light stone.
      vec3 excess=max(vec3(0.),col-.82);
      return min(col,vec3(.82))+excess/(1.+excess*3.0);
    }
    void main(){
      vec2 uv=p.xz/extent+.5;
      if (picking) {
        vec2 q=clamp(floor(uv*extent),vec2(0.),extent-1.);
        frag=kind==2 ? vec4(0.) : vec4(mod(q.x,256.),floor(q.x/256.),mod(q.y,256.),floor(q.y/256.)+1.)/255.;
        return;
      }
      vec3 light=normalize(vec3(-.88,1.,-.56));
      vec3 N=normalize(vec3(n.x,n.y/exaggeration,n.z));
      float illum=dot(light,N);
      vec3 col;
      if(kind==8) {
        col=vec3(.86,.30,.05);
      } else if(kind>=5) {
        col=illustrated(vec3(p.x,p.y/exaggeration,p.z),N,uv);
      } else if (kind==0) {
        col=texture(atlas,uv).rgb;
        float shadowLevel=showShadow ? texture(shade,uv).r : 0.;
        float elevationShade=clamp(.70+.43*illum,.56,1.14);
        float isWater=smoothstep(.035,.14,col.b-col.r);
        col*=mix(elevationShade,1.,isWater);
        col*=mix(vec3(1.),vec3(.59,.67,.73),shadowLevel);
      } else if (kind==1 || kind==4) {
        float roof=step(.6,N.y);
        col=mix(vec3(.82,.815,.74),vec3(1.,.984,.925),roof);
        if (kind==4) col=mix(vec3(.70,.79,.80),vec3(.78,.88,.89),roof);
        col*=.78+.33*illum;
        col+=vec3(-.035,-.012,.025)*(1.-roof);
      } else if (kind==2) {
        col=mix(vec3(.45,.50,.46),vec3(.67,.66,.53),clamp((p.y+18.)/20.,0.,1.));
        col*=.91+.15*illum;
        if (p.y < -14.5) col=vec3(.235,.32,.30);
      } else {
        vec3 Nraw=normalize(cross(dFdx(p),dFdy(p)));
        float above=max(0.,n.x);
        vec3 base=texture(atlas,uv).rgb;
        col=mix(base,vec3(.98,.91,.73),smoothstep(.65,3.,above));
        col=mix(col,vec3(.87,.49,.25),smoothstep(10.,55.,above));
        col*=.74+.35*dot(Nraw,light);
      }
      frag=vec4(col,1.);
    }`);
  g.linkProgram(program);
  if(!g.getProgramParameter(program,g.LINK_STATUS)) throw Error(g.getProgramInfoLog(program));
  g.useProgram(program);
  const u = {};
  for(const key of ["extent","kind","atlas","shade","showShadow","picking","exaggeration","placement","rightAxis","upAxis","toCamera",
      "sunDepth","reflected","inMirror","waterMask","detailNoise","viewport","finish","waterLevel"])
    u[key]=g.getUniformLocation(program,key);
  const anisotropy=g.getExtension("EXT_texture_filter_anisotropic");
  const textureLimit=g.getParameter(g.MAX_TEXTURE_SIZE);
  function texture(image,repeat=false) {
    if(Math.max(image.width,image.height)>textureLimit){
      const scale=textureLimit/Math.max(image.width,image.height);
      const smaller=document.createElement("canvas");
      smaller.width=Math.round(image.width*scale);
      smaller.height=Math.round(image.height*scale);
      smaller.getContext("2d").drawImage(image,0,0,smaller.width,smaller.height);
      image=smaller;
    }
    const t=g.createTexture();
    g.bindTexture(g.TEXTURE_2D,t);
    g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,image);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,repeat?g.REPEAT:g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,repeat?g.REPEAT:g.CLAMP_TO_EDGE);
    if(anisotropy)g.texParameterf(g.TEXTURE_2D,anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,g.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
    g.generateMipmap(g.TEXTURE_2D);
    return t;
  }
  function geometry(mesh) {
    const vao=g.createVertexArray();
    g.bindVertexArray(vao);
    [mesh.pos,mesh.normal,mesh.uv,mesh.color].forEach((data,i)=>{
      if(!data)return;
      g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());
      g.bufferData(g.ARRAY_BUFFER,data,g.STATIC_DRAW);
      g.enableVertexAttribArray(i);
      g.vertexAttribPointer(i,[3,3,2,4][i],i===3?g.UNSIGNED_BYTE:g.FLOAT,i===3,0,0);
    });
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,g.createBuffer());
    g.bufferData(g.ELEMENT_ARRAY_BUFFER,mesh.index,g.STATIC_DRAW);
    return {vao, count:mesh.index.length, type:mesh.index instanceof Uint32Array?g.UNSIGNED_INT:g.UNSIGNED_SHORT};
  }
  function draw(mesh,kind) {
    g.uniform1i(u.kind,kind);
    g.bindVertexArray(mesh.vao);
    g.drawElements(g.TRIANGLES,mesh.count,mesh.type,0);
  }
  const gpu = scenes.map(s=>({
    ground:geometry(s.meshes[0]), sides:geometry(skirt(s.meshes[0].pos,w,h)), tex:texture(s.image)
  }));
  const bank=geometry(scenes[0].meshes[1]);
  const buildings=geometry(scenes[1].meshes[1]), harbour=geometry(scenes[1].meshes[2]);
  let raw=null, rawSides=null;
  g.activeTexture(g.TEXTURE1);
  texture(shadow);
  g.activeTexture(g.TEXTURE0);
  g.uniform1i(u.atlas,0);
  g.uniform1i(u.shade,1);
  g.uniform2f(u.extent,w,h);
  const illustrated=scenes[2], materials=illustrated.images.map((img,i)=>i?texture(img,true):gpu[2].tex);
  const objects=illustrated.meshes.slice(1).map(mesh=>({
    ...geometry(mesh), tex:materials[mesh.texture]||null,
    finish:mesh.finish==="glazing"?1:mesh.finish==="canopy"?3:mesh.texture?2:0
  }));
  function furnishings(){
    for(const item of objects){
      if(item.tex)g.bindTexture(g.TEXTURE_2D,item.tex);
      g.uniform1i(u.finish,item.finish);
      draw(item,item.tex?7:6);
    }
  }
  function bindUnit(i,t){
    g.activeTexture(g.TEXTURE0+i);
    g.bindTexture(g.TEXTURE_2D,t);
    g.activeTexture(g.TEXTURE0);
  }
  function field(width,height,format,channels,type,data=null,wrap=g.CLAMP_TO_EDGE) {
    const tex=g.createTexture();
    g.bindTexture(g.TEXTURE_2D,tex);
    g.texImage2D(g.TEXTURE_2D,0,format,width,height,0,channels,type,data);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,wrap);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,wrap);
    return tex;
  }
  const mask=Uint8Array.from(grids.flags,k=>k&1?255:k&2?128:0);
  bindUnit(4,field(w,h,g.R8,g.RED,g.UNSIGNED_BYTE,mask));
  let seed=931;
  const noise=Uint8Array.from({length:256*256*4},()=>{
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed>>>24;
  });
  const grain=field(256,256,g.RGBA8,g.RGBA,g.UNSIGNED_BYTE,noise,g.REPEAT);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
  g.generateMipmap(g.TEXTURE_2D);
  bindUnit(5,grain);
  g.uniform1i(u.sunDepth,2);
  g.uniform1i(u.reflected,3);
  g.uniform1i(u.waterMask,4);
  g.uniform1i(u.detailNoise,5);
  g.uniform1f(u.waterLevel,waterLevel);
  g.enable(g.DEPTH_TEST);
  g.disable(g.DITHER);

  // A single reusable orthographic sun pass. The camera can move without rebuilding it.
  const sun=g.createProgram();
  shader(g.VERTEX_SHADER,`#version 300 es
    layout(location=0) in vec3 position;
    void main(){
      vec2 xy=(position.xz-vec2(-.57,.72)*position.y)/vec2(560.,396.);
      gl_Position=vec4(xy,-position.y/120.,1.);
    }`,sun);
  shader(g.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    void main(){}`,sun);
  g.linkProgram(sun);
  if(!g.getProgramParameter(sun,g.LINK_STATUS))throw Error(g.getProgramInfoLog(sun));
  const depthWidth=Math.min(g.getParameter(g.MAX_TEXTURE_SIZE),innerWidth<=640?2048:4096);
  const depthHeight=Math.floor(depthWidth*.75);
  const depth=field(depthWidth,depthHeight,g.DEPTH_COMPONENT24,g.DEPTH_COMPONENT,g.UNSIGNED_INT);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_COMPARE_FUNC,g.LEQUAL);
  const sky=g.createFramebuffer();
  g.bindFramebuffer(g.FRAMEBUFFER,sky);
  g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,depth,0);
  g.drawBuffers([g.NONE]);
  g.readBuffer(g.NONE);
  if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE) throw Error("Sun buffer incomplete");
  g.viewport(0,0,depthWidth,depthHeight);
  g.clear(g.DEPTH_BUFFER_BIT);
  g.useProgram(sun);
  g.enable(g.POLYGON_OFFSET_FILL);
  g.polygonOffset(.95,1.);
  for(const item of [gpu[2].ground,...objects]){
    g.bindVertexArray(item.vao);
    g.drawElements(g.TRIANGLES,item.count,item.type,0);
  }
  g.disable(g.POLYGON_OFFSET_FILL);
  g.bindFramebuffer(g.FRAMEBUFFER,null);
  g.deleteFramebuffer(sky);
  g.deleteProgram(sun);
  g.useProgram(program);
  bindUnit(2,depth);

  // Render inverted waterfront geometry to a smaller buffer at the basin water level.
  const basin=g.createFramebuffer(), basinZ=g.createRenderbuffer();
  let reflection=null, mirrorW=0, mirrorH=0;
  function mirror(W,H){
    const factor=Math.min(.63,1344/W,968/H);
    const rw=Math.max(1,Math.round(factor*W)),rh=Math.max(1,Math.round(factor*H));
    g.bindFramebuffer(g.FRAMEBUFFER,basin);
    if(rw!==mirrorW||rh!==mirrorH){
      if(reflection)g.deleteTexture(reflection);
      reflection=field(rw,rh,g.RGBA8,g.RGBA,g.UNSIGNED_BYTE);
      g.bindRenderbuffer(g.RENDERBUFFER,basinZ);
      g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT24,rw,rh);
      g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,basinZ);
      g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,reflection,0);
      if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error("Dock buffer incomplete");
      mirrorW=rw;mirrorH=rh;
    }
    bindUnit(3,grain);
    g.bindTexture(g.TEXTURE_2D,grain);
    g.disable(g.SCISSOR_TEST);
    g.viewport(0,0,rw,rh);
    g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
    g.uniform1i(u.inMirror,1);
    furnishings();
    g.uniform1i(u.inMirror,0);
    g.bindFramebuffer(g.FRAMEBUFFER,null);
    g.enable(g.SCISSOR_TEST);
    g.viewport(0,0,W,H);
    bindUnit(3,reflection);
  }
  bindUnit(3,grain);
  g.bindTexture(g.TEXTURE_2D,grain);
  g.enable(g.SCISSOR_TEST);
  function render(cam, state, pick=null) {
    const W=canvas.width,H=canvas.height;
    g.viewport(0,0,W,H);
    g.uniform3fv(u.rightAxis,cam.right);
    g.uniform3fv(u.upAxis,cam.up);
    g.uniform3fv(u.toCamera,cam.forward);
    g.uniform1f(u.exaggeration,state.height);
    g.uniform4f(u.placement,2*cam.scale/cam.width,2*cam.scale/cam.height,
                2*cam.cx/cam.width-1,1-2*cam.cy/cam.height);
    g.uniform1i(u.picking,pick?1:0);
    g.uniform2f(u.viewport,W,H);
    if(cam.fraction<1 && !pick) mirror(W,H);
    const split=Math.round(cam.fraction*W);
    const px=pick?Math.floor(pick[0]*W/cam.width):0, py=pick?H-1-Math.floor(pick[1]*H/cam.height):0;
    for(let i=0;i<2;i++) {
      const from=i===0?0:split, to=i===0?split:W;
      if(to<=from || (pick && (px<from || px>=to))) continue;
      if(pick) g.scissor(px,py,1,1); else g.scissor(from,0,to-from,H);
      g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
      // The right side of the comparison always shows the finished waterfront.
      const layer=i===0?state.layer:"detail";
      const detailed=layer==="detail", historical=layer==="past", massing=layer==="blocks";
      const model=gpu[detailed?2:historical?0:1];
      g.bindTexture(g.TEXTURE_2D,model.tex);
      g.uniform1i(u.showShadow,massing?1:0);
      if(layer==="dsm") {
        if(!raw) {
          const data=surfaceGrid(grids,w,h);
          raw=geometry(data);
          rawSides=geometry(skirt(data.pos,w,h));
        }
        draw(rawSides,2);
        draw(raw,3);
      } else {
        draw(model.sides,2);
        g.uniform1i(u.finish,0);
        draw(model.ground,detailed?5:0);
        if(historical)draw(bank,8);
        if(detailed)furnishings();
        if(massing) {draw(buildings,1);draw(harbour,4);}
      }
    }
    if(pick) {
      const pixel=new Uint8Array(4);
      g.readPixels(px,py,1,1,g.RGBA,g.UNSIGNED_BYTE,pixel);
      const x=pixel[0]+pixel[1]*256,z=pixel[2]+(pixel[3]-1)*256;
      return (x<w && z>=0 && z<h) ? z*w+x : -1;
    }
  }
  return {render};
}


export {bitmap,loadGlb,loadGrids,createRenderer};
