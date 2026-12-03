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


// Photography: auto-playing film strip, "view all" album and a full-screen viewer.
function setupPhotos() {
  const section = document.querySelector("#photography");
  const track = section && section.querySelector(".reel__track");
  if (!track) return;
  const slides = [...track.querySelectorAll(".slide")];
  const total = slides.length;
  const pad = (n) => String(n).padStart(2, "0");
  const countEl = section.querySelector(".reel__count b");
  const barEl = section.querySelector(".reel__bar i");

  // ----- viewer -----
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
  const big = box.querySelector("img");
  let list = [], cur = 0;
  const show = (n) => {
    cur = (n + list.length) % list.length;
    const a = list[cur];
    big.src = a.href;
    big.alt = a.dataset.caption || "";
    box.querySelector(".lightbox__caption").textContent = a.dataset.caption || "";
    box.querySelector(".lightbox__count").textContent = `${pad(cur + 1)} / ${pad(list.length)}`;
    new Image().src = list[(cur + 1) % list.length].href;
  };
  const openViewer = (links, a) => { list = links; show(links.indexOf(a)); box.showModal(); };
  box.querySelector(".lightbox__prev").addEventListener("click", () => show(cur - 1));
  box.querySelector(".lightbox__next").addEventListener("click", () => show(cur + 1));
  box.querySelector(".lightbox__close").addEventListener("click", () => box.close());
  box.addEventListener("click", (e) => (e.target === box || e.target.classList.contains("lightbox__stage")) && box.close());
  box.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") show(cur + 1);
    if (e.key === "ArrowLeft") show(cur - 1);
  });
  let tx = null;
  box.addEventListener("touchstart", (e) => (tx = e.touches[0].clientX), { passive: true });
  box.addEventListener("touchend", (e) => {
    if (tx === null) return;
    const dx = e.changedTouches[0].clientX - tx;
    if (Math.abs(dx) > 50) show(dx < 0 ? cur + 1 : cur - 1);
    tx = null;
  });

  // ----- film strip -----
  const step = () => slides[1].offsetLeft - slides[0].offsetLeft;
  const index = () => Math.round(track.scrollLeft / step());
  const atEnd = () => track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
  const go = (dir) => {
    if (dir > 0 && atEnd()) track.scrollTo({ left: 0, behavior: "smooth" });
    else if (dir < 0 && track.scrollLeft <= 4) track.scrollTo({ left: track.scrollWidth, behavior: "smooth" });
    else track.scrollBy({ left: dir * step(), behavior: "smooth" });
  };
  const update = () => {
    const i = atEnd() ? total - 1 : Math.min(index(), total - 1);
    countEl.textContent = pad(i + 1);
    barEl.style.width = `${((i + 1) / total) * 100}%`;
  };
  track.addEventListener("scroll", () => requestAnimationFrame(update), { passive: true });
  update();

  section.querySelectorAll(".reel__btn[data-dir]").forEach((btn) =>
    btn.addEventListener("click", () => { go(+btn.dataset.dir); pause(8000); })
  );
  track.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(1); pause(8000); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); pause(8000); }
  });

  // drag with the mouse (touch scrolls natively)
  let down = null, moved = false;
  track.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse") return;
    down = { x: e.clientX, left: track.scrollLeft }; moved = false;
  });
  window.addEventListener("pointermove", (e) => {
    if (!down) return;
    const dx = e.clientX - down.x;
    if (Math.abs(dx) > 5) { moved = true; track.classList.add("is-dragging"); }
    if (moved) track.scrollLeft = down.left - dx;
  });
  window.addEventListener("pointerup", () => {
    if (!down) return;
    down = null;
    if (moved) {
      track.classList.remove("is-dragging");
      track.scrollTo({ left: Math.round(index()) * step(), behavior: "smooth" });
      pause(8000);
    }
  });

  track.addEventListener("click", (e) => {
    const a = e.target.closest(".slide a");
    if (!a) return;
    e.preventDefault();
    if (moved) return;
    openViewer(slides.map((s) => s.querySelector("a")), a);
  });

  // autoplay: only while on screen, not hovered, and not with reduced motion
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let visible = false, hovering = false, holdUntil = 0;
  const pause = (ms) => (holdUntil = Date.now() + ms);
  new IntersectionObserver(([en]) => (visible = en.isIntersecting), { threshold: 0.4 }).observe(track);
  track.addEventListener("mouseenter", () => (hovering = true));
  track.addEventListener("mouseleave", () => (hovering = false));
  track.addEventListener("touchstart", () => pause(7000), { passive: true });
  track.addEventListener("focusin", () => pause(10000));
  let paused = reduce;
  const playBtn = section.querySelector(".reel__play");
  const setPaused = (v) => {
    paused = v;
    playBtn.setAttribute("aria-pressed", v);
    playBtn.setAttribute("aria-label", v ? "Play slideshow" : "Pause slideshow");
  };
  setPaused(paused);
  playBtn.addEventListener("click", () => setPaused(!paused));
  {
    setInterval(() => {
      if (!paused && visible && !hovering && !document.hidden && !box.open && !album.open && Date.now() > holdUntil) go(1);
    }, 3200);
  }

  // ----- view-all album -----
  const album = document.createElement("dialog");
  album.className = "album";
  album.setAttribute("aria-label", "All photos");
  const cats = [["all", "All"], ...[...new Set(slides.map((s) => s.dataset.cat))].map((c) => [c, slides.find((s) => s.dataset.cat === c).querySelector(".slide__top span").textContent])];
  album.innerHTML = `
    <div class="album__head">
      <p class="album__title">Photography — Qatar<span>${pad(total)} photos</span></p>
      <div class="album__filters" role="group" aria-label="Filter photos">
        ${cats.map(([v, l], k) => `<button type="button" class="chip${k ? "" : " is-active"}" data-filter="${v}" aria-pressed="${!k}">${l}</button>`).join("")}
      </div>
      <button class="album__close" type="button" aria-label="Close">×</button>
    </div>
    <div class="album__grid"></div>`;
  const grid = album.querySelector(".album__grid");
  slides.forEach((s) => {
    const c = s.cloneNode(true);
    c.querySelector("img").loading = "lazy";
    grid.append(c);
  });
  document.body.append(album);
  const tiles = [...grid.querySelectorAll(".slide")];
  const chips = [...album.querySelectorAll(".chip")];
  chips.forEach((chip) =>
    chip.addEventListener("click", () => {
      const f = chip.dataset.filter;
      chips.forEach((c) => { c.classList.toggle("is-active", c === chip); c.setAttribute("aria-pressed", c === chip); });
      tiles.forEach((t) => (t.hidden = f !== "all" && t.dataset.cat !== f));
    })
  );
  grid.addEventListener("click", (e) => {
    const a = e.target.closest(".slide a");
    if (!a) return;
    e.preventDefault();
    openViewer(tiles.filter((t) => !t.hidden).map((t) => t.querySelector("a")), a);
  });
  album.querySelector(".album__close").addEventListener("click", () => album.close());
  section.querySelector("[data-open-album]").addEventListener("click", () => {
    album.showModal();
    grid.scrollTop = 0;
  });
}

loadPlaceholders();
trackSideNav();
setupGalleries();
setupPhotos();
