// What is said while OpenAlex is asked for a set of papers, by a press: in the Suggested tab (modules/suggested-view.ts) and in the lists of
// a collection or of several items (modules/set-lists.ts), in the same words. MJT 2026-12-30 17:49: "There are 3 dots, but no tooltip or
// popup to say what is happening" -- the line went on saying "Asking OpenAlex: 17 of 17" while the answers were put into the list.
import { wvStr } from "./l10n";

/** `papers`: those asked for; `done` of `all`: requests answered ("near": 100 papers in one) or papers ("citing": one after the other).
 *  `adding`: nothing is asked any more, what came is being put into the list. */
export interface WvOaAsk { way: "near" | "citing"; papers: number; done: number; all: number; stop: boolean; adding: boolean }

/** What happens now. Only the first can be stopped. */
export function wvOaAskStep(a: WvOaAsk): "asking" | "stopping" | "adding" { return a.adding ? "adding" : a.stop ? "stopping" : "asking"; }
export function wvOaAskLine(a: WvOaAsk): string { return wvStr("weavero-oaask-line", { step: wvOaAskStep(a), done: a.done, count: a.all }, null); }
export function wvOaAskTip(a: WvOaAsk): string {
    const step = wvOaAskStep(a);
    if (step !== "asking") return wvStr("weavero-oaask-then", { step }, null);
    return [wvStr("weavero-oaask-what", { way: a.way, papers: a.papers, count: a.all }, null), wvStr("weavero-oaask-sent", null, null), wvStr("weavero-oaask-stop", null, null)].join("\n");
}
