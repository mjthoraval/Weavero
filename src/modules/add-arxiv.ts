// Add to My Library, when Crossref answered that it has no such paper: is there an arXiv version? (arxivadd150; the master,
// 2026-12-26 17:43: "only after a sure no match from Crossref (never after a failure or a refusal), one OpenAlex title search ... the
// popup says arXiv version before the click on Add, never a published name".) lib/arxiv-version.ts reads the answer; here the
// request, through OpenAlex's one path (people.ts _wvOaGet: counted, stopped at its limit, off with its tick in Settings), and the
// popup's line. Nothing is saved before its button is pressed. Guard: test/add-arxiv.spec.js.

import { wvRefArxivIds } from "../lib/ref-match";
import { wvAxPick, wvAxTitle, wvAxUrl, type WvAxVersion } from "../lib/arxiv-version";
import { wvHtmlEl, wvTitlePlain } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvLivePlugin } from "../lib/live";
import { wvNetOffUrl } from "../lib/net-gate";
import type { WvAtIdentifier } from "../lib/add-target";
import { wvAmLikeLine } from "./add-like";
import type { WvAmHost, WvAmJob } from "./add-missing";

type Host = WvAmHost & { _wvOaGet?(url: string): Promise<unknown> };
const live = (): Host | null => wvLivePlugin() as Host | null;

/** What the lookup of `job`'s paper found on arXiv: `ax`; `asking` while OpenAlex is asked. */
export interface WvAmAx { asking?: boolean; ax?: WvAxVersion }

/** Crossref has no paper for the reference of `job`: true when the popup now offers its arXiv version, or the user cancelled. No
 *  answer from OpenAlex: false, and Crossref's own is said, as before. */
export async function wvAmAxOffer(P: Host, job: WvAmJob): Promise<boolean> {
    const text = String(job.ref || ""), title = wvAxTitle(text), url = title ? wvAxUrl(title) : "", how = P._wvAmHow(job), top = job.owner || job;
    if (!url || !P._wvOaGet || wvNetOffUrl(url) || how.off()) return false;
    let ax: WvAxVersion | null = null;
    job.onArxiv = { asking: true };
    if (!P._wvDestroyed) P._wvAmRender(top);
    try { ax = wvAxPick(await P._wvOaGet(url), text); }
    catch (e) { Zotero.debug("[Weavero] add: no answer from OpenAlex on an arXiv version (" + (e instanceof Error ? e.message : String(e as string)) + ")"); }
    job.onArxiv = undefined;
    if (how.off()) { P._wvAmFail(job, { ok: false, why: "cancelled", until: 0, e: null }); return true; }
    if (!ax) return false;
    job.state = "asked";
    job.onArxiv = { ax };
    if (!P._wvDestroyed) P._wvAmRender(top);
    return true;
}

/** Add arXiv Version: the paper `part` was offered, looked up by its arXiv ID, in the same popup. */
export async function wvAmAxAdd(P: Host, part: WvAmJob): Promise<void> {
    const ax = part.onArxiv?.ax;
    if (part.state !== "asked" || !ax || part.like || part.maybe) return;
    part.ident = { key: "arXiv", value: ax.id };
    await P._wvAmRetry(part.owner || part, [part]);
}

/** The printed DOI `ident` gave nothing: the arXiv number printed beside it is next, then the reference's words. */
export function wvAmNext(job: WvAmJob, ident: WvAtIdentifier): Partial<WvAmJob> {
    const ax = ident.key === "DOI" ? wvRefArxivIds(job.printed)[0] : "", selfDois = [...(job.selfDois || []), ident.value];
    return ax ? { ident: { key: "arXiv", value: ax }, selfDois, beside: true } : { ident: null, ref: job.printed, printed: "", selfDois };
}

/** The line of a paper the user is asked about: maybe in the library already, or maybe another paper (add-like.ts), or on arXiv only. */
export function wvAmAskedLine(doc: Document & { createXULElement(n: string): Element }, text: Element, job: WvAmJob) {
    const ask = !(job.owner?.parts || []).some((p) => p.state === "saving"), ax = job.onArxiv?.ax;
    if (job.like || job.maybe) {
        wvAmLikeLine(doc, text, job.like || { maybe: job.maybe || "", doi: live()?._wvAmJobDoi(job) || "" }, ask, job.win, () => { const lp = live(); if (lp) lp._wvAmAnyway(job).catch((e: unknown) => Zotero.logError(e as Error)); });
        return;
    }
    if (!ax) return;
    const by = [ax.author + (ax.more ? " et al." : ""), ax.year].filter(Boolean).join(", ");
    wvHtmlEl(doc, "div", "wv-am-note", wvStr("weavero-addmiss-ax", { title: wvTitlePlain(ax.title), by }, null), text).setAttribute("data-wv-am-arxiv", ax.id);
    if (!ask) return;
    const b = doc.createXULElement("button");
    b.setAttribute("data-wv-am", "arxiv");
    b.setAttribute("label", wvStr("weavero-addmiss-ax-add", null, null));
    b.addEventListener("command", () => { const lp = live(); if (lp) wvAmAxAdd(lp, job).catch((e: unknown) => Zotero.logError(e as Error)); });
    wvHtmlEl(doc, "div", "wv-am-acts", undefined, text).appendChild(b);
}
