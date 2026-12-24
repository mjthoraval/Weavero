// A Weavero window's remembered size and place (the Publications window, people-popwin.ts; popwin140): what is valid
// of a stored value, and where the window opens given the screens of today. Pure: test/unit/pop-geom.unit.ts.

export interface WvGeom { x: number; y: number; w: number; h: number }
export interface WvScreenRect { left: number; top: number; width: number; height: number }

/** A remembered size and place (JSON {x, y, w, h}, outer desktop px), what is valid of it: a window of at least
 *  `minW` x `minH`; null for anything else. */
export function wvGeomParse(raw: unknown, minW = 400, minH = 300): WvGeom | null {
    try {
        const o = typeof raw === "string" && raw ? JSON.parse(raw) : null;
        if (!o || typeof o !== "object") return null;
        const n = (k: string) => Number((o as Record<string, unknown>)[k]);
        const g = { x: Math.round(n("x")), y: Math.round(n("y")), w: Math.round(n("w")), h: Math.round(n("h")) };
        if (![g.x, g.y, g.w, g.h].every((v) => Number.isFinite(v))) return null;
        if (g.w < minW || g.h < minH || g.x < -30000 || g.y < -30000) return null;
        return g;
    }
    catch (e) { return null; }
}

/** Where the window opens: the remembered place when a screen holds its middle (`screens`: the available rects of the
 *  screens now), kept on that screen and never larger than it; else `fallback`. */
export function wvGeomPlace(saved: WvGeom | null, screens: WvScreenRect[], fallback: WvGeom): WvGeom {
    if (saved) {
        const cx = saved.x + saved.w / 2, cy = saved.y + saved.h / 2;
        const s = screens.find((r) => cx >= r.left && cx < r.left + r.width && cy >= r.top && cy < r.top + r.height);
        if (s) {
            const w = Math.min(saved.w, s.width), h = Math.min(saved.h, s.height);
            const x = Math.max(s.left, Math.min(saved.x, s.left + s.width - w));
            const y = Math.max(s.top, Math.min(saved.y, s.top + s.height - h));
            return { x, y, w, h };
        }
    }
    return fallback;
}
