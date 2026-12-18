// The homepage after the scroll film is one day: the film is the night, the floor plan is 08:00,
// the page runs through the day while you scroll, and the ending is night again.
//   - sky:    [data-sky] canvas behind main: stars, fading in the day, back at the end
//   - buddy:  [data-buddy] Puff in the corner: time of day + a line, dozes off when you stop scrolling
//   - talk:   [data-talk] "Just tell Sigh" examples type themselves as you scroll (phones: play once in view)
//   - bed:    [data-bed] bedtime checklist ticks itself; [data-lights] dims the page and glides to #end
// Plain script (no module), loaded with defer. Everything is skipped if its element is missing.
(function () {
  const $ = (s) => document.querySelector(s);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phone = () => matchMedia("(max-width: 900px)").matches;
  const dayStart = () => $("#used")?.offsetTop ?? 0;        // right after the film (08:00)
  const dayEnd = () => $("#end")?.offsetTop ?? document.body.scrollHeight;
  let dayP = 0;                                            // 0 = morning, 1 = night again

  // ---------- sky
  const sky = $("[data-sky]");
  if (sky) {
    const ctx = sky.getContext("2d");
    let stars = [];
    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      sky.width = innerWidth * dpr; sky.height = innerHeight * dpr;
      stars = Array.from({ length: Math.round(innerWidth / 8) }, () => ({ x: Math.random(), y: Math.random(), r: (Math.random() * 1.2 + 0.3) * dpr, t: Math.random() * 6 }));
    };
    const draw = (t) => {
      ctx.clearRect(0, 0, sky.width, sky.height);
      const day = Math.sin(clamp(dayP) * Math.PI);          // 0 at both ends, 1 mid-page
      if (day > 0.01) {                                     // soft light from the top right: morning sun, then evening blue
        const g = ctx.createRadialGradient(sky.width * 0.85, -sky.height * 0.1, 0, sky.width * 0.85, -sky.height * 0.1, sky.height * 1.1);
        const c = dayP < 0.5 ? "255,214,160" : "160,170,255";
        g.addColorStop(0, `rgba(${c},${0.2 * day})`); g.addColorStop(0.55, `rgba(${c},${0.05 * day})`); g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g; ctx.fillRect(0, 0, sky.width, sky.height);
      }
      const a = 1 - day * 0.85;
      ctx.fillStyle = "#fff";
      for (const s of stars) {
        ctx.globalAlpha = a * (0.2 + 0.5 * (0.5 + 0.5 * Math.sin((calm ? 0 : t) / 900 + s.t)));
        ctx.beginPath(); ctx.arc(s.x * sky.width, s.y * sky.height, s.r, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (!calm) requestAnimationFrame(draw);
    };
    addEventListener("resize", () => { size(); if (calm) draw(0); });
    size(); calm ? draw(0) : requestAnimationFrame(draw);
  }

  // ---------- buddy
  const buddy = $("[data-buddy]");
  const SAYS = [[0, "Good morning"], [0.2, "Keeping watch"], [0.45, "All quiet"], [0.7, "Getting late…"], [0.9, "Bedtime soon"]];
  let idle = 0;
  function updateBuddy() {
    if (!buddy) return;
    const on = scrollY > dayStart() - innerHeight * 0.3 && ($("#end")?.getBoundingClientRect().top ?? 1e9) > innerHeight * 0.6;
    buddy.classList.toggle("is-on", on);
    const mins = 8 * 60 + Math.round(clamp(dayP) * 14.5 * 60);              // 08:00 → 22:30, in 15-minute steps
    const q = mins - (mins % 15);
    buddy.querySelector("[data-buddy-time]").textContent = `${String(Math.floor(q / 60)).padStart(2, "0")}:${String(q % 60).padStart(2, "0")}`;
    let say = SAYS[0][1];
    for (const [at, t] of SAYS) if (dayP >= at) say = t;
    buddy.classList.remove("is-asleep");
    buddy.querySelector("[data-buddy-say]").textContent = say;
    clearTimeout(idle);
    idle = setTimeout(() => { buddy.classList.add("is-asleep"); buddy.querySelector("[data-buddy-say]").textContent = "Napping. Still watching."; }, 2600);
  }

  // ---------- talk
  const talk = $("[data-talk]");
  let renderTalk = null;
  if (talk) {
    const cards = [...talk.querySelectorAll(".talk-ex")].map((card) => {
      const you = card.querySelector(".talk-you");
      const say = you.textContent.replace(/^@Sigh\s*/, "");   // the sentence after "@Sigh", taken from the page itself
      const typing = document.createElement("div");
      typing.className = "talk-typing";
      typing.innerHTML = "<i></i><i></i><i></i> Sigh is typing…";
      card.querySelector(".talk-sigh").before(typing);
      return { card, you, say, typing, sigh: card.querySelector(".talk-sigh"), oks: [...card.querySelectorAll(".talk-ok")] };
    });
    const esc = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
    // Each card gets a third: 0–55% types the message, 55–70% "Sigh is typing…", 70–100% the reply and its ✓ lines.
    renderTalk = (p) => {
      cards.forEach((c, i) => {
        const q = clamp(p * cards.length - i);
        const n = Math.round(clamp(q / 0.55) * c.say.length);
        c.you.innerHTML = n ? `<b>@Sigh</b> ${esc(c.say.slice(0, n))}${q > 0 && q < 0.55 ? '<span class="caret"></span>' : ""}` : "";
        c.typing.classList.toggle("is-in", q >= 0.55 && q < 0.7);
        c.sigh.classList.toggle("is-in", q >= 0.7);
        c.oks.forEach((o, k) => o.classList.toggle("is-in", q >= 0.75 + k * 0.1));
        c.card.classList.toggle("is-live", q > 0 && q < 1);
        c.card.classList.toggle("is-fin", q >= 1);
      });
      const rail = talk.querySelector("[data-talk-rail]");
      if (rail) rail.style.width = `${p * 100}%`;
    };
    if (calm) renderTalk(1);
    else {
      document.documentElement.classList.add("talk-on");
      // Measure the finished cards once and keep that height, so nothing jumps while the messages type out.
      const lock = () => {
        cards.forEach((c) => (c.card.style.minHeight = ""));
        renderTalk(1);
        const h = Math.max(...cards.map((c) => c.card.offsetHeight));
        cards.forEach((c) => (c.card.style.minHeight = `${h}px`));
      };
      lock();
      addEventListener("resize", () => { lock(); onScroll(); });
      renderTalk(0);
      // phones: no sticky section, play once when it comes into view
      new IntersectionObserver((es, o) => {
        if (!phone() || !es[0].isIntersecting) return;
        o.disconnect();
        let p = 0;
        const tick = () => { p = Math.min(1, p + 0.004); renderTalk(p); if (p < 1) requestAnimationFrame(tick); };
        tick();
      }, { threshold: 0.3 }).observe(talk.querySelector(".talk-grid"));
    }
  }
  function updateTalk() {
    if (!renderTalk || calm || phone()) return;
    const r = talk.getBoundingClientRect();
    renderTalk(clamp((-r.top / (talk.offsetHeight - innerHeight)) * 1.08));
  }

  // ---------- bedtime checklist
  const bed = $("[data-bed]");
  if (bed) {
    const items = [...bed.querySelectorAll(".bed-li")];
    new IntersectionObserver((es, o) => {
      if (!es[0].isIntersecting) return;
      o.disconnect();
      items.forEach((li, i) => setTimeout(() => li.classList.add("is-on"), calm ? 0 : 300 + i * 450));
    }, { threshold: 0.5 }).observe(bed);
    const lights = bed.querySelector("[data-lights]");
    lights?.addEventListener("click", () => {
      lights.setAttribute("aria-pressed", "true");
      const root = document.documentElement;
      root.classList.add("lights-out");
      const end = $("#end");
      setTimeout(() => {
        if (window.sighLenis) window.sighLenis.scrollTo(end, { duration: 1.6 });
        else end.scrollIntoView({ behavior: calm ? "auto" : "smooth" });
        setTimeout(() => root.classList.remove("lights-out"), 1700);
      }, calm ? 0 : 500);
    });
  }

  // ---------- one scroll handler for all of it
  function onScroll() {
    dayP = (scrollY + innerHeight * 0.5 - dayStart()) / Math.max(1, dayEnd() - dayStart());
    updateBuddy();
    updateTalk();
  }
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();
})();
