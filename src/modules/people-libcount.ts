// How many of a researcher's papers your libraries hold, each once (libcols140, MJT 2026-12-22 16:28, on the Researchers
// list's columns: "It is not clear what those numbers do and how they differ?"). The list counted ITEMS, a paper in two
// libraries twice, while the pane at the right counted WORKS: the same researcher read 80 and 62. Both now count works,
// with one function (lib/people-works.ts groupsOf) on one reading of the items: what tells a paper -- its DOI, its title
// and year, its type, its venue -- is read from the database with the library index (people.ts _wvPeopleLibIndexBuild),
// for the researchers' items only, and the pane takes it from there too.
//
// Never while a row is drawn: the counts are made with the index, in slices, before it is given to the list.

import { WvPpLibIndex, WvPpLibStat, wvPpLibStatOf } from "../lib/people-list";
import { WvPpRecord, wvPpFold, wvPpNameForms, wvPpRejectedForms } from "../lib/people-record";
import { WvPpWork } from "../lib/people-sources";
import { WvPwKey, wvPwCount, wvPwKeyOf } from "../lib/people-works";
import { wvTimeout } from "../lib/timers";
import { wvMainWins } from "../lib/windows";
import { wvPpMatchAmb } from "./people-ipane";
import { wvPmWinOf } from "./people-mapwin";
import { wvPpPopMainOf, wvPpPopOf } from "./people-popwin";

/** An item of a researcher's, or any (people-map-net.ts): what tells its work, its library (0: gone), and whether that is the user's own. */
export type WvPpIdent = WvPwKey & { mine: boolean; lib: number };
/** The library index as people.ts keeps it. */
export interface WvPpLibCur { ix: WvPpLibIndex; ver: number; idents: Map<number, WvPpIdent> }

/** A row of the Publications shown (people.ts WvPpWorkRow). */
interface ShownRow { w: WvPpWork; ids: number[] | null; noOa?: boolean }
type Counts = ReadonlyMap<string, { sig: string; stat: WvPpLibStat }>;

/** The items asked for in one query, and the longest the window is held (ms). */
const CHUNK = 500;
const SLICE_MS = 8;

/** Lets the window breathe between two slices: `due` once SLICE_MS have gone since the last `pause`. */
function breather(): { due(): boolean; pause(): Promise<void> } {
    let t0 = Date.now();
    return { due: () => Date.now() - t0 >= SLICE_MS, pause: () => new Promise((res) => wvTimeout(() => { t0 = Date.now(); res(); }, 0)) };
}

/** What a researcher's count depends on: the index read, their name, its other forms and the ones rejected (people4). */
export function wvPpLibSig(rec: WvPpRecord, ver: number): string {
    return String(ver) + "|" + rec.last + "|" + rec.first + "|" + wvPpNameForms(rec).join("\u0001") + "|" + wvPpRejectedForms(rec).join("\u0001");
}

/** A researcher's counts from the index; `missing` gets the items whose title is not read yet. */
export function wvPpLibCountOf(rec: WvPpRecord, cur: WvPpLibCur, missing?: Set<number>): WvPpLibStat {
    const s = wvPpLibStatOf(rec, cur.ix), items: WvPpIdent[] = [];
    let counting = false;
    for (const id of s.items || []) {
        const x = cur.idents.get(id);
        if (x) items.push(x);
        else { counting = true; if (missing) missing.add(id); }
    }
    if (counting) return { n: s.n, thesis: s.thesis, mine: s.mine, groups: s.groups, both: 0, copies: s.n, counting };
    return { ...wvPwCount(items), thesis: s.thesis, copies: s.n };
}

class _PeopleLibcountMixin {
    declare _wvDestroyed: boolean;
    declare _wvPpLibIx: WvPpLibCur | null;
    declare _wvPpLibMore: Promise<void> | null;
    declare _wvPpLibStale: boolean;
    declare _wvPpLibT: unknown;
    declare _wvPpLibBuilding: Promise<WvPpLibIndex | null> | null;
    declare _wvPpLibIxSoon: Promise<WvPpLibIndex | null> | null;
    declare _wvPpLibDirty: Set<number> | null;
    declare _wvPeopleTabOf: (win: Window) => { id: string } | null;
    declare _wvPeopleLibIndexBuild: () => Promise<WvPpLibIndex | null>;
    declare _wvPaShown: (win: Window) => void;
    declare _wvPeopleAllSync: () => WvPpRecord[];
    declare _wvPeopleRenderAll: () => void;
    declare _wvPeopleViewOf: (win: Window) => { sel: string | null; src?: unknown; pageEdit?: boolean } | null;
    declare _wvPeopleGetRec: (id: string | null) => WvPpRecord | null;
    declare _wvPeopleWorksRowsOf: (win: Window) => ShownRow[] | null;
    declare _wvPeopleWorksInLib: (works: WvPpWork[]) => Promise<Map<string, number[]>>;
    declare _wvRefsFlush: () => Promise<number>;

    /** What tells the works of the items `ids`, into `into`. The fields are the item type's own for each base field, as
     *  item.js getField reads them with includeBaseMapped (a thesis's university is its publisher). Read-only. */
    async _wvPpLibIdentsRead(ids: number[], into: Map<number, WvPpIdent>): Promise<void> {
        const F = Zotero.ItemFields, breath = breather();
        const BASES = ["title", "date", "publicationTitle", "publisher", "DOI", "extra"] as const;
        type Base = typeof BASES[number];
        const fids = new Set<number>();
        for (const b of BASES) {
            fids.add(Number(F.getID(b)));
            try { for (const f of F.getTypeFieldsFromBase(b) || []) fids.add(Number(f)); } catch (e) {}   // DOI, extra: no base field.
        }
        const extra = Number(F.getID("extra"));
        const types = new Map<number, { name: string; of: Map<number, Base> }>();
        const typeOf = (t: number) => {
            let x = types.get(t);
            if (!x) {
                x = { name: String(Zotero.ItemTypes.getName(t) || ""), of: new Map() };
                for (const b of BASES) {
                    let f: number | false = false;
                    try { f = F.getFieldIDFromTypeAndBase(t, b); } catch (e) {}
                    if (!f && F.isValidForType(Number(F.getID(b)), t)) f = Number(F.getID(b));
                    if (f) x.of.set(Number(f), b);
                }
                types.set(t, x);
            }
            return x;
        };
        const folds = new Map<string, string>();
        const fold = (s: string): string => { let v = folds.get(s); if (v === undefined) { v = wvPpFold(s); folds.set(s, v); } return v; };
        let userLib = -1;
        try { userLib = Number(Zotero.Libraries.userLibraryID); } catch (e) {}
        for (let i = 0; i < ids.length; i += CHUNK) {
            const part = ids.slice(i, i + CHUNK).map(Number).filter((x) => x > 0);
            const got = new Map<number, { type: number; lib: number; v: Partial<Record<Base, string>> }>();
            // Of the Extra fields, those that may hold a DOI: the others can be long. (instr: Firefox's Sqlite.sys.mjs refuses
            // a LIKE whose pattern is not bound.)
            await Zotero.DB.queryAsync("SELECT I.itemID, I.itemTypeID, I.libraryID, D.fieldID,"
                + " CASE WHEN D.fieldID = " + String(extra) + " AND instr(lower(V.value), 'doi:') = 0 THEN NULL ELSE V.value END"
                + " FROM items I LEFT JOIN itemData D ON D.itemID = I.itemID AND D.fieldID IN (" + [...fids].join(",") + ")"
                + " LEFT JOIN itemDataValues V ON V.valueID = D.valueID WHERE I.itemID IN (" + part.join(",") + ") /* wv-people-ident */", [], {
                onRow: (r: unknown) => {
                    const row = r as { getResultByIndex(i: number): string | number | null };
                    const id = Number(row.getResultByIndex(0));
                    let g = got.get(id);
                    if (!g) { g = { type: Number(row.getResultByIndex(1)), lib: Number(row.getResultByIndex(2)), v: {} }; got.set(id, g); }
                    const b = typeOf(g.type).of.get(Number(row.getResultByIndex(3)));
                    const val = row.getResultByIndex(4);
                    if (b && val != null) g.v[b] = String(val).trim();
                },
            });
            for (const id of part) {
                const g = got.get(id);
                // An item gone since the index was read: a paper of its own, never asked for again.
                if (!g) { into.set(id, { doi: "", title: "", type: "", venue: "", mine: false, lib: 0 }); continue; }
                const y = parseInt(String(g.v.date || "").slice(0, 4), 10);
                const dm = g.v.DOI ? null : /^\s*DOI:\s*(\S+)/im.exec(g.v.extra || "");
                into.set(id, Object.assign(wvPwKeyOf({
                    doi: g.v.DOI || (dm ? dm[1] : ""), title: g.v.title || "", year: y > 0 ? y : null, type: typeOf(g.type).name,
                    venue: g.v.publicationTitle || g.v.publisher || "",
                }, fold), { mine: g.lib === userLib, lib: g.lib }));
                if (breath.due()) await breath.pause();
            }
        }
    }

    // speedrev141, 2026-12-23, measured on 20,000 items and 300 researchers (8,000 items of theirs): one item edited with a
    // Researchers tab open cost Zotero's window more than a second of work, 0.3 s of it in one block, also with the tab
    // behind another one. Guard for the four parts below: test/people-bgwork.spec.js.

    /** The People tab is on screen in `win`: selected, or beside the selected tab in a split; or its Publications or its Connections
     *  are, in their own window. What is not on screen is brought up to date when it comes back (_wvPeopleShownAgain). */
    _wvPeopleShown(win: Window): boolean {
        if (wvPpPopOf(win) || wvPpPopMainOf(win) || wvPmWinOf(win)) return true;
        const t = this._wvPeopleTabOf(win);
        if (!t) return false;
        const P = this as unknown as { _wvTabSplitVisible?(w: Window, id: string): boolean };
        const Z = (win as unknown as { Zotero_Tabs?: { selectedID?: string } }).Zotero_Tabs;
        return !!Z && (Z.selectedID === t.id || (typeof P._wvTabSplitVisible === "function" && P._wvTabSplitVisible(win, t.id)));
    }

    /** The People tab of `win` may have come on screen (a tab selected, a split laid out): what changed while it was not. */
    _wvPeopleShownAgain(win: Window) {
        try {
            if (this._wvDestroyed || !this._wvPeopleShown(win)) return;
            if (this._wvPpLibIx && this._wvPpLibStale && this._wvPpLibT == null && this._wvPpLibBuilding == null) this._wvPeopleLibIndexBuild().catch(() => {});
            this._wvPaShown(win);
        }
        catch (e) { Zotero.debug("[Weavero] people shown again err: " + (e instanceof Error ? e.message : "")); }
    }

    /** The library index as soon as it is read, for what needs no count (the search's strip, people-strip.ts): the counts
     *  of every researcher follow, for the list. */
    async _wvPpLibIndexSoon(): Promise<WvPpLibIndex | null> {
        if (this._wvPpLibIx && !this._wvPpLibStale) return this._wvPpLibIx.ix;
        const done = this._wvPeopleLibIndexBuild();
        return this._wvPpLibIxSoon != null ? this._wvPpLibIxSoon : done;
    }

    /** Every researcher's counts from a library index just read, into `memo` (_wvPeopleLibStats'), before the list has it.
     *  `was`: what the index before it had read of the items, still true but for the items `dirty`, changed since. */
    async _wvPpLibCountAll(cur: WvPpLibCur, memo: Map<string, { sig: string; stat: WvPpLibStat }>, was?: ReadonlyMap<number, WvPpIdent>, dirty?: ReadonlySet<number>): Promise<void> {
        const all: WvPpRecord[] = this._wvPeopleAllSync().slice(), need = new Set<number>(), breath = breather();
        for (const r of all) {
            for (const id of wvPpLibStatOf(r, cur.ix).items || []) need.add(id);
            if (breath.due()) await breath.pause();
        }
        // All that was read, the other people's papers too (people-map-net.ts).
        for (const [id, x] of was || []) if (!(dirty && dirty.has(id))) cur.idents.set(id, x);
        const read = Array.from(need).filter((id) => !cur.idents.has(id));
        if (read.length) await this._wvPpLibIdentsRead(read, cur.idents);
        for (const r of all) {
            const stat = wvPpLibCountOf(r, cur);
            if (!stat.counting) memo.set(r.id, { sig: wvPpLibSig(r, cur.ver), stat });
            if (breath.due()) await breath.pause();
        }
    }

    /** Whether every Researchers tab shows a researcher's page that would be the same drawn again with the index just
     *  read: every researcher's counts as before (`had`, `now`), none of the items changed (`dirty`) theirs or held by one
     *  of their items, and each publication shown found in your libraries as it was. An item saved anywhere had the page
     *  drawn again 2 s later (2026-12-24). In doubt, false: another view, the page of the You record (what cites its
     *  papers), a page still being read, an item that is gone. Guard: test/people-redraw-blank.spec.js. */
    async _wvPpLibSame(was: WvPpLibCur | null, had: Counts | null, now: Counts, dirty: ReadonlySet<number>): Promise<boolean> {
        try {
            const cur = this._wvPpLibIx, wins = wvMainWins().filter((w) => !!this._wvPeopleTabOf(w));
            if (!was || !had || !cur || !wins.length) return false;
            const pages: Array<{ rows: ShownRow[]; theirs: Set<number> }> = [];
            for (const win of wins) {
                const v = this._wvPeopleViewOf(win), rec = v && !v.src && !v.pageEdit ? this._wvPeopleGetRec(v.sel) : null;
                const rows = rec && !rec.self ? this._wvPeopleWorksRowsOf(win) : null;
                if (!rec || !rows) return false;
                pages.push({ rows, theirs: new Set([was.ix, cur.ix].flatMap((ix) => wvPpLibStatOf(rec, ix).items || []).concat(rows.flatMap((r) => r.ids || []))) });
            }
            for (const r of this._wvPeopleAllSync()) {
                const a = had.get(r.id), b = now.get(r.id);
                if (!a || !b || JSON.stringify(a.stat) !== JSON.stringify(b.stat)) return false;
            }
            for (const id of dirty) {
                // The item, and what holds it: a file and its annotations are their paper's.
                for (let at: number | false = id; at;) {
                    const it: { parentItemID?: number | false } | false = Zotero.Items.get(at) as { parentItemID?: number | false } | false;
                    if (!it || pages.some((p) => p.theirs.has(Number(at)))) return false;
                    at = it.parentItemID || false;
                }
            }
            // One of them may be a publication shown that you did not have, or make one doubtful.
            if (typeof this._wvRefsFlush === "function") await this._wvRefsFlush();
            for (const p of pages) {
                const rows = p.rows.filter((r) => !r.noOa), amb = rows.map((r) => String(wvPpMatchAmb.get(r.w.id) || ""));
                const got = await this._wvPeopleWorksInLib(rows.map((r) => r.w));
                if (rows.some((r, i) => String(got.get(r.w.id) || "") !== String(r.ids || "") || String(wvPpMatchAmb.get(r.w.id) || "") !== amb[i])) return false;
            }
            // Something else changed meanwhile: these pages are no longer the ones looked at.
            return wins.every((win, i) => !win.closed && this._wvPeopleWorksRowsOf(win) === pages[i].rows);
        }
        catch (e) { Zotero.debug("[Weavero] people library same err: " + (e instanceof Error ? e.message : "")); return false; }
    }

    /** The items of a researcher added or renamed since the index was read: what tells them, then the list again. One
     *  reading at a time; what is missing after it is asked for by the drawing it causes. */
    _wvPpLibCountMore(cur: WvPpLibCur, missing: Set<number>) {
        if (!missing.size || this._wvPpLibMore != null || this._wvDestroyed) return;
        const p = this._wvPpLibIdentsRead([...missing], cur.idents)
            .then(() => true, (e: Error) => { Zotero.debug("[Weavero] people library count err: " + e.message); return false; })
            .then((ok: boolean) => {
                if (this._wvPpLibMore === p) this._wvPpLibMore = null;
                if (ok && !this._wvDestroyed && this._wvPpLibIx === cur) this._wvPeopleRenderAll();
            });
        this._wvPpLibMore = p;
    }
}

const _plcDescriptors = Object.getOwnPropertyDescriptors(_PeopleLibcountMixin.prototype);
delete (_plcDescriptors as { constructor?: unknown }).constructor;
export const peopleLibcountMethods = _plcDescriptors;
