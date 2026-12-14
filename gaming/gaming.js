const players = document.querySelectorAll("audio, video");
for (const player of players) {
  player.addEventListener("play", () => {
    for (const other of players) {
      if (other !== player && !other.paused) other.pause();
    }
  });
}

const viewer = document.querySelector(".banners-viewer");
if (typeof viewer?.showModal === "function") {
  const links = [...document.querySelectorAll("[data-gallery]")];
  const title = viewer.querySelector("h2");
  const caption = viewer.querySelector(".banners-viewer-caption");
  const canvas = viewer.querySelector(".banners-viewer-canvas");
  const detail = canvas.querySelector("img");
  const close = viewer.querySelector('[data-viewer="close"]');
  const zoom = viewer.querySelector('[data-viewer="zoom"]');
  let gallery = [];
  let index = 0;
  let trigger;

  function setZoom(enabled) {
    canvas.classList.toggle("is-zoomed", enabled);
    zoom.setAttribute("aria-pressed", String(enabled));
    zoom.textContent = enabled ? "Fit artwork" : "Zoom in";
    canvas.scrollTo(
      enabled ? (canvas.scrollWidth - canvas.clientWidth) / 2 : 0,
      enabled ? (canvas.scrollHeight - canvas.clientHeight) / 2 : 0
    );
  }

  function showArtwork(offset) {
    index = (index + offset + gallery.length) % gallery.length;
    const link = gallery[index];
    const thumbnail = link.querySelector("img");
    const label = link.parentElement.querySelector("figcaption");
    title.textContent = label.querySelector("h5").textContent;
    caption.textContent = label.querySelector("p:not([class])")?.textContent ?? thumbnail.alt;
    setZoom(false);
    detail.alt = thumbnail.alt;
    detail.style.setProperty("--art-width", `${thumbnail.getAttribute("width")}px`);
    detail.src = link.href;
  }

  for (const link of links) {
    link.addEventListener("click", event => {
      if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      trigger = link;
      gallery = links.filter(item => item.dataset.gallery === link.dataset.gallery);
      index = gallery.indexOf(link);
      for (const player of players) {
        if (!player.paused) player.pause();
      }
      showArtwork(0);
      viewer.showModal();
      close.focus();
    });
  }

  close.addEventListener("click", () => viewer.close());
  zoom.addEventListener("click", () => setZoom(!canvas.classList.contains("is-zoomed")));
  viewer.querySelector('[data-viewer="previous"]').addEventListener("click", () => showArtwork(-1));
  viewer.querySelector('[data-viewer="next"]').addEventListener("click", () => showArtwork(1));

  viewer.addEventListener("keydown", event => {
    if (event.target === canvas && canvas.classList.contains("is-zoomed")) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      showArtwork(event.key === "ArrowLeft" ? -1 : 1);
    }
  });

  viewer.addEventListener("close", () => {
    detail.removeAttribute("src");
    trigger.focus({ preventScroll: true });
  });
}
