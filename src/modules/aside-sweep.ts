// When the set-aside copies of Weavero's caches go (what goes, and why: lib/store-aside.ts): never at the start,
// first tried FIRST_MS after it, and only while nobody uses the computer; once a day after that.

import { wvAsideSweep, WvAsideReport } from "../lib/store-aside";
import { wvTimeout, wvClearTimeout, wvSleep } from "../lib/timers";

const FIRST_MS = 15 * 60000;
/** Not quiet, or no longer: tried again after this. */
const AGAIN_MS = 5 * 60000;
const EVERY_MS = 24 * 60 * 60000;
/** Nobody at the computer for this long. */
const AWAY_MS = 2 * 60000;
/** Between two removals. */
const PAUSE_MS = 500;

/** What it reads of the plugin (sdt-build.ts: the time since the user's last input, a Remove Built Data under way). */
export interface WvAsideHost { _wvDestroyed?: boolean; _wvSbCleaning?: unknown; _wvSbIdleMs(): number }

let timer: ReturnType<typeof wvTimeout> = null;

/** One pass now, if it is quiet. */
export async function wvAsideTick(host: WvAsideHost): Promise<WvAsideReport> {
    const quiet = () => !host._wvDestroyed && !host._wvSbCleaning && host._wvSbIdleMs() >= AWAY_MS;
    const rep = await wvAsideSweep({ now: Date.now(), quiet, pause: () => wvSleep(PAUSE_MS) });
    if (rep.removed || rep.failed) Zotero.debug("[Weavero] caches: " + rep.removed + " old unreadable copies removed, " + rep.failed + " refused");
    return rep;
}

function schedule(host: WvAsideHost, ms: number): void {
    wvClearTimeout(timer);
    timer = wvTimeout(() => {
        timer = null;
        const next = (ended: boolean) => { if (!host._wvDestroyed) schedule(host, ended ? EVERY_MS : AGAIN_MS); };
        wvAsideTick(host).then((rep) => next(rep.ended), (e) => { Zotero.logError(e as Error); next(true); });
    }, ms);
}

export function wvAsideInit(host: WvAsideHost): void { schedule(host, FIRST_MS); }

export function wvAsideDestroy(): void { wvClearTimeout(timer); timer = null; }
