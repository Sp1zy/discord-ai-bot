// The server, drawn in code: one night in "Chill Corner" (a made-up server).
// A tiny canvas-2D 3D renderer: perspective camera on a spline, channels as glowing
// rooms, members as dots, and the four attacks from the tour (hacked account, scam
// link, raid, checkup) played out by scroll progress p (0..1).
//
// Used by night-film.js (homepage hero + /inside/). This is the stand-in for AI footage
// (see SHOT-LIST.md in Sigh Business/drafts/inside-film). It is also good enough to ship on its own: white light on black,
// colour only for status (red = threat, green = safe, amber = needs work).

export const FRAME = { w: 1600, h: 900 };

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const seg = (p, a, b) => clamp((p - a) / (b - a));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

const RED = [239, 68, 68];
const GREEN = [62, 207, 142]; // #3ecf8e, same green as the bot and the score card
const AMBER = [245, 165, 36]; // #f5a524
const WHITE = [255, 255, 255];
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

function rng(seed) {
    let s = seed >>> 0;
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// ---------- the server (x → right, z → towards the viewer, y up; one unit ≈ one metre)
export const ROOMS = [
    { id: 'welcome', label: '# welcome', x0: 0, x1: 9, z0: 0, z1: 8 },
    { id: 'general', label: '# general', x0: 9, x1: 21, z0: 0, z1: 8 },
    { id: 'memes', label: '# memes', x0: 21, x1: 30, z0: 0, z1: 8 },
    { id: 'events', label: '# events', x0: 0, x1: 8, z0: 8, z1: 18 },
    { id: 'roles', label: 'Roles & settings', x0: 8, x1: 16, z0: 8, z1: 18 },
    { id: 'modlog', label: '# mod-log', x0: 16, x1: 23, z0: 8, z1: 18 },
    { id: 'admin', label: '# admin-chat', x0: 23, x1: 30, z0: 8, z1: 18 },
];
const ROOM = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
export const roomCentre = (id, y = 0) => { const r = ROOM[id]; return [(r.x0 + r.x1) / 2, y, (r.z0 + r.z1) / 2]; };
const WALL_H = 1.15;

// Walls as segments with door gaps; the gaps become lock bars during the raid.
const WALL_RUNS = [
    // outer walls; the front door of #welcome is the gap on the left (where joins arrive)
    { a: [0, 0], b: [30, 0], gaps: [] },
    { a: [30, 0], b: [30, 18], gaps: [] },
    { a: [0, 18], b: [30, 18], gaps: [] },
    { a: [0, 0], b: [0, 18], gaps: [[2.8, 5.2]] },
    // inside
    { a: [0, 8], b: [30, 8], gaps: [[3.6, 5.2], [11.6, 13.2], [18.6, 20.2], [25.6, 27.2]] },
    { a: [9, 0], b: [9, 8], gaps: [[3.2, 4.8]] },
    { a: [21, 0], b: [21, 8], gaps: [[3.2, 4.8]] },
    { a: [8, 8], b: [8, 18], gaps: [[12.2, 13.8]] },
    { a: [16, 8], b: [16, 18], gaps: [[12.2, 13.8]] },
    { a: [23, 8], b: [23, 18], gaps: [[12.2, 13.8]] },
];
const WALLS = [];
const DOORS = [];
for (const w of WALL_RUNS) {
    const horiz = w.a[1] === w.b[1];
    const from = horiz ? w.a[0] : w.a[1];
    const to = horiz ? w.b[0] : w.b[1];
    const at = (v) => (horiz ? [v, w.a[1]] : [w.a[0], v]);
    let cur = from;
    for (const [g0, g1] of w.gaps) {
        WALLS.push([at(cur), at(g0)]);
        DOORS.push([at(g0), at(g1)]);
        cur = g1;
    }
    WALLS.push([at(cur), at(to)]);
}

// Members: dots that drift a little as you scroll.
const MEMBERS = [];
{
    const R = rng(1912);
    const counts = { welcome: 4, general: 11, memes: 7, events: 6, modlog: 2, admin: 3 };
    for (const [id, n] of Object.entries(counts)) {
        const r = ROOM[id];
        for (let k = 0; k < n; k++) {
            MEMBERS.push({
                room: id,
                x: lerp(r.x0 + 1.2, r.x1 - 1.2, R()),
                z: lerp(r.z0 + 1.4, r.z1 - 1.2, R()),
                ph: R() * 6.28, amp: 0.25 + R() * 0.45,
                staff: id === 'admin' || id === 'modlog',
            });
        }
    }
}
const ALEX = { x: 13.2, z: 4.6 };
const SIGH = [12.5, 3, 15]; // Sigh floats above Roles & settings
const SPAM = [
    { at: 0.19, pos: [14.6, 0, 3.2] },
    { at: 0.215, pos: [25.4, 0, 4.4] },
    { at: 0.24, pos: [4.2, 0, 13.6] },
];
const SCAM_FROM = [44, 6, -10];
const SCAM_TO = [25.8, 0, 2.6];
const RAIDERS = [];
{
    const R = rng(77);
    for (let k = 0; k < 12; k++) {
        RAIDERS.push({
            start: 0.5 + k * 0.0062,
            from: [-16 - R() * 8, 0, 1 + R() * 7],
            to: [1.4 + R() * 6.4, 0, 1.2 + R() * 5.6],
        });
    }
}

// ---------- timeline (progress points shared with inside.js captions)
export const T = {
    shieldSpam: 0.185, shieldFix: 0.27, shieldDone: 0.305,
    scamIn: 0.34, scamLand: 0.385, scamFix: 0.43, scamDone: 0.455,
    raidIn: 0.5, raidLock: 0.595, raidEnd: 0.665,
    scanFrom: 0.68, scanTo: 0.755, scoreFix: 0.77,
    plan: 0.88,
};

// ---------- camera
// The picture is centred a little right of the middle, so the clock and captions on the
// left never sit on top of the action.
const CX = FRAME.w * 0.6;
function makeCamera(pos, target, fov, cx = CX, cy = FRAME.h / 2) {
    const f = norm(sub(target, pos));
    const r = norm(cross(f, [0, 1, 0]));
    const u = cross(r, f);
    return { pos, f, r, u, cx, cy, focal: FRAME.h / 2 / Math.tan((fov * Math.PI) / 360) };
}
function project(cam, p) {
    const d = sub(p, cam.pos);
    const z = dot(d, cam.f);
    if (z < 0.2) return null;
    return [cam.cx + (dot(d, cam.r) * cam.focal) / z, cam.cy - (dot(d, cam.u) * cam.focal) / z, z];
}

// Opening shot sits under the headline (phones: lower, the headline is taller there).
const OPEN_CY = window.matchMedia('(max-width: 760px)').matches ? 0.93 : 0.74;
const KEYS = [
    { p: 0.0, pos: [50, 27, 55], tgt: [10, -1, 11], fov: 34, cy: OPEN_CY },
    { p: 0.12, pos: [40, 24, 46], tgt: [15, 0, 8], fov: 36 },
    { p: 0.23, pos: [24, 21, 38], tgt: [12, 0, 10], fov: 42 },
    { p: 0.39, pos: [36, 13, 22], tgt: [24, 0, 4], fov: 42 },
    { p: 0.55, pos: [-8, 13, 24], tgt: [2, 0, 5], fov: 46 },
    { p: 0.7, pos: [15, 26, 34], tgt: [14, 0, 10], fov: 40 },
    { p: 0.86, pos: [11.5, 46, 17.5], tgt: [11.5, 0, 9], fov: 40 },
    { p: 1.0, pos: [11.5, 44, 17], tgt: [11.5, 0, 9], fov: 40 },
];
function catmull(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    return p1.map((_, i) => 0.5 * (2 * p1[i] + (-p0[i] + p2[i]) * t + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3));
}
export function cameraAt(p) {
    let i = 0;
    while (i < KEYS.length - 2 && p > KEYS[i + 1].p) i++;
    const a = KEYS[Math.max(0, i - 1)], b = KEYS[i], c = KEYS[i + 1], d = KEYS[Math.min(KEYS.length - 1, i + 2)];
    const t = smooth(clamp((p - b.p) / (c.p - b.p)));
    const cy = lerp(b.cy ?? 0.5, c.cy ?? 0.5, t) * FRAME.h; // opening shot sits low, under the headline
    return makeCamera(catmull(a.pos, b.pos, c.pos, d.pos, t), catmull(a.tgt, b.tgt, c.tgt, d.tgt, t), lerp(b.fov, c.fov, t), CX, cy);
}
const FINAL_CAM = cameraAt(1);
/** Frame-space position of a world point on the final (floor plan) frame. */
export const projectPlan = (p) => project(FINAL_CAM, p).slice(0, 2);
export const planRect = () => {
    const pts = [[0, 0, 0], [30, 0, 0], [30, 0, 18], [0, 0, 18]].map(projectPlan);
    const xs = pts.map((q) => q[0]);
    const ys = pts.map((q) => q[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
};

// ---------- drawing helpers
function poly(ctx, cam, pts) {
    const s = pts.map((q) => project(cam, q));
    if (s.some((q) => !q)) return false;
    ctx.beginPath();
    s.forEach((q, k) => (k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
    ctx.closePath();
    return true;
}
function glowLine(ctx, a, b, c, alpha, w = 1.4) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(c, alpha * 0.16);
    ctx.lineWidth = w * 6;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    ctx.strokeStyle = rgba(c, alpha * 0.9);
    ctx.lineWidth = w;
    ctx.stroke();
}
function halo(ctx, x, y, r, c, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(c, alpha));
    g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
function dotAt(ctx, cam, p, size, c, alpha = 1, glow = 0) {
    const s = project(cam, p);
    if (!s) return null;
    const r = Math.max(1.2, (size * cam.focal) / s[2]);
    if (glow) halo(ctx, s[0], s[1], r * 4, c, glow * alpha);
    ctx.fillStyle = rgba(c, alpha);
    ctx.beginPath(); ctx.arc(s[0], s[1], r, 0, Math.PI * 2); ctx.fill();
    return [s[0], s[1], r];
}
/** Little chat-message tile standing on the floor (a posted message). */
function tile(ctx, cam, p, c, alpha, scale = 1) {
    const s = project(cam, [p[0], 0.55, p[2]]);
    if (!s || alpha <= 0) return;
    const k = (cam.focal / s[2]) * scale;
    const w = 1.9 * k, h = 0.85 * k;
    halo(ctx, s[0], s[1], w * 1.4, c, 0.35 * alpha);
    ctx.fillStyle = rgba(c, 0.9 * alpha);
    roundRect(ctx, s[0] - w / 2, s[1] - h / 2, w, h, h * 0.3);
    ctx.fill();
    ctx.fillStyle = rgba([255, 255, 255], 0.85 * alpha);
    for (let k2 = 0; k2 < 2; k2++) ctx.fillRect(s[0] - w * 0.36, s[1] - h * 0.18 + k2 * h * 0.3, w * (k2 ? 0.42 : 0.66), Math.max(1, h * 0.1));
}
function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}
function ring(ctx, cam, centre, radius, c, alpha, w = 1.5) {
    if (alpha <= 0) return;
    const pts = [];
    for (let k = 0; k <= 48; k++) {
        const a = (k / 48) * Math.PI * 2;
        const q = project(cam, [centre[0] + Math.cos(a) * radius, centre[1], centre[2] + Math.sin(a) * radius]);
        if (!q) return;
        pts.push(q);
    }
    for (const [lw, la] of [[w * 6, 0.14], [w, 0.9]]) {
        ctx.strokeStyle = rgba(c, alpha * la);
        ctx.lineWidth = lw;
        ctx.beginPath();
        pts.forEach((q, k) => (k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
        ctx.stroke();
    }
}
/** An arc through the air between two floor points (a message being copied, a beam). */
function arc(ctx, cam, a, b, height, c, alpha, upto = 1) {
    if (alpha <= 0 || upto <= 0) return;
    const pts = [];
    for (let k = 0; k <= 32 * upto; k++) {
        const t = k / 32;
        const q = project(cam, [lerp(a[0], b[0], t), lerp(a[1], b[1], t) + Math.sin(t * Math.PI) * height, lerp(a[2], b[2], t)]);
        if (q) pts.push(q);
    }
    for (const [lw, la] of [[7, 0.12], [1.4, 0.85]]) {
        ctx.strokeStyle = rgba(c, alpha * la);
        ctx.lineWidth = lw;
        ctx.beginPath();
        pts.forEach((q, k) => (k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
        ctx.stroke();
    }
}

// Faint dot field around the server (the rest of Discord, at night).
const FIELD = [];
{
    const R = rng(4);
    for (let k = 0; k < 520; k++) FIELD.push([-60 + R() * 150, 0, -60 + R() * 140, R()]);
}

// Room colour from the story (status colour fades in and out around each event).
function roomTint(id, p) {
    const pulse = (a, b, c, d) => seg(p, a, b) * (1 - seg(p, c, d));
    let c = null, a = 0;
    const set = (col, v) => { if (v > a) { a = v; c = col; } };
    if (id === 'general') { set(RED, pulse(T.shieldSpam - 0.01, T.shieldSpam + 0.02, T.shieldFix, T.shieldDone)); set(GREEN, pulse(T.shieldFix + 0.01, T.shieldDone, T.shieldDone + 0.02, T.scamIn)); }
    if (id === 'memes') {
        set(RED, pulse(0.21, 0.225, T.shieldFix, T.shieldDone));
        set(RED, pulse(T.scamLand - 0.01, T.scamLand, T.scamFix, T.scamDone));
        set(GREEN, pulse(T.scamFix + 0.01, T.scamDone, T.scamDone + 0.02, T.raidIn));
    }
    if (id === 'events') set(RED, pulse(0.235, 0.25, T.shieldFix, T.shieldDone));
    if (id === 'modlog') set(WHITE, pulse(T.shieldDone - 0.01, T.shieldDone + 0.01, T.shieldDone + 0.03, T.scamIn) * 0.8);
    if (id === 'welcome') { set(RED, pulse(T.raidIn + 0.02, T.raidIn + 0.05, T.raidLock + 0.03, T.raidEnd)); set(GREEN, pulse(0.82, 0.84, 0.9, 0.95) * 0.6); }
    if (id === 'roles') {
        set(AMBER, pulse(T.scanFrom + 0.02, T.scanFrom + 0.04, T.scoreFix, T.scoreFix + 0.015));
        set(GREEN, pulse(T.scoreFix, T.scoreFix + 0.015, 0.84, 0.9));
    }
    return c ? [c, a] : null;
}

/**
 * Draws the whole scene for progress p. `opts.cam` overrides the scroll camera (room viewer),
 * `opts.focus` dims every room except one.
 */
export function drawScene(ctx, p, opts = {}) {
    const cam = opts.cam || cameraAt(p);
    // background: near-black with a soft spotlight under the server
    ctx.fillStyle = '#09090b';
    ctx.fillRect(-2000, -2000, FRAME.w + 4000, FRAME.h + 4000);
    const c0 = project(cam, [15, 0, 9]);
    if (c0) halo(ctx, c0[0], c0[1], (34 * cam.focal) / c0[2], WHITE, 0.07);

    // dot field
    for (const f of FIELD) {
        if (f[0] > -1 && f[0] < 31 && f[2] > -1 && f[2] < 19) continue;
        const s = project(cam, f);
        if (!s || s[0] < -50 || s[0] > FRAME.w + 50 || s[1] < -50 || s[1] > FRAME.h + 50) continue;
        const r = Math.max(0.6, (0.07 * cam.focal) / s[2]);
        ctx.fillStyle = rgba(WHITE, 0.08 + f[3] * 0.18);
        ctx.fillRect(s[0] - r / 2, s[1] - r / 2, r, r);
    }

    // floors
    const scanX = p > T.scanFrom && p < T.scanTo + 0.01 ? lerp(-1, 31, seg(p, T.scanFrom, T.scanTo)) : null;
    for (const r of ROOMS) {
        const dim = opts.focus && opts.focus !== r.id ? 0.45 : 1;
        if (!poly(ctx, cam, [[r.x0, 0, r.z0], [r.x1, 0, r.z0], [r.x1, 0, r.z1], [r.x0, 0, r.z1]])) continue;
        ctx.fillStyle = r.id === 'roles' ? '#141418' : '#111114';
        ctx.fill();
        const tint = roomTint(r.id, p);
        if (tint) { ctx.fillStyle = rgba(tint[0], 0.2 * tint[1] * dim); ctx.fill(); }
        if (scanX !== null && scanX > r.x0) {
            // area the checkup has already looked at
            const x = Math.min(scanX, r.x1);
            if (poly(ctx, cam, [[r.x0, 0, r.z0], [x, 0, r.z0], [x, 0, r.z1], [r.x0, 0, r.z1]])) { ctx.fillStyle = rgba(WHITE, 0.035); ctx.fill(); }
        }
        if (dim < 1) { poly(ctx, cam, [[r.x0, 0, r.z0], [r.x1, 0, r.z0], [r.x1, 0, r.z1], [r.x0, 0, r.z1]]); ctx.fillStyle = 'rgba(9,9,11,0.55)'; ctx.fill(); }
    }
    // floor grid in Roles & permissions (a vault-like pattern so it reads as "settings", not a channel)
    {
        const r = ROOM.roles;
        ctx.strokeStyle = rgba(WHITE, 0.06);
        ctx.lineWidth = 1;
        for (let x = r.x0 + 1; x < r.x1; x += 1) { const a = project(cam, [x, 0, r.z0 + 0.5]), b = project(cam, [x, 0, r.z1 - 0.5]); if (a && b) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } }
    }

    // labels on the floor (screen-aligned, sized by distance)
    ctx.textBaseline = 'middle';
    for (const r of ROOMS) {
        const s = project(cam, [r.x0 + 0.7, 0, r.z0 + 0.9]);
        if (!s) continue;
        const size = clamp((0.62 * cam.focal) / s[2], 7, 22);
        if (size < 8) continue;
        ctx.font = `600 ${size}px Inter, system-ui, sans-serif`;
        ctx.textAlign = 'left';
        const dim = opts.focus && opts.focus !== r.id ? 0.35 : 1;
        ctx.fillStyle = rgba(WHITE, 0.55 * dim);
        ctx.fillText(r.label, s[0], s[1]);
    }

    // scan line (checkup)
    if (scanX !== null && scanX > -0.5 && scanX < 30.5) {
        const a = project(cam, [scanX, 0, -0.4]), b = project(cam, [scanX, 0, 18.4]);
        if (a && b) glowLine(ctx, a, b, WHITE, 0.9, 2);
    }

    // members
    const raidOut = seg(p, T.raidEnd, T.raidEnd + 0.05);
    for (const m of MEMBERS) {
        const wob = p * 40 + m.ph;
        const pos = [m.x + Math.cos(wob) * m.amp * 0.5, 0.3, m.z + Math.sin(wob * 0.8) * m.amp * 0.5];
        const dim = opts.focus && opts.focus !== m.room ? 0.35 : 1;
        dotAt(ctx, cam, pos, 0.2, WHITE, (m.staff ? 0.95 : 0.7) * dim, m.staff ? 0.15 : 0);
    }

    // Alex: normal → red (hacked) → paused (amber ring) → back to white once the night is over
    {
        const hacked = seg(p, 0.165, 0.18) * (1 - seg(p, T.shieldFix, T.shieldFix + 0.02));
        const paused = seg(p, T.shieldFix, T.shieldFix + 0.02) * (1 - seg(p, 0.84, 0.88));
        const c = hacked > 0.01 ? mix3(WHITE, RED, hacked) : mix3(WHITE, AMBER, paused * 0.8);
        const s = dotAt(ctx, cam, [ALEX.x, 0.3, ALEX.z], 0.24, c, 1, 0.25 + hacked * 0.4);
        if (paused > 0) ring(ctx, cam, [ALEX.x, 0.05, ALEX.z], 0.7, AMBER, paused * 0.7, 1.2);
        void s;
    }

    // the three copies of Alex's scam message, then Sigh deleting them
    const fix = seg(p, T.shieldFix, T.shieldDone);
    SPAM.forEach((m, k) => {
        const on = seg(p, m.at, m.at + 0.012);
        const a = on * (1 - seg(p, T.shieldFix + 0.008 * k, T.shieldFix + 0.02 + 0.008 * k));
        arc(ctx, cam, [ALEX.x, 0.3, ALEX.z], m.pos, 2.2 + k * 0.6, RED, 0.7 * a, seg(p, m.at - 0.01, m.at + 0.008));
        tile(ctx, cam, m.pos, RED, a, 1 - fix * 0.6);
        if (p > T.shieldFix - 0.004 && p < T.shieldDone + 0.01) arc(ctx, cam, SIGH, m.pos, 1.2, WHITE, 0.9 * (1 - seg(p, T.shieldDone - 0.01, T.shieldDone + 0.01)), seg(p, T.shieldFix - 0.004, T.shieldFix + 0.012));
        burst(ctx, cam, m.pos, seg(p, T.shieldFix + 0.008 * k + 0.01, T.shieldFix + 0.008 * k + 0.04), RED, k);
    });
    // the alert travelling to #mod-log
    if (p > T.shieldDone - 0.015 && p < T.scamIn) {
        const t = seg(p, T.shieldDone - 0.015, T.shieldDone + 0.01);
        arc(ctx, cam, SIGH, roomCentre('modlog', 0.3), 1.4, WHITE, 0.9 * (1 - seg(p, T.shieldDone + 0.02, T.scamIn)), t);
        if (t >= 1) tile(ctx, cam, roomCentre('modlog'), WHITE, 1 - seg(p, T.shieldDone + 0.02, T.scamIn), 1.1);
    }

    // scam link: flies in from outside, lands in #memes, deleted
    {
        const fly = seg(p, T.scamIn, T.scamLand);
        const gone = seg(p, T.scamFix, T.scamFix + 0.012);
        if (fly > 0 && gone < 1) {
            const t = smooth(fly);
            const pos = [lerp(SCAM_FROM[0], SCAM_TO[0], t), lerp(SCAM_FROM[1], 0, t) + Math.sin(t * Math.PI) * 4, lerp(SCAM_FROM[2], SCAM_TO[2], t)];
            if (fly < 1) {
                arc(ctx, cam, SCAM_FROM, pos, 0, RED, 0.25);
                dotAt(ctx, cam, pos, 0.32, RED, 1, 0.7);
            } else {
                tile(ctx, cam, SCAM_TO, RED, 1 - gone, 1.25);
                const s = project(cam, [SCAM_TO[0], 1.5, SCAM_TO[2]]);
                if (s) {
                    const size = clamp((0.55 * cam.focal) / s[2], 9, 18);
                    ctx.font = `600 ${size}px Inter, system-ui, sans-serif`;
                    ctx.textAlign = 'center';
                    ctx.fillStyle = rgba(RED, 1 - gone);
                    ctx.fillText('disc0rd-gift.ru', s[0], s[1]);
                }
            }
        }
        if (p > T.scamFix - 0.012 && p < T.scamDone) arc(ctx, cam, SIGH, SCAM_TO, 2, WHITE, 0.9 * (1 - seg(p, T.scamDone - 0.012, T.scamDone)), seg(p, T.scamFix - 0.012, T.scamFix));
        burst(ctx, cam, SCAM_TO, seg(p, T.scamFix + 0.004, T.scamFix + 0.03), RED, 7);
    }

    // raid: twelve accounts pour in through the front door, then every door locks
    const lock = seg(p, T.raidLock, T.raidLock + 0.02) * (1 - seg(p, T.raidEnd, T.raidEnd + 0.02));
    RAIDERS.forEach((r, k) => {
        const t = seg(p, r.start, r.start + 0.035);
        if (t <= 0 || raidOut >= 1) return;
        // outside → front door → a spot inside #welcome
        const door = [0, 0, 4];
        const pos = t < 0.6 ? mix3(r.from, door, smooth(t / 0.6)) : mix3(door, r.to, smooth((t - 0.6) / 0.4));
        const blink = lock > 0.5 ? 0.65 + 0.35 * Math.sin(p * 900 + k) : 1;
        dotAt(ctx, cam, [pos[0], 0.3, pos[2]], 0.22, RED, blink * (1 - raidOut), 0.5);
    });
    for (const [a, b] of DOORS) {
        if (lock <= 0) break;
        const pa = project(cam, [a[0], 0, a[1]]), pb = project(cam, [b[0], 0, b[1]]);
        const qa = project(cam, [a[0], WALL_H * 1.2, a[1]]), qb = project(cam, [b[0], WALL_H * 1.2, b[1]]);
        if (!pa || !pb || !qa || !qb) continue;
        ctx.fillStyle = rgba(WHITE, 0.22 * lock);
        ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.lineTo(qb[0], qb[1]); ctx.lineTo(qa[0], qa[1]); ctx.closePath(); ctx.fill();
        glowLine(ctx, qa, qb, WHITE, lock, 2);
    }

    // walls: translucent glass with a glowing top edge, far ones first
    const walls = WALLS.map(([a, b]) => {
        const mid = [(a[0] + b[0]) / 2, WALL_H / 2, (a[1] + b[1]) / 2];
        return { a, b, d: dot(sub(mid, cam.pos), cam.f) };
    }).sort((u, v) => v.d - u.d);
    for (const w of walls) {
        const { a, b } = w;
        if (!poly(ctx, cam, [[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], WALL_H, b[1]], [a[0], WALL_H, a[1]]])) continue;
        ctx.fillStyle = 'rgba(255,255,255,0.045)';
        ctx.fill();
        const ta = project(cam, [a[0], WALL_H, a[1]]), tb = project(cam, [b[0], WALL_H, b[1]]);
        const ba = project(cam, [a[0], 0, a[1]]), bb = project(cam, [b[0], 0, b[1]]);
        glowLine(ctx, ta, tb, WHITE, 0.75, 1.3);
        ctx.strokeStyle = rgba(WHITE, 0.18);
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(ba[0], ba[1]); ctx.lineTo(bb[0], bb[1]); ctx.stroke();
    }

    // room viewer only: Mia asks Sigh for something in #admin-chat and Sigh answers
    if (opts.focus === 'admin') {
        const ask = [25.4, 0, 12], reply = [27.6, 0, 14.6];
        tile(ctx, cam, ask, WHITE, 0.9, 1.1);
        arc(ctx, cam, SIGH, reply, 2.4, WHITE, 0.9);
        tile(ctx, cam, reply, GREEN, 1, 1.1);
    }

    // Sigh itself, floating over the settings room
    drawSigh(ctx, cam, p);

    // green "protected" lights once the night is over
    const calm = seg(p, 0.84, 0.9);
    if (calm > 0) for (const r of ROOMS) dotAt(ctx, cam, [r.x1 - 0.8, 0.1, r.z0 + 0.8], 0.16, GREEN, calm, 0.5);

    return cam;
}

function burst(ctx, cam, at, t, c, seed) {
    if (t <= 0 || t >= 1) return;
    const R = rng(900 + seed);
    for (let k = 0; k < 14; k++) {
        const a = R() * Math.PI * 2, sp = 0.6 + R() * 1.6;
        const p = [at[0] + Math.cos(a) * sp * t * 2, 0.5 + R() * 1.4 * t, at[2] + Math.sin(a) * sp * t * 2];
        dotAt(ctx, cam, p, 0.07, c, (1 - t) * 0.9);
    }
}

function drawSigh(ctx, cam, p) {
    const bob = Math.sin(p * 60) * 0.15;
    const s = project(cam, [SIGH[0], SIGH[1] + bob, SIGH[2]]);
    if (!s) return;
    const k = cam.focal / s[2];
    const busy = Math.max(
        seg(p, T.shieldFix - 0.01, T.shieldFix) * (1 - seg(p, T.shieldDone, T.shieldDone + 0.02)),
        seg(p, T.scamFix - 0.012, T.scamFix) * (1 - seg(p, T.scamDone, T.scamDone + 0.01)),
        seg(p, T.raidLock - 0.01, T.raidLock) * (1 - seg(p, T.raidLock + 0.03, T.raidLock + 0.05)),
        seg(p, T.scanFrom, T.scanFrom + 0.01) * (1 - seg(p, T.scanTo, T.scoreFix + 0.02)),
    );
    // shadow on the floor
    const f = project(cam, [SIGH[0], 0, SIGH[2]]);
    if (f) halo(ctx, f[0], f[1], 1.6 * k, WHITE, 0.08 + busy * 0.12);
    halo(ctx, s[0], s[1], (2.2 + busy * 1.4) * k, WHITE, 0.2 + busy * 0.25);
    // chat bubble with closed, relaxed eyes (the logo)
    const w = 1.5 * k, h = 1.1 * k, x = s[0] - w / 2, y = s[1] - h / 2;
    ctx.fillStyle = '#fff';
    roundRect(ctx, x, y, w, h, h * 0.3);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + w * 0.28, y + h * 0.95);
    ctx.lineTo(x + w * 0.28, y + h * 1.32);
    ctx.lineTo(x + w * 0.55, y + h * 0.95);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = Math.max(1, 0.09 * k);
    ctx.lineCap = 'round';
    for (const ex of [0.34, 0.66]) {
        ctx.beginPath();
        ctx.moveTo(x + w * (ex - 0.1), y + h * 0.45);
        ctx.quadraticCurveTo(x + w * ex, y + h * 0.62, x + w * (ex + 0.1), y + h * 0.45);
        ctx.stroke();
    }
    // a pulse when Sigh acts
    if (busy > 0) ring(ctx, cam, [SIGH[0], 0.05, SIGH[2]], 1.2 + ((p * 300) % 1) * 2.5, WHITE, busy * (1 - ((p * 300) % 1)) * 0.8, 1.2);
}

// ---------- room viewer: a close camera on one room, frozen at its moment in the story
const VIEWS = {
    general: { p: 0.262, pos: [16, 9, 17], tgt: [15, 0, 4.5] },
    memes: { p: 0.405, pos: [31, 8, 15], tgt: [25, 0, 3.5] },
    welcome: { p: 0.63, pos: [-7, 10, 17], tgt: [3.5, 0, 4] },
    roles: { p: 0.73, pos: [12, 12, 28], tgt: [12, 0, 12] },
    admin: { p: 0.93, pos: [33, 9, 26], tgt: [26.5, 0, 13] },
};
export function drawRoomView(ctx, id, sway = 0) {
    const v = VIEWS[id];
    const pos = [v.pos[0] + sway * 2.2, v.pos[1], v.pos[2] - Math.abs(sway) * 0.6];
    // centred left of the middle: the text panel sits on the right
    drawScene(ctx, v.p, { cam: makeCamera(pos, v.tgt, 44, FRAME.w * 0.36), focus: id });
}
