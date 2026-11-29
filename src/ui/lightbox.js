// Up-close viewer shared by the side pages (Illustrations, UI / UX): expects
// the #lightbox markup in the page. Returns openAt(index).
// onShow(index) runs every time an item is shown (open or step).
export function createLightbox(srcs, { onOpen, onStep, onClose, onShow } = {}) {
  const lb = document.getElementById("lightbox");
  const img = document.getElementById("lb-img");
  const count = document.getElementById("lb-count");
  let cur = -1;
  let lastFocus = null;

  function openAt(i, step = false) {
    cur = (i + srcs.length) % srcs.length;
    img.src = srcs[cur];
    count.textContent = `${String(cur + 1).padStart(2, "0")} / ${srcs.length}`;
    onShow && onShow(cur);
    if (lb.hidden) {
      lastFocus = document.activeElement;
      lb.hidden = false;
      requestAnimationFrame(() => lb.classList.add("open"));
      document.getElementById("lb-close").focus();
      onOpen && onOpen();
    } else if (step) {
      onStep && onStep();
    }
  }
  function close() {
    if (lb.hidden) return;
    lb.classList.remove("open");
    setTimeout(() => { lb.hidden = true; }, 350);
    if (lastFocus) lastFocus.focus();
    onClose && onClose();
  }
  document.getElementById("lb-prev").addEventListener("click", (e) => { e.stopPropagation(); openAt(cur - 1, true); });
  document.getElementById("lb-next").addEventListener("click", (e) => { e.stopPropagation(); openAt(cur + 1, true); });
  document.getElementById("lb-close").addEventListener("click", (e) => { e.stopPropagation(); close(); });
  img.addEventListener("click", (e) => e.stopPropagation());
  lb.addEventListener("click", close);
  window.addEventListener("keydown", (e) => {
    if (lb.hidden) return;
    if (e.key === "Escape") close();
    if (e.key === "ArrowRight") openAt(cur + 1, true);
    if (e.key === "ArrowLeft") openAt(cur - 1, true);
  });
  return openAt;
}
