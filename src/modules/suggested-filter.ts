// Module: the funnel of the Suggested tab (suggested-view.ts): by year, journal, author, and by how many of the user's papers cite
// the suggestion. The Connections window's own (connections-filter.ts WvConnFilterBar), with its field, its buttons and its
// numbers left out: the tab has its own (suggested-head.ts). The reasons' buttons are apart, at the top of the tab
// (suggested-reasons.ts); what they choose is a part of the choice kept here. What passes is lib/conn-filter.ts's.
//
// Authors and journals are known of the works OpenAlex gave; an entry of a reference list has its year and who cites it.

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvStepClock } from "../lib/ref-citedby";
import type { WvCbSteps } from "../lib/ref-citedby";
import { wvCfFunnelOn, wvCfNone, wvCfSig, wvCfTallySteps, wvCfTest, wvCfYearOf } from "../lib/conn-filter";
import type { WvCfFact, WvCfState, WvCfTally } from "../lib/conn-filter";
import { wvScopeOn } from "../lib/scope-chip";
import type { WvScopeState } from "../lib/scope-chip";
import { wvSgReasons } from "../lib/suggest";
import type { WvSgReason, WvSgRow } from "../lib/suggest";
import { WV_CONN_FILTER_CSS, WvConnFilterBar, wvConnFact } from "./connections-filter";
import type { WvConnNames } from "./connections-filter";
import { wvChosenOf } from "./chosen-line";
import type { WvChosen } from "./chosen-line";
import { wvSgReasonName } from "./suggested-reasons";

export const WV_SG_FILTER_CSS = `${WV_CONN_FILTER_CSS}
.wv-sg-funnel { flex: none; display: flex; }
.wv-sg-funnel > .wv-conn-filter { height: 28px; padding: 0; gap: 0; border: 0; }
.wv-sg-funnel > .wv-conn-filter > :is(.wv-conn-find, .wv-conn-find-open, .wv-scope-counts, .wv-conn-said) { display: none; }
`;

type Acts = {
    /** Another choice. */
    changed: () => void;
    /** Its popup is open, and wants its numbers (`draw`). */
    opened: () => void;
    /** Runs it a slice at a time; null: stopped. */
    count: (g: WvCbSteps<WvCfTally>, me: { stop: boolean }) => Promise<WvCfTally | null>;
};

export class WvSgFunnel {
    readonly host: HTMLElement;
    private st: WvCfState = wvCfNone();
    private bar: WvConnFilterBar;
    private set: (st: WvCfState) => void;
    private names: WvConnNames = new Map();
    private facts: WeakMap<WvSgRow, WvCfFact> = new WeakMap();

    /** What the popup lists, counted once for the rows `of`, whatever is chosen. */
    private tally: { of: WvSgRow[]; n: number; t: WvCfTally } | null = null;
    private counting: { of: WvSgRow[]; n: number; stop: boolean } | null = null;

    constructor(doc: Document, tag: string, private acts: Acts) {
        this.host = wvHtmlEl(doc, "div", "wv-sg-funnel") as HTMLElement;
        const set = this.set = (st: WvCfState): void => { if (wvCfSig(st) === this.sig) return; this.st = st; acts.changed(); };
        this.bar = new WvConnFilterBar(this.host, {
            set, tiles: () => {}, look: acts.opened,
            clear: () => { set(wvCfNone()); this.host.querySelector<HTMLElement>(".wv-conn-funnel")?.focus({ preventScroll: true }); },
        }, tag);
    }
    get on(): boolean { return wvCfFunnelOn(this.st) || wvScopeOn(this.st.kinds); }
    get popped(): boolean { return this.bar.popped; }
    get sig(): string { return wvCfSig(this.st); }
    /** What is chosen: for the same page in another window. */
    get state(): WvCfState { return this.st; }

    /** The reasons chosen and hidden. */
    get kinds(): WvScopeState { return this.st.kinds; }
    reasons(kinds: WvScopeState): void { this.set({ ...this.st, kinds }); }

    /** What is chosen, one by one, for the line that says it: the reasons first. */
    chosen(): WvChosen[] {
        const doc = this.host.ownerDocument, less = (l: string[], k: string): string[] => l.filter((x) => x !== k);
        const why = ([[this.st.kinds.inc, false], [this.st.kinds.exc, true]] as const).flatMap(([l, out]) => l.map((k): WvChosen => ({ key: "why " + k, name: wvSgReasonName(k as WvSgReason), out, drop: () => this.reasons({ inc: less(this.st.kinds.inc, k), exc: less(this.st.kinds.exc, k) }) })));
        return why.concat(wvChosenOf(doc, this.st, (p) => (p.part === "least" ? wvStr("weavero-conn-filter-group", { group: "least" }, null).replace("…", Number(p.key).toLocaleString()) : this.names.get(p.part + ":" + p.key) || ""), (next) => this.set(next(this.st)))
            .map((x) => (x.key.startsWith("least ") ? { ...x, draw: (at: HTMLElement): void => { at.textContent = "≥ " + Number(x.key.slice(6)).toLocaleString(); } } : x)));
    }

    /** The rows that pass. */
    keep(rows: WvSgRow[]): WvSgRow[] { const passes = wvCfTest(this.st); return rows.filter((r) => passes(this.fact(r))); }

    private fact(r: WvSgRow): WvCfFact {
        let f = this.facts.get(r);
        if (f) return f;
        f = r.work ? wvConnFact(null as never, { kind: "citing", key: r.key, ids: [], year: r.year, tip: "", dot: "ring", unsure: false, raw: { co: r.work } } as never, this.names)
            : { paper: "", kinds: [], hay: "", year: wvCfYearOf(r.year), cites: undefined, of: {} };
        f.paper = r.key;
        f.kinds = wvSgReasons(r);
        f.cites = r.cited.length || undefined;
        this.facts.set(r, f);
        return f;
    }
    /** The facts of `rows`, in slices, before they are asked all at once. */
    *steps(rows: WvSgRow[]): WvCbSteps<true> {
        const clk = wvStepClock();
        for (const r of rows) { if (clk.due()) { yield; clk.resumed(); } this.fact(r); }
        return true;
    }

    /** `rows`: those it chooses among, `of` them without those just set aside; `shown`: how many pass. */
    draw(of: WvSgRow[], rows: WvSgRow[], shown: number): void {
        const now = (): void => {
            this.bar.draw({ st: this.st, kinds: [], tiles: { counts: { pdf: 0, nopdf: 0, web: 0, away: 0 }, st: { inc: [], exc: [] } }, tally: this.tally?.t, groups: ["journal", "author", "least"], names: this.names, on: wvCfFunnelOn(this.st), waits: false, shown, total: rows.length });
        };
        this.redraw = now;
        now();
        const same = (x: { of: WvSgRow[]; n: number } | null): boolean => !!x && x.of === of && x.n === rows.length;
        if (!this.popped || same(this.tally) || same(this.counting)) return;
        this.halt();
        const me = this.counting = { of, n: rows.length, stop: false }, fact = (r: WvSgRow): WvCfFact => this.fact(r);
        const facts = function* (): Iterable<WvCfFact> { for (const r of rows) yield fact(r); };
        void this.acts.count(wvCfTallySteps(facts()), me).then((t) => {
            if (this.counting === me) this.counting = null;
            if (!t || me.stop) return;
            this.tally = { of, n: me.n, t };
            this.redraw();
        }).catch((e) => { if (this.counting === me) this.counting = null; Zotero.logError(e); });
    }
    private redraw: () => void = () => {};
    private halt(): void { if (this.counting) this.counting.stop = true; this.counting = null; }
    /** In the place of an empty list: nothing passes. */
    emptyInto(box: Element, clear: () => void): void {
        const doc = box.ownerDocument;
        wvHtmlEl(doc, "div", "", wvStr("weavero-conn-filter-none", null, null), box);
        const b = wvHtmlEl(doc, "button", "wv-sg-act", wvStr("weavero-people-filter-clear-all", null, null), box) as HTMLElement;
        b.addEventListener("click", clear);
    }
    close(): void { this.halt(); this.bar.close(false); }
    /** Nothing chosen, of the same set. */
    none(): void { this.st = wvCfNone(); }
    /** Another set: nothing of the last one's choice. */
    reset(): void { this.close(); this.st = wvCfNone(); this.names.clear(); this.facts = new WeakMap(); this.tally = null; }
    /** The page of another window: its choice, among rows that are counted anew. */
    take(st: WvCfState): void { this.reset(); this.st = st; }
    stop(): void { this.halt(); this.bar.away(); }
}
