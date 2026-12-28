// Module: Add to My Library when Crossref is slow, or says "wait" (addsure149; the master, 2026-12-26 14:03). Until then a title
// search was given up after 5 s, a refusal lost the paper, and the popup said "not found" for both. Now a paper's requests take
// their turn (lib/crossref-gate.ts), are tried again a bounded number of times, and the popup says what happens: slow, asked to
// wait, or why nothing was added, with Try Again for the papers that failed, and Cancel for those not started.
//
// ZOTERO'S OWN LOOKUP (Zotero.Translate.Search) asks doi.org, then Crossref, by itself: it runs while Weavero holds a turn, given
// back when the item is saved, so that its PDF keeps nobody waiting. A refusal ends the lookup (lib/crossref-watch.ts), which is
// then run again here. An arXiv ID's journal DOI is not known beforehand: there Zotero's own repeats go on, and the popup says so.

import { wvCrDatacite, wvCrSaid, wvCrTry, type WvCrFailed, type WvCrGroup, type WvCrSaid, type WvCrState } from "../lib/crossref-gate";
import { wvCrNotThere, wvCrNoteError, wvCrWatch } from "../lib/crossref-watch";
import { wvRecordOther, type WvRecord } from "../lib/record-fit";
import { wvCrClock, wvCrossref } from "../lib/net-gate";
import { WV_SCHEMA_WAIT_MS, wvSchemaReady } from "../lib/schema-ready";
import { wvCoHttpStatus } from "../lib/cited-online";
import { wvHoldTime } from "../lib/host-hold";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl } from "../lib/dom";
import { wvLivePlugin } from "../lib/live";
import type { WvAtIdentifier, WvAtTarget } from "../lib/add-target";
import type { WvAmHost, WvAmItem, WvAmJob } from "./add-missing";

/** Zotero's start-up update was waited for in vain. */
let late = false;

/** Zotero's lookup is run up to three times when it is refused, twice when nothing answers (30 s each). */
const LOOKUP_TRIES = 3, LOOKUP_SILENT = 2;
/** At most this many papers of a kind at once in a batch: those that ask Crossref (which take turns there, and are checked for a
 *  copy, saved and given their files side by side), and the others. */
const BATCH_AT_ONCE = 3;

/** What an Add tells of its place at Crossref (lib/crossref-gate.ts). */
export interface WvAmHow { off: () => boolean; on: (s: WvCrState | null) => void; group?: WvCrGroup }

export const WV_AM_CR_CSS = `
#wv-am-panel .wv-am-acts { display: flex; gap: 6px; }
#wv-am-panel .wv-am-acts > button { margin: 0; }
`;

type Host = WvAmHost & AddCrossrefMixin;
const live = (): Host | null => wvLivePlugin() as Host | null;
/** Is Crossref asked for this paper? A DOI's record, unless DataCite has it; an arXiv ID's journal DOI. A PMID or an ISBN is not. */
const asks = (i: WvAtIdentifier | null): boolean => !i || i.key === "arXiv" || (i.key === "DOI" && !wvCrDatacite(i.value));

class AddCrossrefMixin {
    /** How `job`'s requests are asked for: until it is cancelled (a batch's paper: or Weavero is turned off), each state shown on its line, with its batch. */
    _wvAmHow(this: Host, job: WvAmJob): WvAmHow {
        const top = job.owner || job;
        return {
            off: () => !!top.cancel || (!!job.owner && !!this._wvDestroyed),
            on: (s) => {
                const shown = (x: WvCrState | null | undefined) => (x && x.at !== "asked" ? x.at + (x.at === "wait" ? x.why : "") : "");
                const was = shown(job.cr);
                job.cr = s;
                if (shown(s) !== was && !this._wvDestroyed) this._wvAmRender(top);
            },
            group: job.owner ? (job.owner.crGroup ||= { bad: 0 }) : undefined,
        };
    }

    /** Zotero's lookup of `ident`, in its turn when it asks Crossref: the items saved, or why there is none. */
    async _wvAmAsk(this: Host, job: WvAmJob, ident: WvAtIdentifier, t: WvAtTarget): Promise<{ items: WvAmItem[]; failed?: WvCrFailed }> {
        const how = this._wvAmHow(job);
        job.other = "";
        // Every lookup waits for Zotero's start-up update (translators.js init), which may never end. Waited for once: the
        // next paper, and Try Again, are told at once while it lasts. Guard: test/add-schema-late.spec.js.
        const ready = await wvSchemaReady((Zotero as unknown as { Translators: { init(): Promise<void> } }).Translators.init(), late ? 1000 : WV_SCHEMA_WAIT_MS);
        late = !ready;
        // Cancelled during the wait: a paper Crossref is not asked for has no other place to stop (wvCrTry looks by itself).
        const off = how.off();
        if (late || off) return { items: [], failed: { ok: false, why: off ? "cancelled" : "failed", until: 0, e: null, early: late } };
        // Offered as the arXiv version, and arXiv gives the journal's record, as its authors named a DOI there: arXiv's own is asked for.
        let journals = false;
        const fits = (r: WvRecord) => {
            if (job.onArxiv && ident.key === "arXiv" && r.itemType !== "preprint") { journals = true; return false; }
            if (!job.printed || !wvRecordOther(job.printed, r)) return true;
            if (ident.key === "DOI") job.other = String(r.title);
            return false;
        };
        const check = job.printed || job.onArxiv ? fits : undefined;
        if (!asks(ident)) {
            job.busy = true;
            try { return { items: await this._wvAmLookup(ident, t, undefined, check) }; }
            finally { job.busy = false; }
        }
        const r = await wvCrTry(wvCrossref, wvCrClock, {
            tries: LOOKUP_TRIES, silent: LOOKUP_SILENT, off: how.off, group: how.group, keep: true,
            said: (e, now) => (e as { said?: WvCrSaid } | null)?.said || wvCrSaid(e, now),
            // Slow is not said over "asked to wait", which Zotero is waiting out.
            on: (s) => { if (!(s && s.at === "slow" && job.cr && job.cr.at === "wait")) how.on(s); },
            run: async (turn) => {
                const end = await wvCrossref.take("one", { ...turn, plain: true });
                const watch = wvCrWatch(ident.key === "DOI" ? ident.value : "", (n) => {
                    job.who = n.who;
                    if (n.status === 429 || n.status >= 500) {
                        // The next request waits as long, whoever sends it.
                        if (n.after) wvCrossref.hold(n.after);
                        how.on({ at: "wait", why: "refused", until: Date.now() + (n.after || 0) });
                    }
                    else if (!n.status && job.cr && job.cr.at === "wait") how.on({ at: "asked" });
                });
                job.busy = true;
                turn.sent();
                try {
                    let items: WvAmItem[] = [], thrown: unknown = null;
                    try { items = (await this._wvAmLookup(ident, t, end, check)) || []; }
                    catch (e) { thrown = e || new Error("the lookup failed"); }
                    if (items.length) return items;
                    const met = wvCrNoteError(watch.last(), Date.now());
                    if (met || (thrown && !wvCrNotThere(watch.last()))) throw met || thrown;
                    return items;
                }
                finally { watch.stop(); end(); job.busy = false; }
            },
        });
        if (r.ok === true) return journals && !r.value.length ? this._wvAmAsk(job, { key: "DOI", value: "10.48550/arXiv." + ident.value }, t) : { items: r.value };
        // Neither service's fault: Zotero's own error, as before.
        if (r.why === "failed" && !(r.e as { who?: string } | null)?.who) throw r.e;
        return { items: [], failed: r };
    }

    /** Forget that Crossref asked to wait (the suite). */
    _wvAmCrForget() { wvCrossref.clear(); }

    /** `job` ends without its paper, and says why: `f`. Try Again asks for it again, unless the user cancelled it. */
    _wvAmFail(this: Host, job: WvAmJob, f: WvCrFailed) {
        const who = job.who || "Crossref";
        job.cr = null;
        if (f.why === "cancelled") {
            job.state = "cancelled";
            job.error = wvStr("weavero-addmiss-cancelled", null, null);
        }
        else {
            job.state = job.ident ? "failed" : "nomatch";
            job.retry = true;
            job.error = f.early ? wvStr("weavero-addmiss-early", null, null)
                : f.rest ? wvStr("weavero-addmiss-cr-rest", { who }, null)
                : f.until ? wvStr("weavero-addmiss-cr-until", { who, time: wvHoldTime(f.until, Date.now(), String(Zotero.locale || "en-US")) }, null)
                : wvStr(f.why === "refused" || wvCoHttpStatus(f.e) ? "weavero-addmiss-cr-refused" : "weavero-addmiss-crossref-down", { who }, null);
        }
        if (!this._wvDestroyed) this._wvAmRender(job.owner || job);
    }

    /** What the line of a paper being looked up says of Crossref; "" when there is nothing to say. */
    _wvAmCrWords(job: WvAmJob): string {
        const s = job.cr, who = job.who || "Crossref";
        if (job.onArxiv?.asking) return wvStr("weavero-addmiss-ax-finding", null, null);
        if (s && s.at === "slow") return wvStr("weavero-addmiss-cr-slow", { who }, null);
        if (!s || s.at !== "wait") return "";
        // A wait of a minute and more is Zotero's own: until when.
        if (s.until - Date.now() > 60000) return wvStr("weavero-addmiss-cr-wait-until", { who, time: wvHoldTime(s.until, Date.now(), String(Zotero.locale || "en-US")) }, null);
        return wvStr(s.why === "refused" ? "weavero-addmiss-cr-wait" : "weavero-addmiss-cr-again", { who }, null);
    }

    /** The papers `todo` of batch `job`, looked up and saved: those that ask Crossref and those that do not side by side, then
     *  the ones it added selected, and the end of their PDFs. */
    async _wvAmWork(this: Host, job: WvAmJob, todo: WvAmJob[]): Promise<void> {
        const parts = job.parts || [];
        const line = (list: WvAmJob[]): Promise<void>[] => {
            let next = 0;
            const worker = async () => {
                // Turned off or replaced meanwhile, or cancelled: the paper under way ends, no other starts (refrev141d). Guard: test/add-pdf.spec.js.
                while (next < list.length && !this._wvDestroyed && !job.cancel) {
                    const part = list[next++];
                    // The batch's target and tags as they are now (the user may change them meanwhile).
                    part.target = job.target;
                    part.tags = job.tags.slice();
                    await this._wvAmRun(part, false);
                    const lp = live();
                    if (lp && !lp._wvDestroyed) lp._wvAmRender(job);
                }
            };
            return Array.from({ length: Math.min(BATCH_AT_ONCE, list.length) }, worker);
        };
        await Promise.all([...line(todo.filter((p) => asks(p.ident))), ...line(todo.filter((p) => !asks(p.ident)))]);
        if (job.cancel) for (const p of todo) if (p.state === "saving") this._wvAmFail(p, { ok: false, why: "cancelled", until: 0, e: null });
        // The headline: "Saved to" when one was added; "Already in" only when every paper was there
        // already; a failure among the rest is not "Already in" ("Saving to", plain, as the single
        // Add's failure) -- the report line counts each.
        job.state = parts.some((p) => p.state === "saved") ? "saved" : parts.every((p) => p.state === "duplicate") ? "duplicate" : "failed";
        // Those it added, never one it found: Delete at once took an older paper out of its collection (addcmp147, 2026-12-26).
        // Guard: test/add-missing.spec.js.
        const ids = parts.filter((p) => p.state === "saved" && p.item).map((p) => (p.item as WvAmItem).id);
        if (ids.length) await this._wvAmSelectMany(job, ids);
        if (!this._wvDestroyed) this._wvAmRender(job);
        // The PDFs, one at a time over the whole batch (_wvAmPdfStep's queue), after the papers.
        await Promise.all(parts.map((p) => p.pdfDone ?? Promise.resolve()));
    }

    /** Cancel: what has not started does not start; a paper Zotero is looking up or saving ends as it would. */
    _wvAmCancel(this: Host, job: WvAmJob) {
        job.cancel = true;
        // Those waiting for their turn, or for their next try, let go of it now.
        wvCrossref.poke();
        this._wvAmRender(job);
    }

    /** Try Again: the papers that failed, and those alone, in the same popup, with its place and tags. */
    async _wvAmAgain(this: Host, job: WvAmJob): Promise<void> {
        await this._wvAmRetry(job, (job.parts || [job]).filter((p) => p.retry));
    }

    /** `doi`, which Crossref gave for the reference of `job`, is drawn; true when it may be another paper (lib/ref-sure.ts): nothing is
     *  added and the user is asked. Add Anyway comes back with it. Guard: test/add-missing.spec.js. */
    _wvAmUnsure(this: Host, job: WvAmJob, doi: string, found: { said?: string; doubt?: boolean }): boolean {
        if (found.doubt) Object.assign(job, { maybe: found.said || doi, state: "asked" });
        if (!this._wvDestroyed) this._wvAmRender(found.doubt ? job.owner || job : job);
        return !!found.doubt;
    }

    /** Add Anyway: `part`, which the library may have without its DOI, or whose paper may be another, is added all the same (add-like.ts). */
    async _wvAmAnyway(this: Host, part: WvAmJob): Promise<void> {
        if (part.state !== "asked") return;
        // Said to be the paper: whether the library has it already is still to be seen.
        if (part.maybe) part.maybe = undefined;
        else part.anyway = true;
        await this._wvAmRetry(part.owner || part, [part]);
    }

    /** The papers `todo` of `job`, once more. */
    async _wvAmRetry(this: Host, job: WvAmJob, todo: WvAmJob[]): Promise<void> {
        if (!todo.length || job.state === "saving") return;
        job.cancel = false;
        job.crGroup = undefined;
        for (const p of todo) { p.retry = false; p.error = ""; p.cr = null; p.state = "saving"; }
        job.state = "saving";
        this._wvAmRender(job);
        if (job.parts) { await this._wvAmWork(job, todo); return; }
        await (job.ran = this._wvAmRun(job, true));
        await this._wvAmInsteadEnd(job);
        await job.pdfDone;
    }

    /** The buttons under the papers: Cancel while something can still be stopped, Try Again once all is over and some failed. */
    _wvAmActs(this: Host, doc: Document & { createXULElement(n: string): Element }, box: Element, job: WvAmJob) {
        const parts = job.parts || [job];
        const going = parts.some((p) => p.state === "saving");
        // One paper: its lookup is too short for a button, unless Crossref makes it wait.
        const stop = going && !job.cancel && parts.some((p) => p.state === "saving" && !p.busy && (!!job.parts || !p.ident || (!!p.cr && p.cr.at !== "asked")));
        const again = !going && parts.some((p) => p.retry);
        // Not the row of a paper that is asked about (add-like.ts, add-arxiv.ts).
        let row = Array.from(box.querySelectorAll(".wv-am-acts")).find((x) => !x.closest(".wv-am-item"));
        const put = (what: string, on: boolean, id: string, go: (lp: Host) => void) => {
            let b = row && row.querySelector('[data-wv-am="' + what + '"]');
            if (!on) {
                if (!b) return;
                const had = b.contains(doc.activeElement);
                b.remove();
                if (had) (box.querySelector(".wv-am-done") as (Element & { focus?(): void }) | null)?.focus?.();
                return;
            }
            if (b) return;
            if (!row) {
                const made: Element = wvHtmlEl(doc, "div", "wv-am-acts", undefined);
                (box.querySelector(".wv-am-tagsrow") as Element).before(made);
                row = made;
            }
            b = doc.createXULElement("button");
            b.setAttribute("data-wv-am", what);
            b.setAttribute("label", wvStr(id, null, null));
            b.addEventListener("command", () => { const lp = live(); if (lp) go(lp); });
            row.appendChild(b);
        };
        put("cancel", stop, "weavero-common-cancel", (lp) => lp._wvAmCancel(job));
        put("again", again, "weavero-addmiss-again", (lp) => { lp._wvAmAgain(job).catch((e: unknown) => Zotero.logError(e as Error)); });
        if (row && !row.firstElementChild) row.remove();
    }
}

const descriptors = Object.getOwnPropertyDescriptors(AddCrossrefMixin.prototype);
delete (descriptors as { constructor?: unknown }).constructor;
export const addCrossrefMethods = descriptors;
export type WvAddCrossref = AddCrossrefMixin;
