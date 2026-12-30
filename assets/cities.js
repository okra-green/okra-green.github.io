// The front page's map, a city at a time (data/maps.json). The first is the page's own, already there; another one puts a fresh copy of the figure in its place, with that city's file and words,
// and starts the same map on it. Nothing of a city is loaded before it is chosen.
const row = document.getElementById("maps"), figure = document.querySelector("figure.olo");
if (row && figure) {
  const fresh = document.createElement("template").content.ownerDocument.importNode(figure, true), section = figure.closest("section"), head = section.querySelector("h2"), intro = section.querySelector("h2 + p");
  const first = { title: head.textContent, words: intro.innerHTML };
  let now = figure, here = 0;
  const link = (city) => Object.assign(document.createElement("a"), { href: city.three, className: "in3d", textContent: `See ${city.name} in 3D` });
  const show = async (cities, i) => {
    const city = cities[i], next = document.importNode(fresh, true), wrap = next.querySelector(".mapwrap"), canvas = next.querySelector("canvas");
    here = i;
    for (const [j, b] of [...row.children].entries()) b.setAttribute("aria-pressed", String(j === i));
    head.textContent = i ? `${city.name}, building by building` : first.title;
    intro.innerHTML = i ? city.words : first.words;
    if (city.src) {
      wrap.dataset.src = city.src; wrap.dataset.other = city.other; wrap.dataset.otherSaid = city.otherSaid; wrap.dataset.cold = city.cold || ""; wrap.dataset.coldSaid = city.coldSaid || ""; delete wrap.dataset.pick;
      canvas.setAttribute("aria-label", city.label);
      next.querySelector("noscript")?.remove();
      const paper = next.querySelector("img.paper"); paper.src = city.still;
      next.querySelector(".scale").innerHTML = city.scale;
      next.querySelector("figcaption").innerHTML = city.caption;
      next.querySelector("[data-full]")?.remove();
    }
    if (city.three) next.querySelector(".olo-do").append(link(city));
    now.replaceWith(next); now = next;
    (await import(row.dataset.code)).startMap({ embedded: true });
  };
  fetch(row.dataset.list).then((r) => r.json()).then((cities) => {
    for (const [i, city] of cities.entries()) {
      const b = document.createElement("button"); b.type = "button"; b.textContent = city.name; b.setAttribute("aria-pressed", String(!i));
      b.addEventListener("click", () => { if (i !== here) show(cities, i); });
      row.append(b);
    }
    row.hidden = cities.length < 2;
    if (cities[0].three) { figure.querySelector(".olo-do").append(link(cities[0])); }
  }).catch(() => {});
}
