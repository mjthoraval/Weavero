// The Connections section (connections.ts) out of sight, and what comes by itself for it: a list read, the item changed, a count done.
// As a tab opens, one comes after the other. In sight each is drawn at once (gathered for a moment). Out of sight nobody saw them, three
// drawings at each new tab, 134 to 270 ms together: there it is all waited for, the Overview's count too, then drawn once, in idle
// moments: the lines, then the Overview (57 ms at once, 208 at worst). Drawn all the same, for a section that grew only as it came near would push the ones under it, which Zotero holds in no place
// (_itemDetails.scss `overflow-anchor`), and be drawn under the user's scroll.

import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { wvConnLocked } from "./connections-fill";

/** How long what comes is gathered; the longest that what is still missing is waited for (the web may never answer); and an idle moment. */
const NEWS_MS = 150, MOST_MS = 6000, IDLE_MS = 1000;
/** How long the PDF beside a section out of sight stays still before the page being read is looked at. */
const STILL_MS = 2000;

/** `news`: the timer that gathers; `far`: scrolled out of sight, `sight` what tells of it; `kept`: something came since the last drawing,
 *  out of sight, `since` when and `late` the timer of its longest wait; `idle`: the idle moment it is to be drawn in (0: none). */
export interface WvConnAway { due: boolean; news?: unknown; far?: boolean; sight?: IntersectionObserver; kept?: boolean; since?: number; late?: unknown; idle?: number; still?: unknown }
/** `there`: the section is, and the plugin. `ahead`: all that a drawing starts is started, and nothing drawn: true, more is to come; null,
 *  nothing to draw. `soon`: drawn with what else moved in this task; `now`: at once; true, a part
 *  of it is left for the next idle moment. */
export interface WvConnAwayDo { there(): boolean; ahead(): boolean | null; soon(): void; now(): boolean }

/** One that fails is as one that is all there: it is drawn, and says what failed there. */
const tried = <T>(go: () => T, failed: T): T => { try { return go(); } catch (e) { Zotero.logError(e as Error); return failed; } };
let moments = 0;

/** Something came for `body`. */
export function wvConnNews(body: HTMLElement, b: WvConnAway, to: WvConnAwayDo): void {
    if (b.due || b.news) return;
    const idle = (): void => {
        if (b.idle) return;
        const me = b.idle = ++moments;
        body.ownerDocument.defaultView!.requestIdleCallback(() => {
            if (b.idle !== me) return;
            b.idle = 0;
            if (b.kept && to.there() && tried(() => to.now(), false)) { b.kept = true; idle(); }
        }, { timeout: IDLE_MS });
    };
    b.news = wvTimeout(() => {
        b.news = null;
        if (!to.there()) return;
        // A lock holds it in sight.
        if (!b.far || wvConnLocked(body)) { to.soon(); return; }
        b.kept = true;
        const left = (b.since = b.since || Date.now()) + MOST_MS - Date.now(), more = tried(() => to.ahead(), false);
        wvClearTimeout(b.late);
        if (more === null) wvConnTaken(b);
        else if (more && left > 0) { b.idle = 0; b.late = wvTimeout(() => { if (b.kept && to.there()) idle(); }, left); }
        else idle();
    }, NEWS_MS);
}

/** Another page is read in the PDF beside `body`, out of sight: `go` once the PDF is still (a drawing at each page took 35 to 44 ms of it while it
 *  was scrolled); near before that, it is drawn. Not for a locked one: in sight, though
 *  `far` stays true for it (it is laid out outside the box that scrolls). */
export function wvConnTurned(b: WvConnAway, go: () => void): void {
    b.kept = true;
    wvClearTimeout(b.still);
    b.still = wvTimeout(() => { b.still = null; go(); }, STILL_MS);
}

/** It is drawn, or gone: nothing waits any more. */
export function wvConnTaken(b: WvConnAway): void {
    wvClearTimeout(b.news);
    wvClearTimeout(b.late);
    wvClearTimeout(b.still);
    b.news = b.late = b.still = null;
    b.kept = false;
    b.since = 0;
}

/** Tells `b` whether `body` is in sight, or 200 px from it; coming near with something kept, it is drawn (`soon`). */
export function wvConnSight(body: HTMLElement, b: WvConnAway, soon: () => void): IntersectionObserver {
    const eye = new (body.ownerDocument.defaultView as Window & typeof globalThis).IntersectionObserver((es) => {
        b.far = !es[es.length - 1].isIntersecting;
        if (!b.far && (b.news || b.kept)) { wvConnTaken(b); soon(); }
    }, { root: body.closest(".zotero-view-item"), rootMargin: "200px 0px" });
    eye.observe(body);
    return eye;
}
