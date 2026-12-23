// The homepage after the scroll film is one day: the film is the night (it starts getting light at 05:00), the floor plan is 08:00 at dawn,
// the page runs through the day while you scroll, and the ending is night again.
//   - sky:    [data-sky] canvas behind main: sunrise, blue sky with clouds, sunset, stars; page colours follow it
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

  // ---------- sky: night (film) → sunrise → blue day with clouds → sunset → night with stars at #end
  // [progress, sky top, sky bottom, light (0 = night colours, 1 = daylight colours), stars]
  const NIGHT = "#050506";
  // starts where the film's dawn ends (night-film.css .nf-dawn: bottom #2d2752), so there's no hard line under the film
  // (one flat colour while the film slides away, because this sky is fixed to the screen; it warms up after that)
  const DAWN = "#2f2a56";
  const KEYS = [[-9, DAWN, DAWN, 0, .5], [0, DAWN, DAWN, 0, .5], [.07, "#4d63a8", "#c98b86", .3, .15], [.13, "#7196d6", "#f6c09a", .65, 0], [.21, "#5ea6e8", "#d3e9f8", 1, 0],
    [.62, "#5ea6e8", "#d3e9f8", 1, 0], [.72, "#6a73b8", "#e0956a", .6, 0], [.8, "#2c2d63", "#9a4f55", .2, .1], [.88, "#0c0e1e", "#1d1631", 0, .7], [1, NIGHT, NIGHT, 0, 1], [99, NIGHT, NIGHT, 0, 1]];
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  function skyAt(p) {
    let i = 0;
    while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++;
    const [p0, t0, b0, l0, s0] = KEYS[i], [p1, t1, b1, l1, s1] = KEYS[i + 1];
    const t = clamp((p - p0) / (p1 - p0));
    return { top: mix(hex(t0), hex(t1), t), bot: mix(hex(b0), hex(b1), t), light: l0 + (l1 - l0) * t, stars: s0 + (s1 - s0) * t };
  }
  // Page colours follow the sky (v2.css reads --text/--muted/--dim/--line; html.is-day / html.is-dusk restyle the rest).
  let lastTheme = "";
  function paintTheme() {
    const sk = skyAt(dayP), day = sk.light > .5, root = document.documentElement, r = root.style;
    const dusk = day ? 0 : Math.min(1, clamp(1 - sk.stars) * 1.4);
    const key = day ? "day" : `n${dusk.toFixed(2)}`;
    if (key === lastTheme) return;
    lastTheme = key;
    root.classList.toggle("is-day", day);
    root.classList.toggle("is-dusk", !day && sk.stars < .6);
    if (day) {
      r.setProperty("--text", "#0e1422"); r.setProperty("--muted", "#344054"); r.setProperty("--dim", "#46546b");
      r.setProperty("--line", "rgba(14,20,34,.14)"); r.setProperty("--card", "rgba(255,255,255,.68)");
    } else {
      // real night = the normal dark colours; dawn/sunset = see-through white text and sky-tinted glass
      r.setProperty("--text", "#f4f4f5");
      r.setProperty("--muted", rgb(mix([139, 139, 148], [255, 255, 255], dusk), 1 - .08 * dusk));
      r.setProperty("--dim", rgb(mix([85, 85, 93], [255, 255, 255], dusk), 1 - .25 * dusk));
      r.setProperty("--line", `rgba(255,255,255,${(.08 + .12 * dusk).toFixed(3)})`);
      r.setProperty("--card", rgb(mix([12, 12, 15], [30, 14, 40], dusk), .8 - .55 * dusk));
    }
  }
  const sky = $("[data-sky]");
  if (sky) {
    const ctx = sky.getContext("2d");
    let stars = [], clouds = [], dpr = 1;
    const size = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      sky.width = innerWidth * dpr; sky.height = innerHeight * dpr;
      stars = Array.from({ length: Math.round(innerWidth / 8) }, () => ({ x: Math.random(), y: Math.random(), r: (Math.random() * 1.2 + 0.3) * dpr, t: Math.random() * 6 }));
      clouds = Array.from({ length: phone() ? 5 : 9 }, (_, i) => ({ x: Math.random(), y: .06 + Math.random() * .6, s: (phone() ? .5 : .6) + Math.random() * .9, v: .004 + Math.random() * .008, d: .3 + (i % 3) * .35,
        puffs: Array.from({ length: 6 }, () => [Math.random() * 2 - 1, Math.random() * .5 - .25, .45 + Math.random() * .5]) }));
    };
    // one soft cloud: all puffs in one path (no stacked overlaps), blurred, a bit see-through, drifting + parallax
    const cloud = (c, W, H, a, t) => {
      const x = ((c.x + (calm ? 0 : t) / 1000 * c.v * .1) % 1.3 - .15) * W;
      const y = (c.y - (scrollY / document.body.scrollHeight) * c.d * .6) * H, R = 60 * c.s * dpr;
      ctx.save();
      ctx.filter = `blur(${Math.round(R * .12)}px)`;
      ctx.globalAlpha = a * .7;
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      for (const [dx, dy, r] of c.puffs) { const px = x + dx * R * 1.5, py = y + Math.min(0, dy) * R * 1.2 - r * R * .35; ctx.moveTo(px + r * R, py); ctx.arc(px, py, r * R, 0, Math.PI * 2); }
      ctx.ellipse(x, y + R * .15, R * 2.1, R * .55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    const draw = (t) => {
      const W = sky.width, H = sky.height, sk = skyAt(dayP);
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, rgb(sk.top)); g.addColorStop(1, rgb(sk.bot));
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      if (sk.light > .05) {                                    // the sun: low at sunrise/sunset, high at noon; clouds only by day
        const sunY = H * (.95 - Math.sin(clamp((dayP - .05) / .8) * Math.PI) * .8), sunX = W * (.15 + .7 * clamp(dayP));
        const sg = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, H * .35);
        sg.addColorStop(0, `rgba(255,244,214,${.9 * sk.light})`); sg.addColorStop(.12, `rgba(255,236,190,${.55 * sk.light})`); sg.addColorStop(1, "rgba(255,236,190,0)");
        ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
        for (const c of clouds) cloud(c, W, H, sk.light, t);
      }
      if (sk.stars > .01) {
        ctx.fillStyle = "#fff";
        for (const s of stars) {
          ctx.globalAlpha = sk.stars * (0.2 + 0.5 * (0.5 + 0.5 * Math.sin((calm ? 0 : t) / 900 + s.t)));
          ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, 7); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      if (!calm) requestAnimationFrame(draw);
    };
    addEventListener("resize", () => { size(); if (calm) draw(0); });
    size(); calm ? draw(0) : requestAnimationFrame(draw);
    if (calm) addEventListener("scroll", () => draw(0), { passive: true });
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
    paintTheme();
    updateBuddy();
    updateTalk();
  }
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();
})();
