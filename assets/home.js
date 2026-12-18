// Homepage sections after the film (plain script, defer):
//   [data-asks]/[data-chat]  Try it: tap a request, watch Sigh's real reply (small = Done + Undo, big = plan → Apply)
//   [data-scam]              scam links get crossed out one by one when the box scrolls in
//   [data-score]             /checkup card: press Fix and the score goes 54 → 92
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const inView = (el, fn, threshold = 0.4) => new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); fn(); } }, { threshold }).observe(el);

  // ---------- Try it (wording = the bot's real replies; only actions Sigh can really do)
  const asks = $("[data-asks]"), chat = $("[data-chat]"), input = $("[data-input]");
  if (asks && chat && input) {
    const ASKS = [
      { say: "slow down #memes", done: ["Slow mode in #memes: <b>5s</b> between messages"] },
      { say: "lock everything if we get raided", done: ["Raid protection <b>on</b>: if 10+ accounts join within 30 seconds, I lock the server and alert you"] },
      { say: "give people a Regular role after 200 messages", plan: true, done: ["Created the <b>Regular</b> role", "<b>Regular</b> role after <b>200</b> messages"],
        planLines: ["<b>@Regular</b> after <b>200</b> messages <span class=\"new\">NEW ROLE</span>"] },
      { say: "delete scam links and stop spam", done: ["Scam link filter is <b>on</b>", "Spam filter is <b>on</b>"] },
      { say: "welcome new people in #welcome", done: ["Welcome message in <b>#welcome</b> when someone joins"] },
      { say: "get the server ready for the night", plan: true, big: true,
        planLines: ["Raid protection <b>on</b>: if 10+ accounts join within 30 seconds, I lock the server", "Scam link filter <b>on</b>", "Built-in bad word lists <b>on</b>", "Give every new member <b>@Member</b> <span class=\"new\">NEW ROLE</span>"],
        done: ["Raid protection <b>on</b>: if 10+ accounts join within 30 seconds, I lock the server and alert you", "Scam link filter is <b>on</b>", "Built-in bad word lists are <b>on</b>", "Created the <b>Member</b> role", "New members get <b>@Member</b>"] },
    ];
    const PUFF = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 6h28a8 8 0 0 1 8 8v14a8 8 0 0 1-8 8H24l-9 8v-8H8a8 8 0 0 1-8-8V14a8 8 0 0 1 8-8z" fill="#09090b"/><path d="M12 19q3.5 3.4 7 0M25 19q3.5 3.4 7 0" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></svg>';
    const now = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const you = (t) => `<div class="m"><div class="av you">Y</div><div><p class="who">You <small>Today at ${now()}</small></p><p class="txt"><span class="men">@Sigh</span> ${t}</p></div></div>`;
    const sigh = (inner) => `<div class="m"><div class="av sigh">${PUFF}</div><div><p class="who">Sigh <span class="app">APP</span> <small>Today at ${now()}</small></p>${inner}</div></div>`;
    const list = (lines, mark, cls = "") => `<div class="emb ${cls}">${lines.map((l, k) => `<span class="l" style="animation-delay:${0.15 + k * 0.16}s">${mark}${l}</span>`).join("")}</div>`;
    const OK = '<span class="ok">✓</span>', DOT = '<span class="dot">●</span>';
    let token = 0;
    const wait = (ms, t) => new Promise((res, rej) => setTimeout(() => (t === token ? res() : rej()), calm ? 0 : ms));
    function done(a) {
      chat.insertAdjacentHTML("beforeend", sigh(`<p class="txt">Done. Here's what I changed:</p>${list(a.done, OK)}<div class="btns"><button class="b" type="button">↩️ Undo</button></div>`));
      const m = chat.lastElementChild;
      m.querySelector(".b").onclick = () => { m.querySelector(".btns").innerHTML = '<button class="b" disabled>↩️ Undone by You</button>'; m.querySelector(".emb").style.opacity = ".45"; };
    }
    async function run(i, btn, scroll) {
      const t = ++token, a = ASKS[i];
      [...asks.children].forEach((c) => c.classList.toggle("on", c === btn));
      chat.innerHTML = "";
      if (scroll && matchMedia("(max-width: 900px)").matches) $(".dcw").scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "end" });
      try {
        for (let n = 1; n <= a.say.length; n += calm ? a.say.length : 1) {
          input.innerHTML = `<b><span class="men-in">@Sigh</span> ${a.say.slice(0, n)}<span class="caret"></span></b>`;
          await wait(22, t);
        }
        await wait(250, t);
        input.innerHTML = "<span>Message #general</span>";
        chat.insertAdjacentHTML("beforeend", you(a.say));
        await wait(350, t);
        chat.insertAdjacentHTML("beforeend", '<div class="typing"><i></i><i></i><i></i> Sigh is typing…</div>');
        await wait(900, t);
        chat.querySelector(".typing")?.remove();
        if (!a.plan) return done(a);
        chat.insertAdjacentHTML("beforeend", sigh(`<p class="txt">Here's what I'll change:</p>${list(a.planLines, DOT, "pre")}
          <div class="btns"><button class="b green pulse" type="button" data-apply>✅ Apply</button><button class="b" type="button" data-cancel>Cancel</button></div><p class="sm">Nothing changes until you press Apply.</p>`));
        const m = chat.lastElementChild;
        m.querySelector("[data-apply]").onclick = async () => {
          m.querySelector(".btns").innerHTML = '<button class="b" disabled>✅ Applied by You</button>'; m.querySelector(".sm")?.remove();
          try { await wait(450, t); done(a); } catch (e) {}
        };
        m.querySelector("[data-cancel]").onclick = () => { m.querySelector(".btns").innerHTML = '<button class="b" disabled>Cancelled. Nothing changed.</button>'; m.querySelector(".sm")?.remove(); };
      } catch (e) { /* another request was tapped */ }
    }
    ASKS.forEach((a, i) => {
      const b = document.createElement("button");
      b.className = "ask"; b.type = "button";
      b.innerHTML = `“${a.say}”${a.big ? '<span class="big">BIG</span>' : ""}`;
      b.onclick = () => run(i, b, true);
      asks.append(b);
    });
    inView(chat, () => { if (!token) run(0, asks.children[0], false); }, 0.3); // unless a request was already tapped
  }

  // ---------- Scam links crossed out
  const scam = $("[data-scam]");
  if (scam) {
    const rows = [...scam.querySelectorAll(".scam-li")], n = $("[data-scam-n]", scam);
    inView(scam, () => rows.forEach((r, k) => setTimeout(() => { r.classList.add("is-gone"); n.textContent = String(k + 1); }, calm ? 0 : 500 + k * 650)));
  }

  // ---------- Safety score
  const card = $("[data-score]");
  if (card) {
    const ring = $("[data-ring]", card), num = $("[data-score-n]", card), word = $("[data-score-word]", card), btn = $("[data-fix-btn]", card);
    const C = 2 * Math.PI * 52;
    ring.style.strokeDasharray = String(C);
    const set = (v) => { ring.style.strokeDashoffset = String(C * (1 - v / 100)); };
    set(0);
    inView(card, () => { set(54); count(0, 54); });
    function count(from, to) {
      const t0 = performance.now(), dur = calm ? 0 : 900;
      const step = (t) => { const p = dur ? Math.min(1, (t - t0) / dur) : 1; num.textContent = String(Math.round(from + (to - from) * p)); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
    btn.onclick = () => {
      btn.disabled = true;
      [...card.querySelectorAll("[data-fix]")].forEach((li, k) => setTimeout(() => {
        li.classList.add("is-fixed");
        li.querySelector("[data-bad]").hidden = true; li.querySelector("[data-good]").hidden = false;
      }, calm ? 0 : k * 350));
      setTimeout(() => {
        card.classList.add("is-great"); set(92); count(54, 92); word.textContent = "Great";
        btn.textContent = "✓ Fixed. Undo works for 30 minutes";
      }, calm ? 0 : 1100);
    };
  }
})();
