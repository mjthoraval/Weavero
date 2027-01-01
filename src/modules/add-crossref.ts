// Module: Add to My Library when Crossref is slow, or says "wait" (addsure149; the master, 2026-12-26 14:03). Until then a title
// search was given up after 5 s, a refusal lost the paper, and the popup said "not found" for both. Now a paper's requests take
// their turn (lib/crossref-gate.ts), are tried again a bounded number of times, and the popup says what happens: slow, asked to
// wait, or why nothing was added, with Try Again for the papers that failed, and Cancel for those not started.
//
// ZOTERO'S OWN LOOKUP (Zotero.Translate.Search) asks doi.org, then Crossref, by itself: it runs while Weavero holds a turn, given
// back when the item is saved, so that its PDF keeps nobody waiting. Its request is sent once (lib/crossref-lookup.ts), and the lookup
// run again here after a refusal. DataCite's DOIs the same, in turns of their own. An arXiv ID: Zotero asks arXiv, and then, by a lookup inside that
// lookup, for the journal's DOI, each with its own repeats, on Zotero 10 for an hour and as long as it is told to wait (xpcom/http.js): each of the
// two has AX_STEP_MS, and Crossref's turn is taken for the second alone (addpaper374, 2026-12-31). What comes later is not saved.

import { wvCrDatacite, wvCrHoldMs, wvCrSaid, wvCrTry, type WvCrFailed, type WvCrGroup, type WvCrSaid, type WvCrState } from "../lib/crossref-gate";
import { wvAxLead, wvCrLead, wvCrNotThere, type WvCrMet } from "../lib/crossref-lookup";
import { wvRecordOther, type WvRecord } from "../lib/record-fit";
import { wvCrClock, wvCrossref, wvLookups } from "../lib/net-gate";
import { WV_SCHEMA_WAIT_MS, wvSchemaReady } from "../lib/schema-ready";
import { wvCoHttpStatus } from "../lib/cited-online";
import { wvHoldTime } from "../lib/host-hold";
import { wvOfflineWords } from "../lib/zotero-offline";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl } from "../lib/dom";
import { wvAmFilesOf } from "./add-record";
import { wvPwDoi } from "../lib/people-works";
import { wvLivePlugin } from "../lib/live";
import type { WvAtIdentifier, WvAtTarget } from "../lib/add-target";
import type { WvAmHost, WvAmItem, WvAmJob } from "./add-missing";

/** Zotero's start-up update was waited for in vain. */
let late = false;

/** Zotero's lookup is run up to three times when it is refused, twice when nothing answers (30 s each). */
const LOOKUP_TRIES = 3, LOOKUP_SILENT = 2;
/** arXiv's answer is waited for this long, then the journal's as long: a little more than one request of Zotero's may take (30 s). */
const AX_STEP_MS = 40000;
/** At most this many papers of a kind at once in a batch: those that ask arXiv, or Crossref (which take turns there, and are checked for a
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
type Who = keyof typeof wvLookups;
/** Who is asked first for `i`. */
const whoOf = (i: WvAtIdentifier): Who => (i.key === "arXiv" ? "arxiv" : i.key === "DOI" && wvCrDatacite(i.value) ? "datacite" : "crossref");
/** Is Crossref asked for this paper? A DOI's record, unless DataCite has it; an arXiv ID's journal DOI. A PMID or an ISBN is not. */
const asks = (i: WvAtIdentifier | null): boolean => !i || i.key === "arXiv" || (i.key === "DOI" && !wvCrDatacite(i.value));

/** The papers of `job`'s batch that ask `of`: one count for each service, its silence is not the other's. */
const groupOf = (job: WvAmJob, of: Who): WvCrGroup | undefined => (job.owner ? ((job.owner.crGroups ||= {})[of] ||= { bad: 0 }) : undefined);

class AddCrossrefMixin {
    /** AX_STEP_MS, shorter in the suite. */
    declare _wvAmAxStep?: number;

    /** How `job`'s requests are asked for: until it is cancelled (a batch's paper: or Weavero is turned off), each state shown on its line, with its batch. */
    _wvAmHow(this: Host, job: WvAmJob, of: Who = "crossref"): WvAmHow {
        const top = job.owner || job;
        job.who = of === "arxiv" ? "arXiv" : of === "datacite" ? "doi.org" : "";
        return {
            off: () => !!top.cancel || (!!job.owner && !!this._wvDestroyed),
            on: (s) => {
                const shown = (x: WvCrState | null | undefined) => (x && x.at !== "asked" ? x.at + (x.at === "wait" ? x.why : "") : "");
                const was = shown(job.cr);
                job.cr = s;
                if (shown(s) !== was && !this._wvDestroyed) this._wvAmRender(top);
            },
            group: groupOf(job, of),
        };
    }

    /** Zotero's lookup of `ident`, in its turn when it asks Crossref: the items saved, or why there is none. `there`: the
     *  paper is in the library by now, nothing saved. */
    async _wvAmAsk(this: Host, job: WvAmJob, ident: WvAtIdentifier, t: WvAtTarget): Promise<{ items: WvAmItem[]; failed?: WvCrFailed; there?: WvAmItem | null }> {
        const of = whoOf(ident), gate = wvLookups[of], how = this._wvAmHow(job, of);
        job.other = "";
        // Every lookup waits for Zotero's start-up update (translators.js init), which may never end. Waited for once: the
        // next paper, and Try Again, are told at once while it lasts. Guard: test/add-schema-late.spec.js.
        const ready = await wvSchemaReady((Zotero as unknown as { Translators: { init(): Promise<void> } }).Translators.init(), late ? 1000 : WV_SCHEMA_WAIT_MS);
        late = !ready;
        // Cancelled during the wait: a paper Crossref is not asked for has no other place to stop (wvCrTry looks by itself).
        const off = how.off();
        if (late || off) return { items: [], failed: { ok: false, why: off ? "cancelled" : "failed", until: 0, e: null, early: late } };
        // Asked for as the preprint, or offered as the arXiv version, and arXiv gives the journal's record, or its own with the journal's
        // DOI when the journal's could not be had, as its authors named a DOI there: arXiv's own is asked for. Taken as it came, it was
        // the published version again. Guards: test/published-versions.spec.js, test/add-arxiv.spec.js.
        let journals = false, there: WvAmItem | null = null, broke: unknown = null;
        const fits = async (r: WvRecord) => {
            // The number printed beside a DOI that gave nothing: the reference's words are next, so nothing is said of it.
            if (job.printed && wvRecordOther(job.printed, r)) { if (!job.beside) job.other = String(r.title); return false; }
            if ((job.onArxiv || job.preprint) && ident.key === "arXiv" && (r.itemType !== "preprint" || !/^(?:10\.48550\/arxiv\..*)?$/i.test(wvPwDoi(String(r.DOI || ""))))) { journals = true; return false; }
            // The library again, just before the save: the lookup took its time (a sync, the browser's Save, another Add), and
            // the record says a DOI that a PMID or an ISBN did not. Guard: test/add-crossref.spec.js.
            // A search that fails says nothing of the library: not saved, and said (_wvAmSave), never "not found" nor Crossref's fault.
            try { there = await this._wvAmFindJob(t.libraryID, job) || await this._wvAmFindDoi(t.libraryID, wvPwDoi(String(r.DOI || ""))); }
            catch (e) { broke = e || new Error("the library search failed"); throw broke; }
            return !there;
        };
        // An ISBN or a PMID.
        if (!asks(ident) && ident.key !== "DOI") {
            job.busy = true;
            try { return { items: await this._wvAmLookup(ident, t, undefined, fits), there }; }
            finally { job.busy = false; }
        }
        /** What the line says instead, while an arXiv paper waits for Crossref's turn. */
        let here: WvCrState | null = null, asking = of;
        const r = await wvCrTry(gate, wvCrClock, {
            tries: LOOKUP_TRIES, silent: of === "arxiv" ? 1 : LOOKUP_SILENT, off: how.off, get group() { return groupOf(job, asking); }, keep: true,
            said: (e, now) => (e as { said?: WvCrSaid } | null)?.said || wvCrSaid(e, now),
            on: (s) => how.on(here || s),
            run: async (turn) => {
                asking = of;
                const ends = [await gate.take("one", { ...turn, plain: of !== "datacite" })], end = () => { for (const e of ends) e(); };
                let met: () => WvCrMet | null = () => null, gone = false, held: unknown = null, stop = () => {}, quit = (_e: Error) => {};
                const over = new Promise<never>((_ok, no) => { quit = no; });
                over.catch(() => {});   // ignored: told by the race below, or nobody waits for it any more
                // Not a wait for something that comes: the end of one that may never, as Zotero's repeats cannot be stopped.
                const step = () => { stop = wvCrClock.after(this._wvAmAxStep || AX_STEP_MS, () => { gone = true; quit(new Error("timeout")); }); };
                const lead = (tr: object) => {
                    if (ident.key === "DOI") { met = wvCrLead(tr, ident.value, (who) => { job.who = who; }); return; }
                    job.quit = () => { gone = true; quit(new Error("given up")); };
                    step();
                    met = wvAxLead(tr, async (doi) => {
                        stop();
                        if (gone) throw new Error("given up");
                        const answers = groupOf(job, of);
                        if (answers) answers.bad = 0;
                        if (!doi) return;
                        // arXiv's turn is over, the journal's DOI is Crossref's, and so is its silence.
                        end();
                        asking = "crossref";
                        job.who = "";
                        // Each second: Crossref may ask to wait, or have waited enough, while this paper stands in the queue.
                        let mineNow = () => {}, tick = () => {};
                        const tell = () => {
                            const until = wvCrossref.held();
                            how.on(here = until ? { at: "wait", why: "refused", until } : { at: "turn" });
                            tick = wvCrClock.after(1000, tell);
                        };
                        tell();
                        try { mineNow = await wvCrossref.take("one", { ...turn, plain: true }); }
                        catch (e) { held = e; throw e; }
                        finally { tick(); here = null; }
                        // Cancelled just as its turn came.
                        if (gone) { mineNow(); throw new Error("given up"); }
                        ends.push(mineNow);
                        turn.sent();
                        step();
                    });
                };
                const mine = async (rec: WvRecord) => {
                    stop();
                    if (gone || !(await fits(rec)) || gone) return false;
                    if (rec.itemType === "preprint") asking = of;   // arXiv's own record: Crossref gave nothing, and its count stays
                    job.quit = undefined;   // it is being saved: Cancel lets it end
                    return true;
                };
                job.busy = true;
                turn.sent();
                try {
                    let items: WvAmItem[] = [], thrown: unknown = null;
                    try { items = (await Promise.race([this._wvAmLookup(ident, t, end, mine, lead), over])) || []; }
                    catch (e) { thrown = e || new Error("the lookup failed"); }
                    if (items.length || there || broke) return items;
                    const why = met();
                    if (wvCrNotThere(why) || (!why && !held && !thrown)) return items;
                    throw why || held || thrown;
                }
                finally {
                    // Before the turn is given back, and though cancelled: whoever is next waits as long as the refusal asks.
                    stop();
                    here = null;
                    job.quit = undefined;
                    gate.hold(wvCrHoldMs(met()?.said));
                    end();
                    job.busy = false;
                }
            },
        });
        if (broke) throw broke;
        if (r.ok === true) return journals && !r.value.length ? this._wvAmAsk(job, { key: "DOI", value: "10.48550/arXiv." + ident.value }, t) : { items: r.value, there };
        // Neither service's fault: Zotero's own error, as before.
        if (r.why === "failed" && !(r.e as { who?: string } | null)?.who) throw r.e;
        return { items: [], failed: r };
    }

    /** `job`'s paper is in its library already, as `it`: said, nothing added. */
    async _wvAmThere(this: Host, job: WvAmJob, it: WvAmItem, select: boolean) {
        Object.assign(job, { state: "duplicate", item: it });
        if (!this._wvDestroyed) this._wvAmRender(job);
        if (select) await this._wvAmSelect(job, it, true);
    }

    /** Forget that Crossref asked to wait (the suite). */
    _wvAmCrForget() { for (const g of Object.values(wvLookups)) g.clear(); }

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
                : wvOfflineWords() ? wvOfflineWords()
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
        return wvStr(s.why === "refused" ? "weavero-addmiss-cr-wait" : "weavero-addmiss-cr-again", { who }, null);
    }

    /** The papers `todo` of batch `job`, looked up and saved: those that ask arXiv, those that ask Crossref and the others side by side, then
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
                    // Its file is still coming: the next paper of this line waits for it, as many downloads at once as papers, but not for one
                    // that does not come. Cancel ends the wait.
                    const files = part.state === "saved" && part.item && !job.cancel && next < list.length ? wvAmFilesOf(part.item) : null;
                    if (files === null) continue;
                    let stop = () => {};
                    await Promise.race([files, new Promise<void>((ok) => { stop = wvCrClock.after(this._wvAmAxStep || AX_STEP_MS, ok); part.quit = ok; })]);
                    stop();
                    part.quit = undefined;
                }
            };
            return Array.from({ length: Math.min(BATCH_AT_ONCE, list.length) }, worker);
        };
        const kind = (p: WvAmJob) => (p.ident && p.ident.key === "arXiv" ? "arxiv" : asks(p.ident) ? "crossref" : "");
        await Promise.all(["arxiv", "crossref", ""].flatMap((k) => line(todo.filter((p) => kind(p) === k))));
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

    /** Cancel: what has not started does not start; a paper Zotero is looking up or saving ends as it would, but for one that waits for arXiv's
     *  answer: over at once, and not saved when the answer comes. */
    _wvAmCancel(this: Host, job: WvAmJob) {
        job.cancel = true;
        // Those waiting for their turn, or for their next try, let go of it now.
        for (const g of Object.values(wvLookups)) g.poke();
        for (const p of job.parts || [job]) p.quit?.();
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
        // Answered: the next question, of the paper Crossref gives when the printed DOI gives nothing, is not about this item.
        else { part.anyway = true; part.like = undefined; }
        await this._wvAmRetry(part.owner || part, [part]);
    }

    /** The papers `todo` of `job`, once more. */
    async _wvAmRetry(this: Host, job: WvAmJob, todo: WvAmJob[]): Promise<void> {
        if (!todo.length || job.state === "saving") return;
        job.cancel = false;
        job.crGroups = undefined;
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
        const stop = going && !job.cancel && parts.some((p) => p.state === "saving" && (!p.busy || !!p.quit) && (!!job.parts || !p.ident || (!!p.cr && p.cr.at !== "asked")));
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
