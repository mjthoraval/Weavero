// Module: OpenAlex asked for the papers of the Suggested tab (suggested-view.ts), by a press only; and what is said when that has ended: how
// many suggestions came, from what, until when the answers are kept (MJT 2026-12-30 17:49: "Then completely disappeared, so that I have no
// information of what additional information was added here and for how long"). The words while it is asked: lib/oa-ask.ts.

import { wvCbAskOne } from "./cited-ask";
import { wvStr } from "../lib/l10n";
import { wvNetOn } from "../lib/net-gate";
import { WV_CK_DAYS } from "../lib/cited-keep";
import type { WvOaAsk } from "../lib/oa-ask";
import { wvSiAskWorks } from "../lib/similar";
import { wvSgAddedSteps, wvSgAskRelated, wvSgWantSteps } from "../lib/suggest";
import type { WvSgRow } from "../lib/suggest";
import { wvSgAnswerIn, wvSgDoiItem, wvSgLive, wvSgOuts, wvSgSimilar, wvSgSimilarKeep, wvSgSimilarNow } from "./suggested-count";
import type { WvSgCalc, WvSgHost } from "./suggested-count";

const say = (id: string, args: Record<string, unknown> | null = null): string => wvStr("weavero-suggested-" + id, args, null);
const DAY = 86400000;
const day = (at: number): string => new Date(at).toLocaleDateString(Zotero.locale, { day: "numeric", month: "short", year: "numeric" });

/** `at`: when it was pressed; `took`: until nothing was asked any more (ms); `todo`: the papers asked for; `had`: the suggestions before. */
export interface WvSgAsking extends WvOaAsk { at: number; took: number; todo: number[]; had: WvSgRow[] }
/** The line that stays once it has ended, and its tooltip. */
export interface WvSgSaid { text: string; tip: string }

export async function wvSgAskNear(P: WvSgHost, c: WvSgCalc, me: WvSgAsking, win: Window, tick: () => void): Promise<void> {
    const s = await wvSgSimilar(), dois = me.todo.map((i) => c.dois[i]).filter((d) => !s.papers.has(d)), get = (url: string): Promise<unknown> => P._wvCbOaGet(url);
    try {
        await wvSgAskRelated(get, dois, () => !me.stop, (got) => {
            for (const [d, ids] of got) s.papers.set(d, { at: Date.now(), ids });
            me.done++;
            tick();
        });
        const near: Map<string, string[]> = new Map();
        for (const d of c.dois) { const p = d && s.papers.get(d); if (p) near.set(d, p.ids); }
        const want = await P._wvSlSteps(wvSgWantSteps(near, { has: (id) => s.works.has(id) || s.gone.has(id) }), me, win);
        if (!want) return;
        me.all = me.done + Math.ceil(want.length / 100);
        for (let i = 0; i < want.length && !me.stop; i += 100) {
            const part = want.slice(i, i + 100), works = await wvSiAskWorks(get, part);
            for (const w of works) s.works.set(w.id, w);
            for (const id of part) if (!s.works.has(id)) s.gone.add(id);
            me.done++;
            tick();
        }
    }
    // What came stays, also when the rest did not.
    finally { wvSgSimilarKeep(s); }
}

/** One paper after the other, on Citing Papers' own path: its pace, its limits, its answers kept 30 days. */
export async function wvSgAskCiting(P: WvSgHost, c: WvSgCalc, me: WvSgAsking, tick: () => void): Promise<void> {
    for (const i of me.todo) {
        if (me.stop || P._wvDestroyed) return;
        const item = await P._wvRefsItemLoad(wvSgDoiItem(c, i));
        if (item) {
            await wvCbAskOne(P, item, () => me.stop);
            const now = P._wvCbOnlineState(item.id), a = await P._wvCbKeptOf(item);
            if (a) wvSgAnswerIn(c, i, a);
            // Stopped before its answer: not one of those answered.
            else if (me.stop) return;
            // Turned off in Settings meanwhile: said, not passed over paper by paper.
            else if ((now && now.failed) || !wvNetOn("openalex")) throw Object.assign(new Error("no answer"), { wvWhy: now && now.why, wvLimited: !!now && now.limited });
        }
        me.done++;
        tick();
    }
}

/** Until when the answer for paper `i` is kept (ms); 0: there is none. */
function until(c: WvSgCalc, way: WvOaAsk["way"], i: number): number {
    if (way === "citing") return c.cites.get(i)?.until || 0;
    const s = wvSgSimilarNow(), p = s && c.dois[i] ? s.papers.get(c.dois[i]) : undefined;
    return p ? p.at + WV_CK_DAYS * DAY : 0;
}

/** What came, once it is in the list. `fail`: why OpenAlex did not answer, "" when it did. Null: stopped meanwhile (the plugin is). */
export async function wvSgEnded(c: WvSgCalc, me: WvSgAsking, fail: string, win: Window): Promise<WvSgSaid | null> {
    const P = wvSgLive(), n = P && await P._wvSlSteps(wvSgAddedSteps(me.had, c.rows || [], wvSgOuts(c)), { stop: false }, win);
    if (!n) return null;
    const added = say("added", { count: n.all }), text = fail || (me.stop ? say("stopped", { done: me.done, count: me.all }) : added), tip = text === added ? [added] : [text, added];
    for (const way of ["near", "citing"] as const) if (way === me.way || n[way]) tip.push(say("added-way", { way, count: n[way], papers: way === "near" ? c.near : c.cites.size }));
    // Those that no paper cites are asked again sooner (lib/cited-keep.ts).
    const ends = me.todo.map((i) => until(c, me.way, i)).filter((x) => x > 0), long = ends.filter((x) => x >= me.at + (WV_CK_DAYS - 1) * DAY), soon = ends.filter((x) => !long.includes(x));
    if (long.length) tip.push(say("kept", { date: day(me.at), until: day(Math.min(...long)) }));
    if (soon.length) tip.push(say("kept-none", { count: soon.length, date: day(me.at), until: day(Math.min(...soon)) }));
    const s = Math.max(1, Math.round(me.took / 1000));
    tip.push(s < 90 ? say("took", { unit: "seconds", count: s }) : say("took", { unit: "minutes", count: Math.round(s / 60) }));
    return { text, tip: tip.join("\n") };
}

/** Why there is nothing to ask OpenAlex for: it is off or no paper has a DOI, or all have been asked for, and from when they can be again:
 *  an answer too old is let go when the files are read, at a start. */
export function wvSgAskedAll(c: WvSgCalc): string {
    const has = c.dois.map((d, i) => (d ? i : -1)).filter((i) => i >= 0);
    if (!has.length || !wvNetOn("openalex")) return say("reason-ask", { can: "never" });
    const first = has.reduce((m, i) => Math.min(m, until(c, "near", i) || Infinity, until(c, "citing", i) || Infinity), Infinity);
    return first === Infinity ? say("ask-all") : say("ask-all") + "\n" + say("ask-from", { date: day(first) });
}
