// Researchers: a researcher's affiliations as a history, in Facts (affdates140; the Weavero master 2026-12-22 18:59, drawing B:
// one list, the newest first, in place of Institution and Country). What is in it, and in which order: lib/people-places.ts.
// The display is _wvPeoplePlacesDraw alone, on the page and in the right pane. A researcher whose look-up kept no history
// has Institution and Country as before; so has the edit mode, with the history under them (Keep, Reject, Restore).
//
// Mixed onto WeaveroPlugin.prototype after people.ts (index.ts).

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl } from "../lib/dom";
import { wvMenuItem } from "../lib/menu";
import { WvPpPlace, WvPpPlaceRow, wvPpNotTheirId, wvPpPlaceAct, wvPpPlaceRowsBy, wvPpPlacesOf, wvPpSpanText } from "../lib/people-places";
import { WV_PP_SOURCES, WvPpRecord, wvPpCountryName, wvPpFiguresDate, wvPpIds, wvPpTheirLines } from "../lib/people-record";
import { wvPpCapped } from "../lib/people-list";
import { wvPpOldTaken } from "../lib/people-asked";
import { WvSfSel, wvSfPass } from "../lib/people-srcfilter";
import { wvPpFromTipOa, wvPpFromTipOf, wvPpSrcMark, wvPpSrcOffNote, wvPpTipStop } from "./people-srctip";

declare const Zotero: { debug(s: string): void; locale?: string; Promise: { delay(ms: number): Promise<void> } };

type Act = "keep" | "reject" | "restore" | "edit";
type View = { pageEdit?: boolean; editing?: { fact: string } | null; evForm?: object | null };
type Cache = { raw?: unknown; works?: unknown; date?: string; profilesDate?: string } | null;
interface PeopleLike {
    _wvPeopleCacheRead(id: string): Promise<Cache>;
    _wvPeopleRenderFact(win: Window, grid: HTMLElement, rec: WvPpRecord, v: View, fact: string, opts?: object): void;
    _wvPeopleOpenMenu(win: Window, el: Element, cls: string, fill: (pop: Element) => void): void;
    _wvPeopleFactAct(win: Window, id: string, fact: string, value: string, act: string, ref?: object): Promise<void>;
    _wvPeoplePlaceAct(id: string, p: WvPpPlace, act: Act): Promise<void>;
    _wvPeopleLoad(): Promise<unknown>;
    _wvPeopleGetRec(id: string): WvPpRecord | null;
    _wvPeopleSave(recs: WvPpRecord[]): Promise<void>;
    _wvPeopleSrcfOf(win: Window, id: string): WvSfSel | null;
    _wvPeopleRenderAll(): void;
    _wvPpGtAgain(win: Window): void;
    _wvPeopleAllSync(): WvPpRecord[];
    _wvPeopleBusy?: Set<string>;
    _wvPpPlacesSwept?: boolean;
}
const live = () => wvLivePlugin() as unknown as PeopleLike | null;

/** The lines shown before "+N". */
const CAP = 6;
/** The histories read, by researcher, with the ids they were read for (a profile said to be another person's is not read, nor
 *  an INSPIRE record) and the institutions other sources name. `read`: the day OpenAlex's profiles were. */
const known = new Map<string, { sig: string; places: WvPpPlace[]; read: string }>();
const other = (l: WvPpRecord["lines"][number]) => (l.fact === "institution" || l.fact === "phd.institution") && l.source !== "openalex" && l.source !== "me" && l.status !== "rejected";
const sigOf = (rec: WvPpRecord): string => [...wvPpTheirLines(rec).filter(other).map((l) => l.value), "/", ...wvPpIds(rec, "orcid"), "/", ...wvPpIds(rec, "openalex"), "/", ...rec.lines.filter((l) => l.fact === "inspire" && (l.status === "chosen" || l.status === "rejected")).map((l) => l.status + ":" + l.value)].join(" ");
/** A look-up's answers, or the cache's (people.ts _wvPeopleRefresh). */
export function wvPpPlacesSet(rec: WvPpRecord, cache: Cache): WvPpPlace[] {
    const places = wvPpPlacesOf(rec, cache, new Date().getFullYear());
    known.set(rec.id, { sig: sigOf(rec), places, read: wvPpFiguresDate(cache, { from: "openalex" }) });
    return places;
}
/** The history of `rec` read for it as it is now; none until then, and the Grants tab is drawn again once it is. */
export function wvPpPlacesHeld(rec: WvPpRecord): readonly WvPpPlace[] {
    const k = known.get(rec.id);
    return k && k.sig === sigOf(rec) ? k.places : [];
}
/** The views whose list is open past CAP (the record's id). */
const opened = new WeakMap<object, Set<string>>();

const BTN: Record<Act, string> = { keep: "weavero-people-keep", reject: "weavero-people-reject", restore: "weavero-people-restore", edit: "weavero-people-edit" };
const MENU: Record<Act, string> = { keep: "weavero-people-row-keep", reject: "weavero-people-row-reject", restore: "weavero-people-row-restore", edit: "weavero-people-row-edit" };

/** What they took there: a PhD, or another degree under the name its source prints. */
const studyOf = (p: WvPpPlace): string => p.degree || wvStr("weavero-people-place-phd", null, null);
const lang = (): string => String(Zotero.locale || "en-US");
const day = (): string => { const d = new Date(), two = (n: number) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()); };

export const WV_PP_PLACES_CSS = `
.wv-pp-places { display: contents; }
.wv-pp-place { display: flex; column-gap: 8px; row-gap: 0; align-items: baseline; }
.wv-pp-place[hidden] { display: none; }
.wv-pp-place > .wv-pp-plname { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; user-select: text; }
.wv-pp-place > .wv-pp-plyears { flex: none; max-width: 100%; margin-inline-start: auto; text-align: end; user-select: text; }
.wv-pp-plrun { white-space: nowrap; }
.wv-pp-plland, .wv-pp-plhow, .wv-pp-plyears[data-wv-pp-papers] { color: var(--fill-secondary, GrayText); }
.wv-pp-place[data-status="rejected"] > .wv-pp-plname > .wv-pp-vtext { text-decoration: line-through; color: var(--fill-secondary, GrayText); }
.wv-pp-fvals > .wv-pp-plmore { align-self: flex-start; margin-inline-start: 0; }
`;

class _PeoplePlacesMixin {
    /** Asked before the fields Institution and Country are drawn (people.ts _wvPeopleRenderFact); true: they are drawn here. */
    _wvPeopleRenderPlaces(win: Window, grid: HTMLElement, rec: WvPpRecord, v: View, fact: string, opts?: object): boolean {
        const P = this as unknown as PeopleLike;
        const typing = !!v.editing && (v.editing.fact === "institution" || v.editing.fact === "country");
        const plain = !!v.pageEdit || typing;
        // The history is the whole record's: `rec` may be what some sources tell of it, their ids left out.
        const full = P._wvPeopleGetRec(rec.id) || rec;
        const k = known.get(rec.id);
        if (k && k.sig === sigOf(full)) {
            if (!k.places.length) return false;
            if (!plain) { if (fact === "institution") this._wvPeoplePlacesDraw(win, grid, rec, v, k.places); return true; }
            if (fact !== "country") return false;
            // Under the two fields, which keep their buttons.
            P._wvPeopleRenderFact(win, grid, rec, v, fact, { ...opts, noPlaces: true });
            this._wvPeoplePlacesDraw(win, grid, rec, v, k.places);
            return true;
        }
        // Not read yet: as before in a slot, which the history takes when the cache is read.
        if (fact === "country") return grid.querySelector(":scope > .wv-pp-places") !== null;
        const slot = wvHtmlEl(win.document, "div", "wv-pp-places", undefined, grid);
        const fields = () => { for (const f of ["institution", "country"]) P._wvPeopleRenderFact(win, slot, rec, v, f, { ...opts, noPlaces: true }); };
        fields();
        // Neither has a value: no slot, or an empty Facts card would stand there.
        const none = !slot.firstChild;
        if (none) slot.remove();
        P._wvPeopleCacheRead(rec.id).then((c) => {
            const taken = !(P._wvPeopleBusy && P._wvPeopleBusy.has(full.id)) && wvPpOldTaken(full, c), places = wvPpPlacesSet(full, c);
            // Its rows say whether the page shows an institution (people-gtable.ts).
            P._wvPpGtAgain(win);
            if (taken) { const lp = live(); if (lp) { void lp._wvPeopleSave([]); return; } }
            if (none && places.length) { const lp = live(); if (lp) lp._wvPeopleRenderAll(); return; }
            // Not under a value or an evidence being typed: the page's next draw has the history. Guard: test/people-places.spec.js.
            if (!places.length || !slot.isConnected || ((v.editing || v.evForm) && slot.contains(win.document.activeElement))) return;
            slot.textContent = "";
            if (plain) fields();
            this._wvPeoplePlacesDraw(win, slot, rec, v, places);
        }).catch((e) => { Zotero.debug("[Weavero] people places err: " + (e instanceof Error ? e.message : "")); });
        return true;
    }

    /** The list. View mode: every line of wvPpPlaceRows but the removed ones; edit mode: the history's, with its buttons. */
    _wvPeoplePlacesDraw(win: Window, grid: HTMLElement, rec: WvPpRecord, v: View, places: readonly WvPpPlace[]) {
        const doc = win.document, edit = !!v.pageEdit;
        const P = this as unknown as PeopleLike, full = P._wvPeopleGetRec(rec.id) || rec, sel = full === rec ? null : P._wvPeopleSrcfOf(win, rec.id);
        const rows = wvPpPlaceRowsBy(full, sel ? rec : full, places, (from) => wvSfPass(sel, from)).filter((r) => (edit ? r.kind === "place" : r.status !== "rejected"));
        if (!rows.length) return;
        wvHtmlEl(doc, "div", "wv-pp-flabel", wvStr("weavero-people-fact-place", null, null), grid).setAttribute("data-wv-pp-flabel", "place");
        const vals = wvHtmlEl(doc, "div", "wv-pp-fvals", undefined, grid);
        vals.setAttribute("data-wv-pp-fact", "place");
        const set = opened.get(v) || new Set<string>();
        opened.set(v, set);
        const els = rows.map((r) => this._wvPeoplePlaceRow(win, vals, rec, r, edit));
        this._wvPeoplePlacesMore(doc, vals, rec, els, rows.filter((r) => r.status !== "rejected").length, set);
    }

    /** "+N" after the first of `els`; `keep`: how many are not removed ones. */
    _wvPeoplePlacesMore(doc: Document, vals: HTMLElement, rec: WvPpRecord, els: HTMLElement[], keep: number, set: Set<string>) {
        const c = wvPpCapped(els.length, Math.min(CAP, keep) || 1), at = c.more ? c.shown : els.length;
        if (at >= els.length) return;
        const b = wvHtmlEl(doc, "button", "wv-pp-vbtn wv-pp-fmore wv-pp-plmore", undefined, vals) as HTMLButtonElement;
        b.type = "button";
        b.setAttribute("data-wv-pp-plmore", "true");
        const draw = () => {
            const open = set.has(rec.id);
            els.forEach((e, i) => { e.hidden = !open && i >= at; });
            b.textContent = open ? wvStr("weavero-people-lt-fewer", null, null) : "+" + (els.length - at);
            b.setAttribute("aria-expanded", open ? "true" : "false");
            if (open) b.removeAttribute("title"); else b.setAttribute("title", wvStr("weavero-people-places-more", { count: els.length - at }, null));
        };
        b.addEventListener("click", () => { if (set.has(rec.id)) set.delete(rec.id); else set.add(rec.id); draw(); });
        draw();
    }

    /** Once a session, when the tab opens: the records with a rejected OpenAlex profile or ORCID iD looked up before pplrev141e,
     *  or facts141, take over from their cache which of them gave each value. No request; the modified dates stay. */
    async _wvPeoplePlacesSweep(): Promise<number> {
        const P = this as unknown as PeopleLike;
        if (P._wvPpPlacesSwept) return 0;
        P._wvPpPlacesSwept = true;
        let n = 0;
        for (const { id } of P._wvPeopleAllSync().filter((r) => r.lines.some(wvPpNotTheirId))) {
            const cache = await P._wvPeopleCacheRead(id);
            if (live() !== P) return n;
            const rec = P._wvPeopleGetRec(id);
            if (rec && cache && !(P._wvPeopleBusy && P._wvPeopleBusy.has(id)) && wvPpOldTaken(rec, cache)) n++;
            await Zotero.Promise.delay(20);
        }
        if (n) await P._wvPeopleSave([]);
        return n;
    }

    _wvPeoplePlaceRow(win: Window, vals: HTMLElement, rec: WvPpRecord, r: WvPpPlaceRow, edit: boolean): HTMLElement {
        const doc = win.document, p = r.place;
        const row = wvHtmlEl(doc, "div", "wv-pp-val wv-pp-place", undefined, vals);
        row.setAttribute("data-wv-pp-place", r.kind);
        row.setAttribute("data-status", r.status);
        const land = r.country ? wvPpCountryName(r.country, lang()) || r.country : "";
        const name = wvHtmlEl(doc, "span", "wv-pp-plname", undefined, row);
        wvHtmlEl(doc, "span", "wv-pp-vtext", r.name || land, name);
        if (r.name && land) wvHtmlEl(doc, "span", "wv-pp-plland", " · " + land, name);
        const tip = this._wvPeoplePlaceTip(r, (known.get(rec.id) || { read: "" }).read);
        const phd = !!p && p.phd;
        if (r.years || phd) {
            const y = wvHtmlEl(doc, "span", "wv-pp-plyears", undefined, row);
            if (phd) wvHtmlEl(doc, "span", "wv-pp-plhow", studyOf(p) + (r.years ? " " : ""), y);
            // A list of years may go on on the next line, a range is never cut at its dash.
            for (const s of r.years.split(/(\s+)/)) if (s.trim()) wvHtmlEl(doc, "span", "wv-pp-plrun", s, y); else y.append(s);
            // A place only papers name, kept: paler, the tooltip says what the years are.
            if (r.papers) { y.setAttribute("data-wv-pp-papers", "true"); wvPpTipStop(y, tip); }
        }
        wvPpSrcOffNote(doc, p ? [...(r.kind !== "place" ? r.lines.map((l) => l.source) : []), p.source] : r.lines.map((l) => l.source), name);
        row.setAttribute("title", tip);
        // What can be said of it: of the value for Institution's and Country's, of the place for the history's.
        const acts: Act[] = r.kind !== "place" ? ["reject", "edit"] : r.status === "rejected" ? ["restore"] : [...(r.status !== "chosen" ? ["keep" as const] : []), "reject"];
        const act = (a: Act) => {
            const lp = live();
            if (!lp) return;
            if (r.kind === "place") { if (p) void lp._wvPeoplePlaceAct(rec.id, p, a); return; }
            const l = r.lines.find((x) => x.fact === r.fact);
            if (l) void lp._wvPeopleFactAct(win, rec.id, l.fact, l.value, a, l.ref);
        };
        if (edit) {
            const bs = wvHtmlEl(doc, "span", "wv-pp-vbtns", undefined, row);
            for (const a of acts) {
                const b = wvHtmlEl(doc, "button", "wv-pp-vbtn", wvStr(BTN[a], null, null), bs) as HTMLButtonElement;
                b.type = "button";
                b.setAttribute("data-wv-pp-do", a);
                b.addEventListener("click", () => act(a));
            }
        }
        row.addEventListener("contextmenu", (ev) => {
            ev.preventDefault();
            const lp = live();
            if (lp) lp._wvPeopleOpenMenu(win, row, "wv-pp-row-menu", (pop) => {
                for (const a of acts) wvMenuItem(doc, { l10n: { id: MENU[a] }, attrs: { "data-wv-pp-do": a }, onCommand: () => act(a) }, pop);
            });
        });
        return row;
    }

    /** Who says it: ORCID's (or INSPIRE's) posts and years; for a value of the record, its sources; for a place kept that only
     *  papers name, what its years are. `read`: the day of OpenAlex's. */
    _wvPeoplePlaceTip(r: WvPpPlaceRow, read: string): string {
        const p = r.place, out: string[] = [];
        if (r.kind !== "place") out.push(wvPpFromTipOf(r.lines));
        if (p && p.source !== "openalex") {
            const said = p.jobs.length ? p.jobs.map((j) => [j.role, wvPpSpanText(j.from || j.to ? [[j.from, j.to ?? (j.now || (j.from || 0) > new Date().getFullYear() ? null : j.from)]] : [])].filter(Boolean).join(", "))
                : [[p.phd ? studyOf(p) : "", p.inPapers ? "" : wvPpSpanText(p.runs)].filter(Boolean).join(", ")];
            for (const s of said) out.push([wvPpSrcMark(p.source, WV_PP_SOURCES[p.source].name), s].filter(Boolean).join(": "));
        }
        else if (p && r.papers) {
            const all = p.runs.flat().concat(p.lone).filter((y): y is number => y !== null);
            out.push(wvStr("weavero-people-place-read", { years: wvPpSpanText([[Math.min(...all), Math.max(...all)]]) }, null));
            if (r.kind === "place") out.push(wvPpFromTipOa(read));
        }
        return out.filter(Boolean).join("\n");
    }

    async _wvPeoplePlaceAct(id: string, p: WvPpPlace, act: Act) {
        const P = this as unknown as PeopleLike;
        await P._wvPeopleLoad();
        const rec = P._wvPeopleGetRec(id);
        if (!rec || act === "edit") return;
        wvPpPlaceAct(rec, p, act, day(), (known.get(id) || { places: undefined }).places);
        await P._wvPeopleSave([rec]);
    }
}

const _peoplePlacesDescriptors = Object.getOwnPropertyDescriptors(_PeoplePlacesMixin.prototype) as Record<string, PropertyDescriptor>;
delete (_peoplePlacesDescriptors as { constructor?: unknown }).constructor;
export const peoplePlacesMethods = _peoplePlacesDescriptors;
