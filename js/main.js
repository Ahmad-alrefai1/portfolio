// Swap each grey .ph placeholder for its original once that file exists in
// assets/img/. Missing files simply leave the placeholder grey.
const IMG_DIR = "assets/img/";

function loadPlaceholders() {
  document.querySelectorAll(".ph[data-img]").forEach((slot) => {
    const img = new Image();
    img.alt = slot.dataset.alt || "";
    img.decoding = "async";
    img.addEventListener("load", () => {
      slot.append(img);
      slot.classList.add("has-img");
    });
    img.src = IMG_DIR + slot.dataset.img;
  });
}

// Highlight the case-study side-nav entry whose section is on screen.
function trackSideNav() {
  const links = [...document.querySelectorAll(".side-nav a[href^='#']")];
  if (!links.length) return;

  const byId = new Map(links.map((a) => [a.hash.slice(1), a]));
  const setActive = (id) =>
    links.forEach((a) => a.classList.toggle("is-active", a === byId.get(id)));

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible.length) setActive(visible[0].target.id);
    },
    { rootMargin: "-20% 0px -60% 0px" }
  );

  byId.forEach((_, id) => {
    const section = document.getElementById(id);
    if (section) observer.observe(section);
  });
}

// Links with data-open-gallery="name" open every image inside
// <template data-gallery="name"> in a modal <dialog>. Esc closes natively.
function setupGalleries() {
  document.querySelectorAll("[data-open-gallery]").forEach((trigger) => {
    const name = trigger.dataset.openGallery;
    const source = document.querySelector(`template[data-gallery="${name}"]`);
    if (!source) return;

    let dialog = null;
    const build = () => {
      dialog = document.createElement("dialog");
      dialog.className = "gallery";
      dialog.setAttribute("aria-label", source.dataset.title || name);
      dialog.innerHTML = `
        <div class="gallery__bar">
          <span>${source.dataset.title || ""}</span>
          <button class="gallery__close" type="button" aria-label="Close">×</button>
        </div>
        <div class="gallery__items"></div>`;
      dialog.querySelector(".gallery__items").append(source.content.cloneNode(true));
      dialog.querySelector(".gallery__close").addEventListener("click", () => dialog.close());
      // a click on the backdrop lands on the dialog element itself
      dialog.addEventListener("click", (e) => e.target === dialog && dialog.close());
      document.body.append(dialog);
    };

    trigger.addEventListener("click", (e) => {
      e.preventDefault();
      if (!dialog) build();
      dialog.showModal();
    });
  });
}


// Photography: category filters + full-screen viewer with arrows, keys and swipe.
function setupPhotos() {
  const grid = document.querySelector(".photos__grid");
  if (!grid) return;
  const figures = [...grid.querySelectorAll(".photo")];
  const chips = [...document.querySelectorAll(".photos__filters .chip")];

  chips.forEach((chip) =>
    chip.addEventListener("click", () => {
      const f = chip.dataset.filter;
      chips.forEach((c) => {
        c.classList.toggle("is-active", c === chip);
        c.setAttribute("aria-pressed", c === chip);
      });
      figures.forEach((fig) => (fig.hidden = f !== "all" && fig.dataset.cat !== f));
    })
  );

  const box = document.createElement("dialog");
  box.className = "lightbox";
  box.setAttribute("aria-label", "Photo viewer");
  box.innerHTML = `
    <div class="lightbox__bar"><span class="lightbox__count"></span>
      <button class="lightbox__btn lightbox__close" type="button" aria-label="Close">×</button></div>
    <div class="lightbox__stage">
      <button class="lightbox__btn lightbox__prev" type="button" aria-label="Previous photo">‹</button>
      <img alt="">
      <button class="lightbox__btn lightbox__next" type="button" aria-label="Next photo">›</button>
    </div>
    <p class="lightbox__caption"></p>`;
  document.body.append(box);
  const img = box.querySelector("img");
  let list = [], i = 0;

  const show = (n) => {
    i = (n + list.length) % list.length;
    const a = list[i];
    img.src = a.href;
    img.alt = a.dataset.caption || "";
    box.querySelector(".lightbox__caption").textContent = a.dataset.caption || "";
    box.querySelector(".lightbox__count").textContent = `${i + 1} / ${list.length}`;
    // warm up the next image so arrows feel instant
    new Image().src = list[(i + 1) % list.length].href;
  };

  grid.addEventListener("click", (e) => {
    const a = e.target.closest(".photo a");
    if (!a) return;
    e.preventDefault();
    list = figures.filter((f) => !f.hidden).map((f) => f.querySelector("a"));
    show(list.indexOf(a));
    box.showModal();
  });

  box.querySelector(".lightbox__prev").addEventListener("click", () => show(i - 1));
  box.querySelector(".lightbox__next").addEventListener("click", () => show(i + 1));
  box.querySelector(".lightbox__close").addEventListener("click", () => box.close());
  box.addEventListener("click", (e) => (e.target === box || e.target.classList.contains("lightbox__stage")) && box.close());
  box.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") show(i + 1);
    if (e.key === "ArrowLeft") show(i - 1);
  });

  let x0 = null;
  box.addEventListener("touchstart", (e) => (x0 = e.touches[0].clientX), { passive: true });
  box.addEventListener("touchend", (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 50) show(dx < 0 ? i + 1 : i - 1);
    x0 = null;
  });
}

loadPlaceholders();
trackSideNav();
setupGalleries();
setupPhotos();
