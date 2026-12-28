// Researchers: the grants their papers name, read from the cache and from the texts of the library's PDFs, and the user's word on
// one of them (srcmore140, nsfc140). The page shows every grant in a tab of its bottom pane (people-gtable.ts; until grantstab141, a
// card under Facts). In the edit mode, which has no bottom pane, the grants of the record keep a card in the left column: the fact's
// own rows (Keep, Reject, Edit, Add: people.ts _wvPeopleRenderFact).
//
// Mixed onto WeaveroPlugin.prototype after people.ts (index.ts).

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl } from "../lib/dom";
import { WvPpPaperGrant, wvPpGrantSay } from "../lib/people-grants";
import { WvPpRecord, wvPpIds, wvPpNameForms, wvPpNameMatch, wvPpSplitName, wvPpToday } from "../lib/people-record";
import { wvPpCacheOf } from "../lib/people-asked";
import { WvPpAwards, wvPpAwardsCut } from "../lib/people-part";
import type { WvPpCut } from "../lib/people-rest";
import { WvAkName, WvAkSay, wvAkAll, wvAkPaper } from "../lib/people-ack";
import { wvGhSaid } from "../lib/people-holder";
import { wvSleep } from "../lib/timers";

interface ItemLike { id: number; isRegularItem(): boolean; isPDFAttachment(): boolean; getAttachments(): number[]; getCreators(): { firstName?: string; lastName?: string }[] }
declare const Zotero: { debug(s: string): void; Items: { getAsync(ids: number[]): Promise<ItemLike[]>; loadDataTypes(items: ItemLike[], types: string[]): Promise<void> }; Attachments: { getStorageDirectory(it: ItemLike): { path: string } } };
declare const IOUtils: { exists(p: string): Promise<boolean>; readUTF8(p: string, o?: { maxBytes?: number }): Promise<string> };
declare const PathUtils: { join(...p: string[]): string };

/** Of a researcher's cache: the grants their papers name, and the profiles those papers were asked by; how many of the ones
 *  OpenAlex says they hold were read (lib/people-part.ts). */
interface Kept { grants?: unknown; worksBy?: unknown; awards?: WvPpAwards }
interface PeopleLike {
    _wvPeopleCacheRead(id: string): Promise<Kept | null>;
    _wvPeopleRenderFact(win: Window, grid: HTMLElement, rec: WvPpRecord, v: unknown, fact: string, opts?: { inline?: boolean }): void;
    _wvPeopleLoad(): Promise<unknown>;
    _wvPeopleGetRec(id: string): WvPpRecord | null;
    _wvPeopleSave(recs: WvPpRecord[]): Promise<unknown>;
    _wvPeopleItemsByName(last: string, first: string, rec?: WvPpRecord): Promise<number[]>;
}
const live = () => wvLivePlugin() as unknown as PeopleLike | null;

/** The papers of one person read for their acknowledgements, at most: the last added. */
const PAPERS = 200;
/** The grants their papers name, by researcher: read from the cache once, then drawn with the page (nothing moves). */
const papersOf = new Map<string, Kept>();
const keptOf = (c: Kept | null): Kept => ({ grants: (c && c.grants) || [], worksBy: c ? c.worksBy : undefined, awards: c ? c.awards : undefined });
/** A look-up brought new ones (people.ts _wvPeopleRefresh). */
export function wvPpPaperGrantsSet(id: string, cache: Kept): void { papersOf.set(id, keptOf(cache)); }
/** Those of researcher `id` read from the cache: true when they were not yet. */
export async function wvPpGrantsRead(id: string): Promise<boolean> {
    const lp = live();
    if (!lp || papersOf.has(id)) return false;
    const c = await lp._wvPeopleCacheRead(id);
    if (!papersOf.has(id)) papersOf.set(id, keptOf(c));
    return true;
}
/** The ones to show now: none before they are read, nor once the profiles they came by are rejected (people-asked.ts). `rec`: the
 *  whole record. */
export function wvPpGrantsOf(rec: WvPpRecord): WvPpPaperGrant[] {
    const kept = papersOf.get(rec.id), list = kept ? wvPpCacheOf(rec, kept).grants : null;
    return Array.isArray(list) ? (list as WvPpPaperGrant[]) : [];
}
/** The grants OpenAlex says they hold were read in part. */
export function wvPpGrantsCut(rec: WvPpRecord): WvPpCut | null {
    const kept = papersOf.get(rec.id);
    return wvPpAwardsCut(kept && kept.awards, { openalex: wvPpIds(rec, "openalex"), orcid: wvPpIds(rec, "orcid") });
}

class _PeopleGrantsMixin {
    /** The Grants card of the edit mode, in `col`. */
    _wvPeopleRenderGrants(win: Window, col: HTMLElement, rec: WvPpRecord, v: { pageEdit?: boolean }) {
        const sec = wvHtmlEl(win.document, "div", "wv-pp-sec", undefined, col);
        sec.setAttribute("data-wv-pp-sec", "grants");
        wvHtmlEl(win.document, "div", "wv-pp-sectitle", wvStr("weavero-people-sec-grants", null, null), sec);
        (this as unknown as PeopleLike)._wvPeopleRenderFact(win, wvHtmlEl(win.document, "div", "wv-pp-facts", undefined, sec), rec, v, "grant", { inline: true });
    }

    /** The grants `named` with what the person's papers in the library say of them: in the text Zotero keeps of each PDF
     *  (`.zotero-ft-cache`), nothing sent, nothing indexed for it. A read that fails says nothing. */
    async _wvPeopleGrantsSaid(rec: WvPpRecord, named: readonly WvPpPaperGrant[]): Promise<WvPpPaperGrant[]> {
        const nos = named.map((g) => g.no).filter(Boolean);
        if (!nos.length) return named.slice();
        const says = new Map<string, WvAkSay[]>();
        try {
            const forms = [{ last: rec.last, first: rec.first }, ...wvPpNameForms(rec).map(wvPpSplitName)];
            const ids = await (this as unknown as PeopleLike)._wvPeopleItemsByName(rec.last, rec.first, rec);
            let t0 = Date.now();
            const papers = await Zotero.Items.getAsync(ids.slice().sort((a, b) => b - a).slice(0, PAPERS));
            // A group library not opened yet has its items without these: reading them would throw.
            await Zotero.Items.loadDataTypes(papers, ["creators", "childItems"]);
            for (const it of papers) {
                if (!it.isRegularItem()) continue;
                const me: WvAkName[] = forms.slice(), others: WvAkName[] = [];
                for (const c of it.getCreators()) {
                    const n = { last: c.lastName || "", first: c.firstName || "" };
                    (forms.some((f) => wvPpNameMatch(f.last, f.first, n.last, n.first)) ? me : others).push(n);
                }
                for (const att of await Zotero.Items.getAsync(it.getAttachments())) {
                    if (!att.isPDFAttachment()) continue;
                    // One text that cannot be read (not UTF-8, deleted meanwhile) says nothing; the other papers still do.
                    try {
                        const p = PathUtils.join(Zotero.Attachments.getStorageDirectory(att).path, ".zotero-ft-cache");
                        if (!(await IOUtils.exists(p))) continue;
                        for (const [no, s] of wvAkPaper(await IOUtils.readUTF8(p), nos, me, others)) says.set(no, [...(says.get(no) || []), s]);
                    }
                    catch (e) { Zotero.debug("[Weavero] people grants text err: " + (e instanceof Error ? e.message : "")); }
                    if (Date.now() - t0 > 20) { await wvSleep(0); t0 = Date.now(); }
                }
            }
        }
        catch (e) { Zotero.debug("[Weavero] people grants said err: " + (e instanceof Error ? e.message : "")); }
        const all = new Map<string, "me" | "other">();
        for (const [no, ss] of says) { const s = wvAkAll(ss); if (s) all.set(no, s); }
        return wvGhSaid(named, all);
    }

    /** Keep or Reject on a grant their papers name: a line of the record from now on. */
    async _wvPeopleGrantSay(id: string, g: WvPpPaperGrant, act: "keep" | "reject"): Promise<void> {
        const P = this as unknown as PeopleLike;
        await P._wvPeopleLoad();
        const rec = P._wvPeopleGetRec(id);
        if (rec && wvPpGrantSay(rec, g, act, wvPpToday())) await P._wvPeopleSave([rec]);
    }
}

const _peopleGrantsDescriptors = Object.getOwnPropertyDescriptors(_PeopleGrantsMixin.prototype) as Record<string, PropertyDescriptor>;
delete (_peopleGrantsDescriptors as { constructor?: unknown }).constructor;
export const peopleGrantsMethods = _peopleGrantsDescriptors;
