// Night film: one night in a made-up Discord server ("Chill Corner"), scrubbed by scroll.
// Used by the homepage (as the hero) and by /inside/. The scroll engine is scroll-film.js;
// the scene is drawn by night-scene.js until real footage exists (inside/frames/night/...).
//
//   mountNightFilm(root, { main })
//     root  element holding the film markup ([data-film] track, [data-stage], [data-hero], ...)
//     main  element made inert while a room is open
//   The room dialog is the page's [data-room] element (sibling of main).

import { createScrollFilm, fitFrame } from './scroll-film.js?v=1';
import { FRAME, T, drawScene, drawRoomView, planRect, projectPlan, roomCentre } from './night-scene.js?v=2';

const SMALL_SCREEN = window.matchMedia('(max-width: 760px)').matches;
const NIGHT_FRAMES = {
    count: 0, // set to the number of files in inside/frames/night/ (made by make-frames.sh)
    url: (i) => new URL(`../inside/frames/night/${SMALL_SCREEN ? 'mobile/' : ''}${String(i + 1).padStart(4, '0')}.webp`, import.meta.url).href,
};

// Captions along the scroll. Wording follows the tour and the bot's real replies.
const BEATS = [
    { at: 0, time: '21:00', status: 'quiet', kicker: 'Chill Corner', title: 'A quiet night.' },
    { at: 0.08, time: '21:00', status: 'quiet', kicker: 'Chill Corner', title: 'A quiet night. Sigh is watching.' },
    { at: 0.165, time: '21:04', status: 'threat', kicker: '# general', title: 'Alex’s account gets stolen.' },
    { at: 0.2, time: '21:04', status: 'threat', kicker: '# general · # memes · # events', title: 'Same scam, three channels, four seconds.' },
    { at: T.shieldFix, time: '21:04', status: 'safe', kicker: 'Sigh Shield', title: 'Deleted, account paused, staff told why.' },
    { at: T.scamIn, time: '23:40', status: 'threat', kicker: '# memes', title: 'disc0rd, spelled with a zero.' },
    { at: T.scamFix, time: '23:40', status: 'safe', kicker: 'Scam filter', title: 'Deleted, before anyone clicks it.' },
    { at: T.raidIn, time: '02:13', status: 'threat', kicker: '# welcome', title: 'Twelve accounts in seconds.' },
    { at: T.raidLock, time: '02:13', status: 'safe', kicker: 'Raid protection', title: 'Server locked. Your staff decides what’s next.' },
    { at: T.scanFrom, time: '08:00', status: 'warn', kicker: '/checkup', title: 'Safety score 54/100. Needs work.' },
    { at: T.scoreFix, time: '08:00', status: 'safe', kicker: 'One click on Fix', title: '54 → 92.' },
];
const STATUS = { quiet: 'Quiet', threat: 'Threat', safe: 'Handled', warn: 'Needs work' };

const sigh = '<div class="nf-dc-av"><svg viewBox="0 0 48 48"><use href="#logo"/></svg></div>';
const head = (name = 'Sigh', app = true) => `<div class="nf-dc-name">${name}${app ? ' <span class="nf-dc-app">APP</span>' : ''}</div>`;
const men = (n) => `<span class="nf-dc-men">@${n}</span>`;

// The five rooms with hotspots. `msg` is static HTML copied from the bot's replies.
const ROOMS = [
    {
        id: 'general', name: 'Hacked accounts', short: 'Hacks', where: '21:04 · # general', cmd: '/shield',
        blurb: 'When one account posts the same message in three or more channels within 30 seconds, Sigh deletes the copies, pauses the account and tells your staff why.',
        msg: `<div class="nf-dc-msg">${sigh}<div class="nf-dc-body">${head()}
            <div class="nf-dc-emb red"><h5>🛡️ Sigh Shield stopped a possible hacked account</h5>
            <span><b>Member:</b> ${men('Alex')} (alex)</span>
            <span><b>Why:</b> the same message in 3 channels within 4 seconds.</span>
            <span><b>What I did:</b> deleted 3 messages, timed out for 1 hour (case #21), sent them steps to secure their account.</span>
            <span><b>Channels:</b> #general #memes #events</span>
            <small>Was this a real person posting on purpose? Press Undo.</small></div>
            <div class="nf-dc-btns"><span>↩ Undo (remove timeout)</span><span>Add Sigh to another server</span></div></div></div>`,
    },
    {
        id: 'memes', name: 'Scam links', short: 'Scams', where: '23:40 · # memes', cmd: '/filter',
        blurb: 'Fake gifts and look-alike links (disc0rd, steamcommunlty, masked links) are deleted, and the sender is told what to do if their account was hacked.',
        msg: `<div class="nf-dc-msg gone"><div class="nf-dc-av red">F</div><div class="nf-dc-body">${head('fr33-nitro', false)}
            <p>FREE NITRO 🎁 claim before it’s gone → <u>disc0rd-gift.ru/claim</u></p></div></div>
            <div class="nf-dc-msg">${sigh}<div class="nf-dc-body">${head()}
            <p>🛡️ ${men('fr33-nitro')}, I removed a scam link (fake Discord gift). If your account was hacked, change your password.</p></div></div>`,
    },
    {
        id: 'welcome', name: 'Raids', short: 'Raids', where: '02:13 · # welcome', cmd: '/lockdown',
        blurb: 'When lots of accounts join at once, Sigh locks every channel members can talk in. Staff can still talk, and /lockdown end puts every permission back exactly as it was.',
        msg: `<div class="nf-dc-sys">→ raid_bot_24 joined the server</div>
            <div class="nf-dc-msg">${sigh}<div class="nf-dc-body">${head()}
            <div class="nf-dc-emb red"><h5>🚨 Raid detected</h5>
            <span><b>12 members joined in 30 seconds.</b></span>
            <span>🔒 Locked 9 channels. End it with <code>/lockdown end</code>.</span>
            <small>Check the newest members, then end it with /lockdown end.</small></div></div></div>`,
    },
    {
        id: 'roles', name: 'Safety score', short: 'Score', where: '08:00 · Roles & settings', cmd: '/checkup',
        blurb: 'A score out of 100 for your roles and settings, in plain English. Fix only changes what’s marked, and Undo works for 30 minutes.',
        msg: `<div class="nf-dc-msg">${sigh}<div class="nf-dc-body">${head()}
            <div class="nf-dc-emb amber"><h5>🩺 Chill Corner: 54/100 · 🟠 Needs work</h5>
            <span>🔴 <b>Everyone has staff permissions</b></span>
            <span>🟠 <b>Lots of people have Administrator</b></span>
            <span>🟡 <b>Scam link filter is off</b></span></div>
            <div class="nf-dc-btns"><span class="pri">🔧 Fix 3 things</span><span>📣 Share score</span></div>
            <div class="nf-dc-emb green"><h5>🩺 Chill Corner: 92/100 · 💚 Great</h5>
            <span class="ok">Removed staff permissions from @everyone</span>
            <span class="ok">Admin kept on 1 role, removed from 3</span>
            <span class="ok">Scam link filter on</span></div></div></div>`,
    },
    {
        id: 'admin', name: 'Just say it', short: 'Ask', where: 'Any time · # admin-chat', cmd: '@Sigh or /sigh',
        blurb: 'No dashboard to learn. Tell Sigh what you want in normal words. It shows exactly what it changed, with an Undo button.',
        msg: `<div class="nf-dc-msg"><div class="nf-dc-av staff">M</div><div class="nf-dc-body">${head('Mia', false)}
            <p>${men('Sigh')} lock everything if we get raided and slow down #memes</p></div></div>
            <div class="nf-dc-msg">${sigh}<div class="nf-dc-body">${head()}
            <p>Done. Here’s what I changed:</p>
            <div class="nf-dc-emb"><span class="ok">Raid protection on: if 10+ accounts join within 30 seconds, I lock the server</span>
            <span class="ok">Slow mode in #memes: 10 seconds</span></div>
            <div class="nf-dc-btns"><span>↩ Undo</span></div></div></div>`,
    },
];
// Hotspot = the middle of each room on the last frame (Roles & settings: above Sigh).
// With real frames, replace with measured pixels, e.g. spot: [612, 318].
ROOMS.forEach((r) => {
    const [x, y, z] = roomCentre(r.id);
    r.spot ??= projectPlan([x, y, r.id === 'roles' ? z - 2.6 : z]);
});

export function mountNightFilm(root, { main }) {
    const $ = (s) => root.querySelector(s) || document.querySelector(s);
    const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ---------- keep the subject on screen: the middle of the frame while flying, the whole plan at the end
    const PLAN = (() => {
        const r = planRect();
        const pad = 40;
        return [r[0] - pad, r[1] - pad, r[2] + pad * 2, r[3] + pad * 2];
    })();
    // Desktop: the frame's own middle, so the scene stays right of the clock (scene.js draws it at x = 960).
    // Phones: crop around the scene itself.
    const FLIGHT_SAFE = SMALL_SCREEN ? [600, 170, 720, 560] : [330, 150, 940, 600];
    const safeAt = (p) => {
        const t = clamp((p - 0.74) / 0.12);
        return FLIGHT_SAFE.map((v, i) => lerp(v, PLAN[i], t));
    };

    // ---------- overlays
    const stage = $('[data-stage]');
    const hero = $('[data-hero]');
    const clock = $('[data-clock]');
    const dawn = document.querySelector('[data-dawn]'); // homepage only
    const clockLabel = $('.nf-clock-label');
    const statusEl = $('[data-status]');
    const caption = $('[data-caption]');
    const capKicker = $('[data-cap-kicker]');
    const capTitle = $('[data-cap-title]');
    const rail = $('[data-rail]');
    const plan = $('[data-plan]');
    const spots = $('[data-spots]');
    // Homepage extras (optional, /inside/ doesn't have them): numbered room list, "x of 5 seen", "Start here", All done.
    const roomList = $('[data-room-list]');
    const progress = $('[data-progress]');
    const doneBox = $('[data-done]');
    const startTag = $('[data-start]');
    const seen = new Set();

    ROOMS.forEach((r, i) => {
        const b = document.createElement('button');
        b.className = 'nf-spot';
        b.type = 'button';
        b.dataset.index = String(i);
        b.setAttribute('aria-label', `Room ${i + 1}, ${r.name}: see what Sigh did`);
        b.innerHTML = '<span class="nf-spot-dot" aria-hidden="true"></span><span class="nf-spot-label"><strong></strong><small></small></span>';
        b.querySelector('.nf-spot-dot').textContent = String(i + 1);
        b.querySelector('strong').textContent = SMALL_SCREEN ? r.short : r.name;
        b.querySelector('small').textContent = r.where.split(' · ')[1];
        spots.append(b);
        if (roomList) {
            const li = document.createElement('li');
            li.innerHTML = '<button type="button" class="nf-room-btn"><span class="nf-room-n" aria-hidden="true"></span><span class="nf-room-t"><strong></strong><small></small></span><span class="nf-room-go" aria-hidden="true">→</span></button>';
            const rb = li.querySelector('button');
            rb.dataset.index = String(i);
            li.querySelector('.nf-room-n').textContent = String(i + 1);
            li.querySelector('strong').textContent = r.name;
            li.querySelector('small').textContent = r.where;
            roomList.append(li);
        }
    });
    // Hovering a list item highlights its pin on the plan, and the other way round.
    const highlight = (i, on) => {
        spots.children[i]?.classList.toggle('is-hl', on);
        roomList?.querySelectorAll('.nf-room-btn')[i]?.classList.toggle('is-hl', on);
    };
    [spots, roomList].forEach((box) => box?.addEventListener('pointerover', (e) => {
        const b = e.target.closest('[data-index]');
        if (b) highlight(+b.dataset.index, true);
    }));
    [spots, roomList].forEach((box) => box?.addEventListener('pointerout', (e) => {
        const b = e.target.closest('[data-index]');
        if (b) highlight(+b.dataset.index, false);
    }));
    const nextUnseen = () => ROOMS.findIndex((r, i) => !seen.has(i));
    function markSeen(i) {
        seen.add(i);
        spots.children[i]?.classList.add('is-seen');
        roomList?.querySelectorAll('.nf-room-btn')[i]?.classList.add('is-seen');
        const all = seen.size === ROOMS.length;
        if (progress) {
            progress.querySelector('b').style.width = `${(seen.size / ROOMS.length) * 100}%`;
            progress.querySelector('span').textContent = all ? `All ${ROOMS.length} seen ✓` : `${seen.size} of ${ROOMS.length} seen`;
        }
        if (doneBox) { doneBox.hidden = !all; doneBox.parentElement.classList.toggle('is-done', all); }
        if (startTag) {
            startTag.textContent = 'Next room';
            const n = nextUnseen();
            startTag.classList.toggle('is-on', n >= 0 && stage.classList.contains('is-plan'));
            if (n >= 0 && lastFit) {
                const [x, y] = lastFit.toScreen(...ROOMS[n].spot);
                startTag.style.left = `${x}px`;
                startTag.style.top = `${y}px`;
            }
        }
    }

    const mins = (s) => { const [h, m] = s.split(':').map(Number); return ((h + 3) % 24) * 60 + m; }; // 21:00 = 0
    const fmt = (v) => { const h = (Math.floor(v / 60) + 21) % 24; return `${String(h).padStart(2, '0')}:${String(Math.round(v) % 60).padStart(2, '0')}`; };

    let lastBeat = -1;
    let lastFit = null;
    function syncOverlays(p, fit) {
        hero.style.opacity = String(1 - clamp(p / 0.06));
        hero.style.transform = `translateY(${-p * 600}px)`;
        hero.style.visibility = p > 0.07 ? 'hidden' : '';

        let i = BEATS.length - 1;
        while (i > 0 && p < BEATS[i].at) i--;
        const a = BEATS[i];
        const b = BEATS[i + 1];
        // the clock runs through the quiet hours between two events
        if (b && a.time !== b.time) {
            const t = clamp((p - a.at) / (b.at - a.at));
            let from = mins(a.time), to = mins(b.time);
            clock.textContent = fmt(lerp(from, to, clamp((t - 0.35) / 0.65)));
        } else clock.textContent = a.time;
        const now = mins(clock.textContent); // minutes since 21:00
        if (dawn) dawn.style.opacity = (0.7 * clamp((now - mins('05:00')) / (mins('08:00') - mins('05:00'))) + 0.3 * clamp((p - T.scoreFix) / (1 - T.scoreFix))).toFixed(3);
        if (clockLabel) clockLabel.textContent = now >= mins('05:00') ? 'Chill Corner · this morning' : 'Chill Corner · tonight';
        if (i !== lastBeat) {
            lastBeat = i;
            statusEl.dataset.state = a.status;
            statusEl.querySelector('b').textContent = STATUS[a.status];
            capKicker.textContent = a.kicker;
            capTitle.textContent = a.title;
            caption.classList.remove('swap');
            void caption.offsetWidth;
            caption.classList.add('swap');
        }
        rail.style.transform = `scaleY(${p})`;
        const intro = String(clamp((p - 0.065) / 0.03)); // only after the hero has gone
        clock.parentElement.style.setProperty('--intro', intro);
        caption.style.setProperty('--intro', intro);

        const planOn = p >= T.plan;
        stage.classList.toggle('is-plan', planOn);
        spots.querySelectorAll('.nf-spot').forEach((el) => {
            el.tabIndex = planOn ? 0 : -1;
            const [x, y] = fit.toScreen(...ROOMS[+el.dataset.index].spot);
            el.style.left = `${x}px`;
            el.style.top = `${y}px`;
        });
        if (startTag) {
            const n = nextUnseen();
            startTag.classList.toggle('is-on', planOn && n >= 0);
            if (n >= 0) {
                const [x, y] = fit.toScreen(...ROOMS[n].spot);
                startTag.style.left = `${x}px`;
                startTag.style.top = `${y}px`;
            }
        }
        roomList?.querySelectorAll('button').forEach((el) => (el.tabIndex = planOn ? 0 : -1));
        plan.setAttribute('aria-hidden', String(!planOn));
        lastFit = fit;
    }

    const film = createScrollFilm({
        track: $('[data-film]'),
        canvas: $('[data-film-canvas]'),
        frame: FRAME,
        frames: NIGHT_FRAMES,
        safe: safeAt,
        fallback: (ctx, p) => drawScene(ctx, p),
        onRender: syncOverlays,
        background: '#09090b',
    });
    document.fonts?.ready.then(() => film.refresh()); // room labels are drawn with Inter

    // ---------- room viewer
    const room = $('[data-room]');
    const roomCanvas = $('[data-room-canvas]');
    const rctx = roomCanvas.getContext('2d');

    const thumbs = $('[data-thumbs]');
    let current = -1;
    let opener = null;
    let swayRaf = 0;
    let pointer = 0;
    const roomImages = {};

    // Real stills (rooms/<id>.webp, 1600x900) replace the drawn rooms once they exist.
    ROOMS.forEach((r) => {
        const img = new Image();
        img.onload = () => {
            roomImages[r.id] = img;
            if (current >= 0 && ROOMS[current].id === r.id) paintRoom(0);
            paintThumb(r.id);
        };
        img.src = new URL(`../inside/rooms/${r.id}.webp`, import.meta.url).href;
    });

    function paintInto(ctx, w, h, dpr, id, sway, cover) {
        const fit = fitFrame(w, h, FRAME, cover ? [0, 0, FRAME.w, FRAME.h] : [300, 120, 1000, 660]);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = '#09090b';
        ctx.fillRect(0, 0, w * dpr, h * dpr);
        ctx.setTransform(dpr * fit.s, 0, 0, dpr * fit.s, dpr * fit.ox, dpr * fit.oy);
        if (roomImages[id]) ctx.drawImage(roomImages[id], 0, 0, FRAME.w, FRAME.h);
        else drawRoomView(ctx, id, sway);
    }

    ROOMS.forEach((r, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'nf-thumb';
        b.dataset.index = String(i);
        b.innerHTML = '<canvas width="320" height="180" aria-hidden="true"></canvas><span></span>';
        b.querySelector('span').textContent = r.name;
        thumbs.append(b);
    });
    function paintThumb(id) {
        const i = ROOMS.findIndex((r) => r.id === id);
        const c = thumbs.children[i]?.querySelector('canvas');
        if (c) paintInto(c.getContext('2d'), 160, 90, 2, id, 0, true);
    }
    const paintThumbs = () => ROOMS.forEach((r) => paintThumb(r.id));
    paintThumbs();
    document.fonts?.ready.then(paintThumbs);

    function paintRoom(sway) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = roomCanvas.clientWidth;
        const h = roomCanvas.clientHeight;
        if (roomCanvas.width !== Math.round(w * dpr)) {
            roomCanvas.width = Math.round(w * dpr);
            roomCanvas.height = Math.round(h * dpr);
        }
        paintInto(rctx, w, h, dpr, ROOMS[current].id, sway, false);
    }

    function swayLoop(t0) {
        const loop = (t) => {
            paintRoom(Math.sin((t - t0) / 2600) * 0.6 + pointer * 0.4);
            swayRaf = requestAnimationFrame(loop);
        };
        swayRaf = requestAnimationFrame(loop);
    }
    room.addEventListener('pointermove', (e) => (pointer = (e.clientX / window.innerWidth) * 2 - 1));

    function showRoom(i) {
        current = (i + ROOMS.length) % ROOMS.length;
        const r = ROOMS[current];
        $('[data-room-title]').textContent = r.name;
        $('[data-room-kicker]').textContent = r.where;
        $('[data-room-blurb]').textContent = r.blurb;
        $('[data-room-msg]').innerHTML = r.msg; // static copy from this file, no user input
        const cmd = $('[data-room-cmd]');
        cmd.replaceChildren('Free on every server · ', Object.assign(document.createElement('code'), { textContent: r.cmd }));
        markSeen(current);
        // Guide through all five: "Next room" until every room is seen, then the call to action.
        const nextBtn = $('[data-room-next]');
        const doneLink = $('[data-room-done]');
        if (nextBtn && doneLink) {
            const n = nextUnseen();
            nextBtn.hidden = n < 0;
            doneLink.hidden = n >= 0;
            if (n >= 0) {
                nextBtn.dataset.index = String(n);
                nextBtn.textContent = `Next room: ${ROOMS[n].name} →`;
            }
        }
        [...thumbs.children].forEach((b, k) => b.setAttribute('aria-current', String(k === current)));
        $('.nf-room-panel').scrollTop = 0; // phones: every room starts at the top of the sheet
        room.classList.remove('swap');
        void room.offsetWidth;
        room.classList.add('swap');
        paintRoom(0);
    }

    function openRoom(i, fromEl) {
        opener = fromEl || document.activeElement;
        if (lastFit) { // zoom into the room's pin (also when opened from the list)
            const [x, y] = lastFit.toScreen(...ROOMS[i].spot);
            stage.style.transformOrigin = `${x}px ${y}px`;
        }
        stage.classList.add('is-zooming');
        document.documentElement.classList.add('nf-room-open');
        main.inert = true;
        room.hidden = false;
        showRoom(i);
        requestAnimationFrame(() => room.classList.add('in'));
        if (!reduceMotion()) swayLoop(performance.now());
        $('[data-back]').focus();
    }

    function closeRoom() {
        if (room.hidden) return;
        cancelAnimationFrame(swayRaf);
        room.classList.remove('in');
        stage.classList.remove('is-zooming');
        document.documentElement.classList.remove('nf-room-open');
        main.inert = false;
        const done = () => {
            room.hidden = true;
            opener?.focus({ preventScroll: true });
        };
        if (reduceMotion()) done();
        else setTimeout(done, 450);
        current = -1;
    }

    spots.addEventListener('click', (e) => {
        const b = e.target.closest('.nf-spot');
        if (b) openRoom(+b.dataset.index, b);
    });
    roomList?.addEventListener('click', (e) => {
        const b = e.target.closest('.nf-room-btn');
        if (b) openRoom(+b.dataset.index, b);
    });
    $('[data-room-next]')?.addEventListener('click', (e) => showRoom(+e.currentTarget.dataset.index));
    $('[data-room-done]')?.addEventListener('click', () => setTimeout(closeRoom, 300));
    thumbs.addEventListener('click', (e) => {
        const b = e.target.closest('.nf-thumb');
        if (b) showRoom(+b.dataset.index);
    });
    $('[data-back]').addEventListener('click', closeRoom);
    $('[data-prev]').addEventListener('click', () => showRoom(current - 1));
    $('[data-next]').addEventListener('click', () => showRoom(current + 1));
    document.addEventListener('keydown', (e) => {
        if (room.hidden) return;
        if (e.key === 'Escape') closeRoom();
        if (e.key === 'ArrowRight') showRoom(current + 1);
        if (e.key === 'ArrowLeft') showRoom(current - 1);
        if (e.key === 'Tab') {
            const f = [...room.querySelectorAll('button')];
            const first = f[0];
            const last = f[f.length - 1];
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        }
    });
    window.addEventListener('resize', () => current >= 0 && paintRoom(0));
    return film;
}
