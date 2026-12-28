// A tab or a group moved to another window in the background: the window that was in front stays there.
//
// Zotero's move (tabs.js moveToWindow) ends by asking for the other window's focus. Under a window manager that window
// comes to the front LATER (a quarter of a second, 2026-12-27, openbox): asked for its own focus at once, the window
// still in front did nothing, and the other one then stayed in front. So the front is given back when the other window
// has come. Guard: test/native-windows.spec.js, run with a window (headless, it comes at once); test/unit/front-back.unit.ts.

import { wvClearTimeout, wvTimeout } from "./timers";

/** How long the other window is waited for, in ms: it may never come (a window manager may refuse), and the user may click
 *  it themselves meanwhile: short, three times what was measured. */
export const WV_FRONT_BACK_MS = 800;

type Win = Pick<Window, "closed" | "focus" | "addEventListener" | "removeEventListener">;
let last: { front: Win; stop: () => void } | null = null;

const active = (): unknown => Services.focus.activeWindow;

/** The window in front before a background move, `or` with none. During the moves of several tabs the other window may be in
 *  front for a moment: it is still the one that was there before them. */
export function wvFrontNow<T extends Win>(or: T): T {
    return (last && !last.front.closed ? last.front : active() || or) as T;
}

/** `other` was asked to come to the front by a move that was to stay in the background: `front` is there again. Once: the
 *  user's own click on `other` after that is theirs. */
export function wvFrontBack(front: Win, other: Win): void {
    if (last) last.stop();
    if (front.closed || front === other) return;
    const give = () => { other.removeEventListener("activate", give); if (!front.closed) front.focus(); };
    const now = active();
    if (now !== front) front.focus();
    if (now !== other) other.addEventListener("activate", give);
    const mine = { front, stop: () => { wvClearTimeout(t); other.removeEventListener("activate", give); if (last === mine) last = null; } };
    const t: unknown = wvTimeout(mine.stop, WV_FRONT_BACK_MS);
    last = mine;
}
