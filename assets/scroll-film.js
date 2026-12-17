// Scroll-scrubbed "film": maps the scroll position inside a tall section to a frame
// of an image sequence drawn on a sticky canvas. Same technique as the Apple-style
// product pages: export a video to numbered WebP frames, preload them, and draw the
// frame that matches the scroll progress. With no frames yet, `fallback` draws the
// scene in code instead.
//
// Shared engine (same file as ApexDesk's Halo Residences demo). Used by /inside/.
// No dependencies.
//
//   createScrollFilm({
//     track,            tall element whose scroll distance drives the film
//     canvas,           canvas inside a position: sticky stage
//     frame: {w, h},    size of the source frames (frame space)
//     frames: { count, url: (i) => string },  count 0 = use `fallback`
//     safe: (p) => [x, y, w, h]   part of the frame that must stay visible (phones)
//     fallback: (ctx, p) => {}    draws in frame space when no frames are loaded
//     onRender: (p, fit) => {}    sync overlays; fit maps frame space to the screen
//   })

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Cover-fit the frame to the screen, but zoom out far enough that the `safe`
 * rectangle stays fully visible (so a tall phone does not crop the subject).
 */
export function fitFrame(W, H, frame, safe) {
    const cover = Math.max(W / frame.w, H / frame.h);
    const keep = Math.min(W / safe[2], H / safe[3]);
    const s = Math.min(cover, keep);
    let ox = W / 2 - (safe[0] + safe[2] / 2) * s;
    let oy = H / 2 - (safe[1] + safe[3] / 2) * s;
    // Where the frame is bigger than the screen, never show past its edges.
    if (frame.w * s >= W) ox = clamp(ox, W - frame.w * s, 0);
    else ox = (W - frame.w * s) / 2;
    if (frame.h * s >= H) oy = clamp(oy, H - frame.h * s, 0);
    else oy = (H - frame.h * s) / 2;
    return { s, ox, oy, toScreen: (x, y) => [ox + x * s, oy + y * s] };
}

export function createScrollFilm({ track, canvas, frame, frames = { count: 0 }, safe, fallback, onRender, background = '#0d1228', onLoadProgress }) {
    const ctx = canvas.getContext('2d');
    const images = new Array(frames.count);
    let W = 0;
    let H = 0;
    let dpr = 1;
    let target = 0;
    let shown = -1;
    let raf = 0;

    // Load every 8th frame first so scrubbing works early, then fill the gaps.
    if (frames.count) {
        const order = [];
        for (let step of [8, 4, 2, 1]) for (let i = 0; i < frames.count; i += step) if (!order.includes(i)) order.push(i);
        let done = 0;
        let next = 0;
        const loadOne = () => {
            if (next >= order.length) return;
            const i = order[next++];
            const img = new Image();
            img.decoding = 'async';
            img.onload = img.onerror = () => {
                if (img.naturalWidth) images[i] = img;
                done++;
                onLoadProgress?.(done / frames.count);
                if (Math.abs(i / (frames.count - 1) - shown) < 0.05) request(true);
                loadOne();
            };
            img.src = frames.url(i);
        };
        for (let k = 0; k < 6; k++) loadOne(); // six requests in flight
    }

    function nearestFrame(i) {
        for (let d = 0; d < frames.count; d++) {
            if (images[i - d]) return images[i - d];
            if (images[i + d]) return images[i + d];
        }
        return null;
    }

    function measure() {
        const r = track.getBoundingClientRect();
        const total = r.height - window.innerHeight;
        target = total > 0 ? clamp(-r.top / total) : 0;
    }

    function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = canvas.clientWidth;
        H = canvas.clientHeight;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        request(true);
    }

    function render() {
        const p = shown;
        const fit = fitFrame(W, H, frame, safe(p));
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(dpr * fit.s, 0, 0, dpr * fit.s, dpr * fit.ox, dpr * fit.oy);
        const img = frames.count ? nearestFrame(Math.round(p * (frames.count - 1))) : null;
        if (img) ctx.drawImage(img, 0, 0, frame.w, frame.h);
        else fallback(ctx, p);
        onRender?.(p, fit);
    }

    function tick() {
        raf = 0;
        const d = target - shown;
        // Ease toward the scroll position (smooth scrubbing); jump when reduced motion is on.
        shown = shown < 0 || reduceMotion() || Math.abs(d) < 0.0004 ? target : shown + d * 0.14;
        render();
        if (shown !== target) raf = requestAnimationFrame(tick);
    }

    function request(force) {
        measure();
        if (force && shown === target) shown = -1;
        if (!raf) raf = requestAnimationFrame(tick);
    }

    window.addEventListener('scroll', () => request(false), { passive: true });
    window.addEventListener('resize', resize);
    resize();

    return {
        get progress() {
            return shown;
        },
        refresh: () => request(true),
        /** Scroll position (px from page top) that shows progress p. */
        scrollYFor(p) {
            const top = track.getBoundingClientRect().top + window.scrollY;
            return top + p * (track.offsetHeight - window.innerHeight);
        },
    };
}
