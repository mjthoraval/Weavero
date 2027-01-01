// Module: the list of the papers whose references are not known, at the right of the Connections window: a press on that band's name on the map
// opens it (MJT 2026-12-27, "I remember asking for a way to get the references of the papers in that unknown references circle"). All of them,
// not only those drawn, by why each is there; over them the button that gets their lists (online-lists.ts `press`), with what it costs before
// it is pressed, how far it is, Stop, and what came of it. Those farther away than what the map shows stand last, with a button and a cost of their own
// (MJT 2026-12-27): the first press stays a small one.
//
// A paper without a DOI: Crossref is asked for one by title, first author and year, at a press alone. What it answers is shown, and is written
// to the item only by the press that says so, and only where no DOI stands by then: the one change of an item here. One that may be another paper
// says so, stands after the others, and has "Not This Paper" first.

import { WV_BR_ASK_FROM, wvBrKind, wvBrPrinted, wvBrQuery } from "../lib/band-refs";
import type { WvBrFacts } from "../lib/band-refs";
import { wvHtmlEl, wvSetBoolAttr } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvNetOn } from "../lib/net-gate";
import type { WvConnRound } from "./connections-papers";
import { WvConnLists } from "./online-lists";
import type { WvOlFrom } from "./online-lists";
import { wvRefsIndexPressed } from "./refs-index-wait";

/** What stands before row `at` of the list. */
export interface WvConnInsert { at: number; key: string; draw: (into: HTMLElement) => void }
export interface WvConnBand { order: number[]; inserts: WvConnInsert[]; bar: (host: HTMLElement) => void }

type Lists = ConstructorParameters<typeof WvConnLists>;
type RefsHost = Lists[0] & { _wvRefsCrossrefDoi(text: string, not?: null, how?: { off: () => boolean; as?: string }): Promise<{ doi: string; error: boolean; said?: string; doubt?: boolean }> };
/** The groups, in their order: the reasons (lib/band-refs.ts), and of the papers without a DOI those Crossref was asked about. */
const GROUPS = ["part", "ask", "none", "found", "empty", "unread", "nodoi", "nofound", "notext", "nowhere"] as const;
type Group = typeof GROUPS[number];
/** Of which papers a press asks for the lists: the band's, or those farther away. */
type Part = "refs" | "far";
interface Cost { papers: number; requests: number }
interface Found { text: string; doi: string; said: string; doubt?: boolean }
/** Rows of a group before "more". */
const FEW = 4;
/** Proper names. */
const NAME: Record<WvOlFrom, string> = { openalex: "OpenAlex", crossref: "Crossref", ads: "SciX" };

export const WV_CONN_REFS_CSS = `
.wv-conn-refs { flex: none; padding: 2px 12px 8px; border-bottom: 1px solid var(--fill-quinary, rgba(128,128,128,0.2)); }
.wv-conn-refs > div { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
.wv-conn-refs > div + div { margin-top: 6px; }
.wv-conn-refs[data-empty], .wv-conn-refs > div[hidden], .wv-conn-refs [hidden] { display: none; }
.wv-conn-refs .wv-conn-refs-say { flex: 1 1 140px; min-width: 0; }
.wv-conn-why { padding: 10px 12px 4px; }
.wv-conn-why > div:first-child { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; font-weight: 600; }
.wv-conn-why > div:first-child > .wv-conn-press { margin-inline-start: auto; font-weight: 400; color: var(--fill-secondary, GrayText); }
.wv-conn-why > div + div { color: var(--fill-secondary, GrayText); }
.wv-conn-doi { padding: 0 12px 6px 30px; color: var(--fill-secondary, GrayText); overflow-wrap: anywhere; }
.wv-conn-doi > .wv-conn-acts { margin-top: 4px; }
.wv-conn-doi > .wv-conn-doi-maybe { font-weight: 600; }
`;

/** Does something stand where a DOI of `it` would, in its field or on a DOI line of Extra? Also what Weavero cannot read as one: it is the user's own. */
const taken = (it: Zotero.Item): boolean => {
    let own = "";
    try { own = String(it.getField("DOI") || ""); }
    catch (e) { own = ""; }   // ignored: a type without the field
    return !!own.trim() || /^[ \t]*DOI[ \t]*:[ \t]*\S/im.test(String(it.getField("extra") || ""));
};
/** What Crossref is asked about `it` by; "" when it could not tell. */
const queryOf = (it: Zotero.Item): string => {
    const by = it.getCreators()[0], year = /\d{4}/.exec(String(it.getField("date", true, true)));
    return taken(it) ? "" : wvBrQuery({ who: by ? by.lastName || "" : "", first: by ? by.firstName || "" : "", year: year && year[0] !== "0000" ? year[0] : "", title: String(it.getField("title") || "") });
};
/** What its answer, asked by `text`, is compared with: the item's journal, pages, other authors too. */
const printedOf = (it: Zotero.Item, text: string): string => {
    const all = it.getCreators(), of = (f: string): string => { try { return String(it.getField(f, false, true) || ""); } catch (e) { return ""; } };   // ignored: a type without the field
    const type = Zotero.ItemTypes.getName(it.itemTypeID), journal = of("publicationTitle");
    return wvBrPrinted(text, {
        by: all.filter((c) => c.creatorTypeID === all[0].creatorTypeID).map((c) => ({ last: c.lastName || "", first: c.firstName || "" })), year: (/\((\d{4})\)/.exec(text) || ["", ""])[1],
        journal: type === "bookSection" && journal ? "In " + journal : journal, volume: of("volume"), issue: of("issue"), pages: of("pages"), publisher: of("publisher"),
        kind: type === "thesis" ? of("thesisType") || "Thesis" : type === "preprint" ? "Preprint" : "",
    });
};

/** Why a DOI was not written: the item has got one since the look-up, it can no longer be edited, Zotero refused the save (which puts the item back). */
type Unwritten = "has" | "rights" | "refused";
const UNWRITTEN: Record<Unwritten, string> = { has: "weavero-conn-refs-doi-has", rights: "weavero-unsaved-rights", refused: "weavero-unsaved-setting" };
/** `doi`, found by `text`, written to `it`, in its field, or where its type has none in Extra, as Zotero writes it there; Zotero's Undo takes
 *  it back. The item is looked at again inside the save: "" once written, else why nothing was; "other": its title, first author or year says
 *  another paper than the one the DOI was found for, and the offer goes with the next drawing (`answer`). */
const wvConnDoiAdd = (it: Zotero.Item, doi: string, text: string): Promise<Unwritten | "other" | ""> => Zotero.DB.executeTransaction(async () => {
    if (taken(it)) return "has";
    if (queryOf(it) !== text) return "other";
    if (!it.isEditable()) return "rights";
    const field = Zotero.ItemFields.getID("DOI"), own = !!field && Zotero.ItemFields.isValidForType(field, it.itemTypeID);
    if (own) it.setField("DOI", doi);
    else it.setField("extra", (Zotero.Utilities.Internal as unknown as { combineExtraFields(extra: string, fields: Map<string, string>): string }).combineExtraFields(String(it.getField("extra") || ""), new Map([["DOI", doi]])));
    await it.save({ undoAction: "undo-action-edit-field", undoActionArgs: { field: Zotero.ItemFields.getLocalizedString(own ? "DOI" : "extra"), count: 1 } } as object);   // zotero-types has not the two options yet
    return "";
}).catch((e: unknown) => { Zotero.logError(e as Error); return "refused"; }) as Promise<Unwritten | "other" | "">;

export class WvConnRefs extends WvConnLists {
    private open: Set<Group | "far"> = new Set();
    /** A press that costs much waits for its yes; one that came while something else was asked waits for that. */
    private sure: "" | Part | "dois" = "";
    private wish: "" | Part = "";
    /** The papers in the center that both are for. */
    private center = "";
    /** A DOI that was not added: the paper in the center then, and why. */
    private late: { item: number; why: Unwritten } | null = null;
    /** By item: the DOI Crossref has for it, "" for none, or not the paper; `text`: what it was asked by, for the item may be corrected since. */
    private found: Map<number, Found> = new Map();
    private look: { sent: number; all: number; stop: boolean } | null = null;
    private looked: { item: number; got: number; all: number; failed: boolean } | null = null;
    private host: HTMLElement | null = null;
    private at: { R: WvConnRound; papers: number[]; cost: Cost; far: number[]; farCost: Cost } | null = null;

    constructor(private Q: RefsHost, moved: Lists[1], o: Lists[2] = {}) { super(Q, moved, { ...o, told: () => this.draw() }); }
    override stop(): void { super.stop(); this.wish = ""; if (this.look) this.look.stop = true; this.host = this.at = null; }

    /** The user's own item that paper `i` is, one that can be changed. */
    private own(R: WvConnRound, i: number): Zotero.Item | null { return this.items(R, i).find((it) => it.isEditable() && !it.deleted) || null; }
    /** What Crossref answered about `it` as it is now. */
    private answer(it: Zotero.Item | null): Found | undefined { const got = it ? this.found.get(it.id) : undefined; return got && got.text === queryOf(it!) ? got : undefined; }
    private group(R: WvConnRound, i: number, f: WvBrFacts): Group {
        const k = wvBrKind(f);
        if (k !== "nodoi") return k;
        const got = this.answer(this.own(R, i));
        return got ? (got.doi ? "found" : "nofound") : k;
    }

    /** The list of `papers`, in their order in each group, then those of `far`. */
    panel(R: WvConnRound, papers: number[], far: number[] = []): WvConnBand {
        const by: Map<Group, number[]> = new Map(), order: number[] = [], inserts: WvConnInsert[] = [];
        for (const i of papers) { const k = this.group(R, i, this.facts(R, i)), l = by.get(k); if (l) l.push(i); else by.set(k, [i]); }
        const more = (g: Group | "far", n: number): void => { inserts.push({ at: order.length, key: g + "+" + n, draw: (into) => {
            wvHtmlEl(into.ownerDocument, "button", "wv-conn-press wv-conn-part-all", wvStr("weavero-conn-more", { count: n }, null), into).addEventListener("click", () => { this.open.add(g); this.moved(); });
        } }); };
        const center = R.items.join();
        if (center !== this.center) { this.center = center; this.sure = this.wish = ""; this.late = null; }
        const at = this.at = { R, papers, cost: this.cost(R, papers), far, farCost: this.cost(R, far) };
        for (const g of GROUPS) {
            const l = by.get(g);
            if (!l) continue;
            // A sure one first.
            if (g === "found") { const maybe = (i: number): number => { const got = this.answer(this.own(R, i)); return got && got.doubt ? 1 : 0; }; l.sort((a, b) => maybe(a) - maybe(b)); }
            const whole = l.length <= FEW + 1 || this.open.has(g), dois = g === "nodoi" ? this.toLook() : [];
            const name = wvStr("weavero-conn-refs-group", { group: g === "part" && this.job ? "now" : g, count: l.length }, null), left = g === "part" ? this.left(R, l) : 0, note = g === "part" && !left ? "" : wvStr("weavero-conn-refs-note", { group: g, count: left }, null);
            inserts.push({ at: order.length, key: [g, name, note, dois.length, this.busy].join(), draw: (into) => {
                const doc = into.ownerDocument, box = wvHtmlEl(doc, "div", "wv-conn-why", undefined, into) as HTMLElement, head = wvHtmlEl(doc, "div", "", undefined, box);
                box.dataset.group = g;
                wvHtmlEl(doc, "span", "", name, head);
                if (dois.length && !this.busy) {
                    const b = wvHtmlEl(doc, "button", "wv-conn-press", wvStr("weavero-conn-refs-dois", null, null), head) as HTMLElement;
                    b.title = wvStr("weavero-conn-refs-dois-tip", { count: dois.length }, null);
                    b.addEventListener("click", () => { if (dois.length >= WV_BR_ASK_FROM) { this.sure = "dois"; this.draw(); } else void this.lookUp(); });   // ignored: it never rejects, an error is logged there
                }
                if (note) wvHtmlEl(doc, "div", "", note, box);
            } });
            for (const i of whole ? l : l.slice(0, FEW)) {
                order.push(i);
                const it = g === "found" ? this.own(R, i) : null, got = this.answer(it);
                if (it && got) inserts.push({ at: order.length, key: it.id + got.doi + (got.doubt ? "?" : "") + got.text, draw: (into) => this.offer(into, it, got) });
            }
            if (!whole) more(g, l.length - FEW);
        }
        if (far.length) {
            const name = wvStr("weavero-conn-refs-group", { group: "far", count: far.length }, null), n = at.farCost, note = wvStr("weavero-conn-refs-note", { group: "far", count: 0 }, null), ask = n.papers > 0 && !this.busy && wvNetOn("openalex"), few = far.length <= FEW + 1 || this.open.has("far");
            inserts.push({ at: order.length, key: ["far", name, n.papers, n.requests, ask].join(), draw: (into) => {
                const doc = into.ownerDocument, box = wvHtmlEl(doc, "div", "wv-conn-why", undefined, into) as HTMLElement, head = wvHtmlEl(doc, "div", "", undefined, box);
                box.dataset.group = "far";
                wvHtmlEl(doc, "span", "", name, head);
                if (ask) {
                    const b = wvHtmlEl(doc, "button", "wv-conn-press", wvStr("weavero-conn-refs-go", { what: "get" }, null), head) as HTMLElement;
                    b.title = wvStr("weavero-conn-refs-go-tip", null, null);
                    b.addEventListener("click", (e) => { if ((e as MouseEvent).detail > 1) return; if (n.requests < WV_BR_ASK_FROM) this.get("far"); else this.sure = "far"; this.draw(); });
                }
                wvHtmlEl(doc, "div", "", note, box);
                if (ask) wvHtmlEl(doc, "div", "", wvStr("weavero-conn-refs-cost", { papers: n.papers, count: n.requests }, null), box);
            } });
            order.push(...(few ? far : far.slice(0, FEW)));
            if (!few) more("far", far.length - FEW);
        }
        return { order, inserts, bar: (host) => { this.host = host; this.draw(); if (this.wish && !this.busy) this.get(this.wish); } };
    }

    /** What Crossref has under the title of `it`: to be checked by the user. */
    private offer(into: HTMLElement, it: Zotero.Item, got: Found): void {
        const doc = into.ownerDocument, box = wvHtmlEl(doc, "div", "wv-conn-doi", undefined, into) as HTMLElement;
        box.dataset.item = String(it.id);
        wvHtmlEl(doc, "div", "", "Crossref: " + got.said, box);
        wvHtmlEl(doc, "div", "", got.doi, box);
        if (got.doubt) wvHtmlEl(doc, "div", "wv-conn-doi-maybe", wvStr("weavero-conn-refs-doi-maybe", null, null), box);
        const row = wvHtmlEl(doc, "div", "wv-conn-acts", undefined, box), no = got.doubt ? wvHtmlEl(doc, "button", "wv-conn-act", undefined, row) : null;
        wvHtmlEl(doc, "button", "wv-conn-act", wvStr("weavero-conn-refs-doi-add", null, null), row).addEventListener("click", (e) => {
            if ((e as MouseEvent).detail > 1) return;
            this.late = null;
            // Not saved: still offered, to be pressed again.
            void wvConnDoiAdd(it, got.doi, got.text).then((why) => { if (!why || why === "has") this.found.delete(it.id); if (why && why !== "other" && this.at) this.late = { item: this.at.R.item, why }; this.draw(); this.moved(); });   // ignored: it never rejects, a refusal is logged there
        });
        const other = no || wvHtmlEl(doc, "button", "wv-conn-act", undefined, row);
        other.textContent = wvStr("weavero-conn-refs-doi-no", null, null);
        other.addEventListener("click", (e) => { if ((e as MouseEvent).detail > 1) return; this.found.set(it.id, { ...got, doi: "" }); this.moved(); });
    }

    // ---- over the list ----------------------------------------------------------------

    private get(part: Part): void {
        const a = this.at;
        this.sure = "";
        this.wish = "";
        if (!a) return;
        // OpenAlex is being asked for the map: after that.
        if (this.busy) { this.wish = part; this.draw(); return; }
        this.looked = null;
        this.late = null;
        wvRefsIndexPressed();
        if (this.press(a.R, part === "far" ? a.far : a.papers)) this.moved();
    }
    private go(): void {
        if (this.look) this.look.stop = true;
        else if (this.job) this.job.stop = true;
        else if (this.wish) this.wish = "";
        else if (this.sure === "dois") void this.lookUp();   // ignored: as above
        else if (this.sure) this.get(this.sure);
        else if (this.at && this.at.cost.requests < WV_BR_ASK_FROM) this.get("refs");
        else this.sure = "refs";
        this.draw();
    }

    /** The button, what it costs or how far it is; what came of the last press. */
    private draw(): void {
        const h = this.host, a = this.at;
        if (!h || !a) return;
        const doc = h.ownerDocument, on = wvNetOn("openalex"), runs = !!(this.job || this.look || this.wish), ask = !runs && this.sure;
        if (!h.firstChild) {
            const top = wvHtmlEl(doc, "div", "", undefined, h), b = (act: string, f: () => void): void => {
                const el = wvHtmlEl(doc, "button", "wv-conn-act", undefined, top) as HTMLElement;
                el.dataset.act = act;
                // The second click of a double one would send, or stop, what the first one asked for.
                el.addEventListener("click", (e) => { if ((e as MouseEvent).detail < 2) f(); });
            };
            b("go", () => this.go());
            b("no", () => { this.sure = ""; this.draw(); });
            wvHtmlEl(doc, "span", "wv-conn-refs-say", undefined, top);
            wvHtmlEl(doc, "div", "wv-conn-refs-end", undefined, h).setAttribute("role", "status");
        }
        const go = h.querySelector<HTMLElement>('[data-act="go"]')!, no = h.querySelector<HTMLElement>('[data-act="no"]')!, say = h.querySelector<HTMLElement>(".wv-conn-refs-say")!, end = h.querySelector<HTMLElement>(".wv-conn-refs-end")!;
        const what = runs ? "stop" : ask ? "send" : on && a.cost.papers ? "get" : "", n = ask === "dois" ? this.toLook().length : (ask === "far" || this.wish === "far" ? a.farCost : a.cost).requests, set = (el: HTMLElement, s: string): void => { if (el.textContent !== s) el.textContent = s; };
        set(go, what && wvStr("weavero-conn-refs-go", { what }, null));
        go.title = what === "get" ? wvStr("weavero-conn-refs-go-tip", null, null) : "";
        set(no, wvStr("weavero-conn-refs-go", { what: "cancel" }, null));
        const j = this.job, l = this.look;
        set(say, l ? wvStr("weavero-conn-refs-asking", { from: NAME.crossref, sent: l.sent, all: l.all, about: "no" }, null)
            : runs ? wvStr("weavero-conn-refs-asking", { from: NAME[j ? j.at : "openalex"], sent: j ? j.sent : 0, all: j ? j.all : n, about: "yes" }, null)
            : ask ? wvStr("weavero-conn-refs-many", { count: n, to: ask === "dois" ? ask : "refs" }, null)
            : what ? wvStr("weavero-conn-refs-cost", { papers: a.cost.papers, count: n }, null)
            : on ? "" : wvStr("weavero-conn-refs-off", null, null));
        wvSetBoolAttr(go, "hidden", !what);
        wvSetBoolAttr(no, "hidden", !ask);
        const said = runs ? "" : this.ended(a.R.item);
        set(end, said);
        wvSetBoolAttr(end, "hidden", !said);
        wvSetBoolAttr(go.parentElement!, "hidden", !what && !say.textContent);
        wvSetBoolAttr(h, "data-empty", !what && !say.textContent && !said);
    }
    private ended(item: number): string {
        const d = this.looked, l = this.last;
        if (this.late && this.late.item === item) return wvStr(UNWRITTEN[this.late.why], null, null);
        if (d && d.item === item) return [wvStr("weavero-conn-refs-dois-end", { count: d.got, all: d.all }, null), d.failed ? wvStr("weavero-conn-refs-end", { end: "failed" }, null) : ""].filter((s) => !!s).join(" ");
        if (!l || l.item !== item) return "";
        const from = (Object.keys(NAME) as WvOlFrom[]).filter((k) => l.got[k]), n = from.reduce((s, k) => s + l.got[k], 0);
        return [wvStr("weavero-conn-refs-got", { count: n, by: from.map((k) => NAME[k] + " " + l.got[k]).join(", ") }, null), l.end ? wvStr("weavero-conn-refs-end", { end: l.end }, null) : ""].filter((s) => !!s).join(" ");
    }

    // ---- papers without a DOI ---------------------------------------------------------

    /** Those Crossref can be asked about, and was not yet. */
    private toLook(): Array<{ it: Zotero.Item; text: string }> {
        const a = this.at, out: Array<{ it: Zotero.Item; text: string }> = [];
        if (a) for (const i of a.papers) {
            if (this.group(a.R, i, this.facts(a.R, i)) !== "nodoi") continue;
            const it = this.own(a.R, i), text = it ? queryOf(it) : "";
            if (it && text) out.push({ it, text });
        }
        return out;
    }
    private async lookUp(): Promise<void> {
        const a = this.at, todo = this.toLook();
        this.sure = "";
        if (!a || this.busy || !todo.length) { this.draw(); return; }
        const me = this.look = { sent: 0, all: todo.length, stop: false }, off = (): boolean => me.stop || !this.live();
        let got = 0, failed = false;
        this.busy = true;
        this.last = null;
        this.late = null;
        this.moved();
        try {
            for (const { it, text } of todo) {
                if (off()) break;
                me.sent++;
                this.draw();
                const r = await this.Q._wvRefsCrossrefDoi(text, null, { off, as: printedOf(it, text) });
                if (off()) break;
                if (r.error) { failed = true; break; }
                this.found.set(it.id, { text, doi: r.doi, said: r.said || "", doubt: !!r.doubt });
                if (r.doi) got++;
            }
        }
        catch (e) { failed = true; Zotero.logError(e as Error); }
        finally {
            this.busy = false;
            this.look = null;
            this.looked = { item: a.R.item, got, all: me.sent, failed };
            if (this.live()) this.moved();
        }
    }
}
