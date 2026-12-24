// The one gate every request of Weavero passes (netset141; MJT 2026-12-23 06:35-06:37): a service turned off in Settings >
// Weavero > Literature > Data Sources is not asked, by any path; one that asks for a pause between two requests gets it,
// whoever asks; every request is counted for the day. A host lib/net-sources.ts does not know is refused, so a new service
// cannot be asked without its line there; test/unit/net-sources.unit.ts fails when a request is sent from another file.
// What a service answers, its refusals and the user's keys are the callers' (modules/people.ts).

import { WV_NET_IDS, WV_NET_SOURCES, wvNetName, wvNetOf, wvNetTally, wvNetToday } from "./net-sources";
import { wvS2Queue } from "./s2-key";
import { wvClearTimeout, wvSleep, wvTimeout } from "./timers";

declare const Zotero: {
    HTTP: { request(method: string, url: string, options?: object): Promise<XMLHttpRequest> };
    Prefs: { get(k: string): unknown; set(k: string, v: unknown): unknown };
};

/** The day's count: this computer's own, in no backup ("_", lib/backup.ts wvBkPrefExcluded). */
export const WV_NET_TODAY_PREF = "weavero._sourcesToday";
/** Where a service's tick is kept: on unless it is false (modules/prefs-table.ts). */
export const wvNetPref = (id: string): string => "weavero.sources." + id;

/** Is service `id` asked? One without a tick always is. */
export function wvNetOn(id: string): boolean {
    if (!(WV_NET_IDS as readonly string[]).includes(id)) return true;
    try { return Zotero.Prefs.get(wvNetPref(id)) !== false; } catch (e) { return true; }
}

/** The services turned off. */
export const wvNetOffIds = (): string[] => WV_NET_IDS.filter((id) => !wvNetOn(id));

/** The id of the service `url` asks that is turned off, else "". */
export function wvNetOffUrl(url: string): string { const id = wvNetOf(url); return id && !wvNetOn(id) ? id : ""; }

/** A request the gate stopped because the user turned its service off: which one, else "". */
export const wvNetOffOf = (e: unknown): string => String((e && typeof e === "object" && (e as { wvOff?: string }).wvOff) || "");
const refuse = (id: string) => { if (!wvNetOn(id)) throw Object.assign(new Error(wvNetName(id) + " is off in Settings"), { wvOff: id }); };

/** How many requests each service got today. */
export function wvNetCounts(): Record<string, number> {
    try { return wvNetToday(Zotero.Prefs.get(WV_NET_TODAY_PREF), new Date()); } catch (e) { return {}; }
}

const queues = new Map<string, (pause: () => number | null) => Promise<boolean>>();

/** Zotero.HTTP.request, through the gate. `other`: the two kinds of request that go to no service of the table: a feed's
 *  picture, on its publisher's own server (its switch is the feeds' own), and Weavero's update file on GitHub. `turn`: `off()`
 *  says that nobody wants the answer any more, and a request still waiting for its turn is then not sent; `on()` is told when the
 *  turn has come. */
export async function wvNetRequest(method: "GET" | "POST", url: string, options: object, other?: "picture" | "update", turn?: { off?: () => boolean; on?: () => void }): Promise<XMLHttpRequest> {
    const id = wvNetOf(url);
    if (!id && !other) throw new Error("not one of Weavero's services: " + url.split(/[?#]/)[0]);
    const off = () => !!(turn && turn.off && turn.off());
    if (id) {
        refuse(id);
        const gap = WV_NET_SOURCES[id].gap;
        if (gap) {
            let take = queues.get(id);
            if (!take) queues.set(id, take = wvS2Queue(() => Date.now(), wvSleep, gap));
            // Turned off, or not wanted any more, while it waits for its turn: no turn is taken.
            await take(() => (wvNetOn(id) && !off() ? 0 : null));
            refuse(id);
        }
        if (off()) throw new Error("given up");
        try { Zotero.Prefs.set(WV_NET_TODAY_PREF, wvNetTally(Zotero.Prefs.get(WV_NET_TODAY_PREF), id, new Date())); } catch (e) {}
    }
    if (turn && turn.on) turn.on();
    return Zotero.HTTP.request(method, url, options);
}

/** A GET given up `ms` after its turn has come: the wait behind the requests before it is not counted (refsonline141d: each of
 *  several lookups has its whole time). `off`: wvNetRequest's. */
export async function wvNetWithin(ms: number, url: string, options: object, off?: () => boolean): Promise<XMLHttpRequest> {
    let t: unknown = null;
    try {
        return await new Promise<XMLHttpRequest>((ok, no) => {
            const on = () => { t = wvTimeout(() => no(new Error("timeout")), ms); };
            wvNetRequest("GET", url, options, undefined, { off, on }).then(ok, no);
        });
    }
    finally { wvClearTimeout(t); }
}
