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

loadPlaceholders();
trackSideNav();
setupGalleries();
