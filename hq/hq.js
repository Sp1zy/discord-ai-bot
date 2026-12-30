/* Puffy (same character as brand/brand-sheet.html) */
const INK = "#0a0a0c";
function puff(mood = "sigh", body = "#f4f4f5") {
  const eyes = `<path d="M62 96q12 13 24 0M114 96q12 13 24 0" stroke="${INK}" stroke-width="6.5" fill="none" stroke-linecap="round"/>`;
  const mouth = `<ellipse cx="100" cy="123" rx="6.5" ry="5.5" fill="${INK}"/>`;
  const arms = `<path d="M33 110q-16 10-13 30M167 110q16 10 13 30" stroke="${body}" stroke-width="11" fill="none" stroke-linecap="round"/>`;
  const breath = `<g stroke="${body}" stroke-width="5" fill="none" stroke-linecap="round" class="breath"><path d="M170 62q10-10 21 0"/><path d="M178 44q9-8 18 0"/></g>`;
  return `<svg viewBox="10 30 200 150" style="width:100%;height:auto;display:block;overflow:visible" aria-hidden="true">${arms}<path d="M66 40H134A36 36 0 0 1 170 76V114A36 36 0 0 1 134 150H98L70 174V150H66A36 36 0 0 1 30 114V76A36 36 0 0 1 66 40Z" fill="${body}"/>${eyes}${mouth}${breath}</svg>`;
}
document.querySelectorAll("[data-puff]").forEach(el => el.innerHTML = puff(el.dataset.puff, el.dataset.glow ? "#d6ffe9" : "#f4f4f5"));

/* filters */
const cards = [...document.querySelectorAll(".card")];
document.querySelectorAll(".filters button").forEach(b => b && b.addEventListener("click", () => {
  document.querySelectorAll(".filters button").forEach(x => x.setAttribute("aria-pressed", x === b));
  const f = b.dataset.f;
  cards.forEach(c => c.classList.toggle("hide", f !== "all" && c.dataset.s !== f));
  if (f !== "all") document.getElementById(f === "lab" || f === "dream" ? "lab" : "products").scrollIntoView({ block:"start" });
}));

/* dream night toggle */
document.querySelectorAll("[data-night]").forEach(nb => nb.addEventListener("click", () => {
  const box = document.getElementById(nb.dataset.night); const on = box.classList.toggle("night"); nb.textContent = on ? "Lights on" : "Lights off";
}));

/* reveal on scroll */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold:.12 });
document.querySelectorAll(".reveal").forEach(el => io.observe(el));

/* count-up */
document.querySelectorAll("[data-count]").forEach(el => {
  const end = +el.dataset.count, t0 = performance.now();
  const step = t => { if (!el.hasAttribute("data-count")) return; const k = Math.min(1, (t - t0) / 1400); el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))).toLocaleString("en-US"); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
});
