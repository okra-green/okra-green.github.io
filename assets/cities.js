// The front page's map, a town at a time (data/maps.json). The first is the page's own, already there; another one puts a fresh copy of the figure in its place, with that town's file and words,
// and starts the same map on it. Nothing of a town is loaded before it is chosen: here, or at the top of the page, where the flight is.
const row = document.getElementById("maps"), figure = document.querySelector("figure.olo");
if (row && figure) {
  const fresh = document.importNode(figure, true), section = figure.closest("section"), head = section.querySelector("h2"), intro = section.querySelector("h2 + p");
  const first = { title: head.textContent, words: intro.innerHTML };
  // the caption's first sentence stays in view, the rest is one press away
  const fold = (of) => {
    const cap = of.querySelector("figcaption"), html = cap?.innerHTML || "", at = html.indexOf("These are estimates, not certificates"), end = at < 0 ? 0 : html.indexOf(".", at) + 1;
    if (end > 0 && html.slice(end).trim() && !cap.querySelector("details")) cap.innerHTML = `${html.slice(0, end)}<details><summary>About these estimates</summary><p>${html.slice(end)}</p></details>`;
  };
  let now = figure, here = 0, towns = [], waiting = null;
  fold(figure);
  const link = (town) => { const a = Object.assign(document.createElement("a"), { href: town.three, className: "in3d", textContent: `Open ${town.name} in 3D` }); if (town.megabytes) { const s = document.createElement("small"); s.textContent = ` (about ${town.megabytes} MB)`; a.append(s); } return a; };
  const show = async (i) => {
    const town = towns[i], next = document.importNode(fresh, true), wrap = next.querySelector(".mapwrap"), canvas = next.querySelector("canvas");
    here = i;
    for (const [j, b] of [...row.children].entries()) b.setAttribute("aria-pressed", String(j === i));
    head.textContent = i ? `${town.name}, building by building` : first.title;
    intro.innerHTML = i ? town.words : first.words;
    if (town.src) {
      Object.assign(wrap.dataset, { src: town.src, other: town.other, otherSaid: town.otherSaid, cold: town.cold || "", coldSaid: town.coldSaid || "", letters: town.letters || "", fills: town.fills || "" });
      canvas.setAttribute("aria-label", town.label);
      next.querySelector("noscript")?.remove();
      next.querySelector("img.paper").src = town.still;
      next.querySelector(".scale").innerHTML = town.scale;
      next.querySelector("figcaption").innerHTML = town.caption;
      next.querySelector("[data-full]")?.remove();
    }
    fold(next);
    if (town.three) next.querySelector(".olo-do").append(link(town));
    next.style.minHeight = now.offsetHeight + "px"; now.replaceWith(next); now = next;      // the page below must not jump while the new map loads
    (await import(row.dataset.code)).startMap({ embedded: true });
    next.style.minHeight = "";
  };
  fetch(row.dataset.list).then((r) => r.json()).then((list) => {
    towns = list;
    for (const [i, town] of towns.entries()) {
      const b = document.createElement("button"), name = document.createElement("b"), small = document.createElement("span");
      b.type = "button"; name.textContent = town.name; small.textContent = town.soon || town.country; b.disabled = !!town.soon; b.append(name, small); b.setAttribute("aria-pressed", String(!i));
      b.addEventListener("click", () => { if (i !== here) show(i); });
      row.append(b);
    }
    row.hidden = towns.length < 2;
    const asked = towns.findIndex((t) => !t.soon && location.hash === `#map-${t.name.toLowerCase()}`);      // the way back from a town's 3D page
    if (asked > 0) show(asked);
    if (asked >= 0) section.scrollIntoView();
    if (towns[0].three) figure.querySelector(".olo-do").append(link(towns[0]));
  }).catch(() => {});
  // a town chosen for the flight is shown here too, once the visitor comes near
  const near = new IntersectionObserver((seen) => { if (waiting !== null && seen.some((s) => s.isIntersecting)) { const i = waiting; waiting = null; if (i !== here) show(i); } }, { rootMargin: "500px" });
  near.observe(section);
  document.addEventListener("okra:city", (e) => {
    const i = towns.findIndex((t) => t.name === e.detail && !t.soon); if (i < 0) return;
    waiting = i; near.unobserve(section); near.observe(section);
  });
}
