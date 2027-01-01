// Module: the facts of the Library Overview's page (MJT 2026-12-29 23:13, "fixed facts in the top left pane"): what the library or the collection is,
// before anything is chosen (lib/libover-facts.ts). Groups that fold, or one line over the filters. What is blue selects a paper or opens a place; a
// topic alone, what was being collected in a month of many papers (lib/libover-words.ts), takes its papers (MJT 2026-12-30 23:41, of the block that
// stood beside the years: "I still like the data shown. Why not in the left pane?"). What the four queries say (libover-fread.ts) comes once they are done, all at once; the rest is there with the page.
//
// Drawn again for another library, another reading, another width: never for a choice.

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvLoFacts, wvLoHalf } from "../lib/libover-facts";
import type { WvLoFacts, WvLoRead } from "../lib/libover-facts";
import { WV_LO_CARDS } from "../lib/libover-types";
import type { WvLoBase, WvLoCard, WvLoCtx, WvLoScope } from "../lib/libover-types";
import { wvLoLoud, wvLoTopics, wvLoTopicsShown } from "../lib/libover-words";
import type { WvLoTopic, WvLoWord } from "../lib/libover-words";
import { wvLivePlugin } from "../lib/live";
import type { WvPf } from "../lib/page-frame";
import { wvLoFilled } from "./libover-lists";
import { wvLoDay } from "./libover-papers";
import { wvLoSameScope, wvLoScopeName } from "./libover-scope";

const say = (id: string, args: Record<string, unknown> | null = null): string => wvStr("weavero-lo-" + id, args, null);
const num = (n: number): string => n.toLocaleString(Zotero.locale || undefined);
/** A message with a number: `n` for the plural, `t` as it is written. */
const many = (id: string, n: number, more: Record<string, unknown> = {}): string => say(id, { n, t: num(n), ...more });
const DOT = " · ", SKIN = "chrome://zotero/skin/";

/** Where a click leads: a paper, by its first item; the papers of a topic; those that lack something; Zotero's Retracted Items; the Researchers page. */
export type WvLoFactGo = { paper: number } | { topic: WvLoWord } | "todo" | "retracted" | "people";
interface Host { open(on: boolean): void; redraw(): void; card(k: WvLoCard, open: boolean): void; go(to: WvLoFactGo): void;
    /** The bar of that year added is lit while a topic of it is pointed at or has the keys; 0: none. */
    light(year: number): void }
/** `text`, with `main` in it as what the fact is; `whole`: what does not fit after `main` goes, rather than be cut; `end`: at the end of the line; `link`: after it, or, with `first`, before it and as wide as there is room. */
interface Fact { whole?: boolean; k: string; label: string; text: string; main?: string; end?: string; tip?: string; link?: { text: string; tip: string; to: WvLoFactGo; first?: boolean } }

export const WV_LO_FACTS_CSS = `
.wv-lo-facts { box-sizing: border-box; display: flex; flex-direction: column; gap: 8px; overflow: hidden auto; padding: 8px 2px 12px 14px; }
.wv-lo-facts:-moz-locale-dir(rtl) { padding: 8px 14px 12px 2px; }
.wv-pf[data-wv-pf-facts="pane"] > .wv-lo-over { padding-inline-start: 4px; }
.wv-lo-fhead { flex: none; display: flex; align-items: center; gap: 8px; box-sizing: border-box; height: 2em; min-width: 0; overflow: hidden; color: var(--fill-secondary); white-space: nowrap; }
.wv-lo-fhead > b { flex: none; font-weight: 600; color: var(--fill-primary); }
.wv-lo-fsaid { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.wv-lo-facts button, button.wv-lo-fline { appearance: none; min-height: 0; margin: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: start; cursor: default; }
.wv-lo-ficon { flex: none; display: block; width: 24px; height: 24px; border-radius: 5px; background: url("${SKIN}20/universal/sidebar.svg") center / 20px 20px no-repeat; -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity; fill: currentColor; stroke: currentColor; }
.wv-lo-facts button.wv-lo-ficon { margin-inline-start: -4px; background: url("${SKIN}20/universal/sidebar.svg") center / 20px 20px no-repeat; }
.wv-lo-ficon:-moz-locale-dir(rtl) { transform: scaleX(-1); }
.wv-lo-facts button.wv-lo-ficon:hover { background-color: var(--fill-quinary); }
.wv-lo-facts button.wv-lo-ficon:active { background-color: var(--fill-quarternary); }
/* Folded: the line is the button (libover-plan.ts knows how high it is). */
.wv-lo-fline.wv-lo-fline { display: flex; width: calc(100% + 4px); margin: 0 0 4px -4px; border-radius: 5px; color: var(--fill-secondary); }
.wv-lo-fline.wv-lo-fline:-moz-locale-dir(rtl) { margin: 0 -4px 4px 0; }
.wv-lo-fbox[hidden] { display: none; }
button.wv-lo-fline:hover { background: var(--fill-quinary); }
button.wv-lo-fline:active { background: var(--fill-quarternary); }
.wv-lo-fcard { flex: none; box-sizing: border-box; min-width: 0; padding: 5px 10px 6px; border: 1px solid var(--fill-quinary); border-radius: 8px; }
.wv-lo-facts button.wv-lo-fname { display: flex; align-items: center; gap: 6px; width: 100%; height: 1.85em; border-radius: 4px; font-weight: 600; white-space: nowrap; }
.wv-lo-fname > span { flex: none; font-size: 1.15em; }
.wv-lo-fname > small { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; font-size: 1em; font-weight: 400; color: var(--fill-secondary); }
.wv-lo-fname::before { content: ""; flex: none; width: 12px; height: 12px; background: url("${SKIN}16/universal/chevron-12.svg") center / 12px 12px no-repeat; -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity; fill: var(--fill-secondary); stroke: var(--fill-secondary); }
.wv-lo-fname[aria-expanded="false"]::before { transform: rotate(-90deg); }
.wv-lo-fname[aria-expanded="false"]:-moz-locale-dir(rtl)::before { transform: rotate(90deg); }
.wv-lo-frows { display: grid; grid-template-columns: fit-content(45%) minmax(0, 1fr); gap: 1px 12px; align-items: baseline; }
.wv-lo-frows > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; color: var(--fill-secondary); white-space: nowrap; }
.wv-lo-frows > div { display: flex; min-width: 0; color: var(--fill-secondary); white-space: nowrap; }
.wv-lo-fval { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
.wv-lo-fval > b { font-weight: 400; color: var(--fill-primary); }
.wv-lo-fsep { flex: none; white-space: pre; }
.wv-lo-facts button.wv-lo-flink { flex: none; border-radius: 3px; color: var(--wv-link-http, var(--accent-blue, LinkText)); }
.wv-lo-facts button.wv-lo-flink:hover { text-decoration: underline; }
.wv-lo-facts button.wv-lo-flink[data-wv-lo-first] { flex: 0 1 auto; min-width: 3em; overflow: hidden; text-overflow: ellipsis; }
.wv-lo-frows [data-wv-lo-first] + .wv-lo-fval { flex: none; max-width: 65%; margin-inline-start: auto; padding-inline-start: 5px; }
.wv-lo-frows .wv-lo-fval[data-wv-lo-first] { flex: none; }
.wv-lo-frows .wv-lo-fval[data-wv-lo-first] + .wv-lo-fval { flex: 0 1 auto; max-width: none; }
`;

const kept: WeakMap<WvLoBase, WvLoFacts> = new WeakMap();
/** The facts of what the page is on, counted once. */
export function wvLoFactsOf(c: WvLoCtx): WvLoFacts {
    let f = kept.get(c.base);
    if (!f) kept.set(c.base, f = wvLoFacts(c.ix, c.base, wvLoFilled(c), new Date().getFullYear()));
    return f;
}
const monthText = (m: number): string => new Date(Math.floor(m / 100), (m % 100) - 1, 1).toLocaleDateString(Zotero.locale || undefined, { month: "long", year: "numeric" });
const span = (f: WvLoFacts): string => (f.from === f.to ? String(f.from) : f.from + "–" + f.to);
const peopleOn = (): boolean => { const P = wvLivePlugin() as unknown as { _wvPeopleOn(): boolean } | null; return !!P && P._wvPeopleOn(); };

/** The loud months of a place, counted once: a pass over the days, no title read. */
const louds: WeakMap<WvLoBase, number[]> = new WeakMap();
function loudOf(c: WvLoCtx): number[] {
    let l = louds.get(c.base);
    if (!l) louds.set(c.base, l = wvLoLoud(c.ix, c.base));
    return l;
}
const topicsOf = (c: WvLoCtx): WvLoTopic[] => wvLoTopics(c.words, c.read, loudOf(c));
const monthShort = (m: number): string => new Date(Math.floor(m / 100), (m % 100) - 1, 1).toLocaleDateString(Zotero.locale || undefined, { month: "short", year: "numeric" });
/** The rows of the groups; what says nothing here has none. What is still being read has its place, empty, so that nothing moves when it comes. */
function facts(c: WvLoCtx, r: WvLoRead | null): Record<WvLoCard, Fact[]> {
    const f = wvLoFactsOf(c), { ix, base } = c, coll = !!base.scope.coll, name = wvLoScopeName({ lib: base.scope.lib }), out: Record<WvLoCard, Fact[]> = { papers: [], contents: [], marks: [], topics: [] };
    const add = (to: WvLoCard, k: string, label: string, main: string, rest = "", tip = "", link?: Fact["link"]): void => { out[to].push({ k, label, main, text: rest.includes(main) ? rest : main + (rest && DOT + rest), tip, link }); };
    add("papers", "items", say("fact-items"), num(f.items), f.copies ? many("fact-copies", f.copies) : "", [say("fact-items-tip"), f.copies ? say("fact-copies-tip") : ""].filter(Boolean).join("\n"));
    if (f.to) { add("papers", "years", say("published"), span(f), wvLoHalf(f) ? say("fact-half", { year: String(f.half) }) : "", say("fact-half-tip", { year: String(f.half) })); out.papers[out.papers.length - 1].whole = true; }
    if (f.last) add("papers", "added", say("added"), f.first === f.last ? wvLoDay(f.first) : wvLoDay(f.first) + " – " + wvLoDay(f.last));
    if (f.last) add("papers", "now", say("fact-in", { year: String(f.year) }), num(f.now), many("fact-now", f.now, { past: num(f.past), before: String(f.year - 1) }));
    if (r) {
        const lack = r.pdfs - r.known, more = lack > 0 ? many("fact-no-pages", lack) : "";
        if (r.known) add("papers", "pdf", say("fact-pdf"), num(r.pages), say("fact-pages", { n: r.pages, t: num(r.pages), files: r.known, f: num(r.known) }), more);
        else if (r.pdfs) add("papers", "pdf", say("fact-pdf"), num(r.pdfs), many("fact-files", r.pdfs), more);
        add("papers", "ann", say("fact-ann"), num(r.marks), r.marks ? say("fact-on", { t: num(r.marks), n: r.marked, p: num(r.marked) }) : "");
        if (r.notes) add("papers", "notes", say("fact-notes"), num(r.notes), say("fact-on", { t: num(r.notes), n: r.noted, p: num(r.noted) }));
    }
    else for (const k of ["pdf", "ann", "notes"]) add("papers", k, say("fact-" + k), "");
    if (f.lacking) add("papers", "lacking", say("fact-lacking"), num(f.lacking), many("fact-papers", f.lacking), say("fact-lacking-tip"), { text: say("fact-show"), tip: say("fact-lacking-go"), to: "todo" });
    // Zotero's Retracted Items are a library's.
    if (r && r.gone && !coll) add("papers", "gone", say("fact-gone"), num(r.gone), many("fact-papers", r.gone), "", r.goneLib ? { text: say("fact-show"), tip: say("fact-gone-go", { name: Zotero.getString("pane.collections.retracted"), library: wvLoScopeName({ lib: r.goneLib }) }), to: "retracted" } : undefined);
    const known = f.kept && peopleOn(), first = f.top - f.bare;
    if (f.people) add("contents", "people", say("au"), num(f.people), known ? many("fact-kept", f.kept) : "", say("fact-people-tip"), known ? { text: say("fact-open"), tip: say("fact-open-tip"), to: "people" } : undefined);
    if (f.journals) add("contents", "journals", say("jo"), num(f.journals));
    if (f.colls) add("contents", "colls", say("co"), num(f.colls), coll ? many("fact-inside", f.colls) : say("fact-top", { n: num(first) }), [coll && f.top < f.colls ? many("fact-direct", f.top) : "", f.bare ? many(coll ? "fact-bare-coll" : "fact-bare", f.bare) : ""].filter(Boolean).join("\n"));
    if (f.tags) add("contents", "tags", say("tag"), num(f.tags), many("fact-own", f.own === null ? f.tags : f.own), say("fact-tags-tip") + (f.own === null ? "\n" + say("tags-hidden") : ""));
    if (f.cites) add("contents", "cites", say("fact-cites"), num(f.cites), many(coll ? "fact-cites-coll" : "fact-cites-lib", f.cites), coll ? say("fact-cites-tip", { library: name }) : "");
    const paper = (k: string, label: string, p: number, value: string, tip = ""): void => { if (p >= 0) out.marks.push({ k, label, text: value, tip, link: { text: ix.title[p] || say("no-title"), tip: (ix.title[p] || say("no-title")) + "\n" + say("fact-pick"), to: { paper: ix.ids[p][0] }, first: true } }); };
    if (f.oldest >= 0) paper("oldest", say("fact-oldest"), f.oldest, String(ix.year[f.oldest]));
    paper("cited", say("fact-cited"), f.cited, many("fact-times", f.citedN), say("fact-cited-tip", { library: name }));
    if (r) paper("most", say("fact-most"), r.most, many("fact-n-ann", r.mostN));
    else add("marks", "most", say("fact-most"), "");
    if (f.newest >= 0) paper("newest", say("fact-newest"), f.newest, wvLoDay(f.last));
    if (f.month) out.marks.push({ k: "month", label: say("fact-month"), text: monthText(f.month), main: monthText(f.month), end: many("fact-month-n", f.monthN) });
    for (const { month, word: w } of topicsOf(c)) {
        const tip = w ? say("word-tip", { word: w.text, month: monthText(month), n: w.n, all: w.all, year: String(Math.floor(month / 100)) }) : "";
        out.topics.push({ k: "topic " + month, label: monthShort(month), text: w ? num(w.n) : "", tip, link: w ? { text: w.text, tip, to: { topic: w }, first: true } : undefined });
    }
    return out;
}
/** Folded into one line: the first of these that fit. */
function pieces(c: WvLoCtx, r: WvLoRead | null): string[] {
    const f = wvLoFactsOf(c), n = (id: string, v: number | null | undefined): string => (v ? many(id, v) : "");
    return [many("fact-l-items", f.items), f.to ? say("fact-l-years", { years: span(f) }) : "", f.now ? many("fact-l-now", f.now, { year: String(f.year) }) : "", n("fact-l-lacking", f.lacking), n("fact-l-pages", r && r.pages), n("fact-n-ann", r && r.marks), n("fact-l-people", f.people), n("fact-l-journals", f.journals), n("fact-l-colls", f.colls), f.own === null ? "" : n("fact-l-tags", f.tags)].filter(Boolean);
}

export class WvLoFactsPane {
    /** What it was drawn from. */
    private was: unknown[] = [];
    /** The place whose topics are all shown: the same one read again too. */
    private all: WvLoScope | null = null;
    constructor(private pane: HTMLElement, private host: Host) {}

    private whole(c: WvLoCtx): boolean { return !!this.all && wvLoSameScope(this.all, c.base.scope); }
    clear(): void { this.host.light(0); this.was = []; this.pane.textContent = ""; }

    /** `line`: the box the folded facts have over the filters. */
    draw(c: WvLoCtx, f: WvPf, line: HTMLElement, r: WvLoRead | null): void {
        const open = f.facts === "pane", at = open ? this.pane : line, now = [c.base, r, open, f.can, c.look.facts.cards, c.words, c.read || !loudOf(c).length, this.whole(c), at.clientWidth, open ? at.clientHeight : 0, at.ownerDocument.defaultView?.getComputedStyle(at).fontSize, peopleOn()];
        if (now.every((x, i) => x === this.was[i]) && now.length === this.was.length) return;
        this.was = now;
        const keys = at.contains(at.ownerDocument.activeElement) ? (at.ownerDocument.activeElement as HTMLElement).dataset.wvLoAt || "" : "", top = at.scrollTop;
        // A topic under the pointer goes without a word to the chart.
        this.host.light(0);
        at.textContent = "";
        if (open) this.cards(c, r); else this.line(c, f, line, r);
        at.scrollTop = top;
        if (keys) at.querySelector<HTMLElement>('[data-wv-lo-at="' + keys + '"]')?.focus({ preventScroll: true });
    }

    /** The words of the head: whole where there is room, else without their end. */
    private said(c: WvLoCtx, into: HTMLElement): void {
        const s = c.base.scope, of = s.coll ? (s.sub || !c.base.shelves.length ? "coll" : "own") : s.lib ? "lib" : "all";
        into.textContent = into.title = say("facts-" + of);
        if (into.scrollWidth > into.clientWidth) into.textContent = say("facts-" + of + "-short");
    }
    private cards(c: WvLoCtx, r: WvLoRead | null): void {
        const { doc, look } = c, el = (tag: string, cls: string, text: string | undefined, into: Element): HTMLElement => wvHtmlEl(doc, tag, cls, text, into) as HTMLElement;
        const head = el("div", "wv-lo-fhead", undefined, this.pane), hide = el("button", "wv-lo-ficon", undefined, head), all = facts(c, r), f = wvLoFactsOf(c);
        hide.title = say("facts-hide");
        hide.setAttribute("aria-label", hide.title);
        hide.setAttribute("aria-expanded", "true");
        hide.dataset.wvLoAt = "facts";
        hide.addEventListener("click", () => this.host.open(false));
        el("b", "", say("facts"), head);
        this.said(c, el("span", "wv-lo-fsaid", undefined, head));
        const sum: Record<WvLoCard, string> = { papers: [f.to ? span(f) : "", r && r.pages ? many("fact-l-pages", r.pages) : ""].filter(Boolean).join(", "), contents: say("facts-contents-sum"), marks: say("facts-marks-sum"), topics: topicsOf(c).slice(0, 3).map((t) => (t.word ? t.word.text : "")).filter(Boolean).join(", ") };
        let fit: ((n: number) => void) | null = null;
        const boxes = WV_LO_CARDS.filter((k) => all[k].length).map((k) => {
            const card = el("section", "wv-lo-fcard", undefined, this.pane), name = el("button", "wv-lo-fname", undefined, card), rows = el("div", "wv-lo-frows", undefined, card), title = say("facts-" + k);
            card.dataset.wvLoCard = k;
            card.setAttribute("aria-label", title);
            el("span", "", title, name);
            name.dataset.wvLoAt = "card " + k;
            if (k === "topics") name.title = say("facts-topics-tip");
            const set = (on: boolean): void => {
                name.setAttribute("aria-expanded", String(on));
                rows.style.display = on ? "" : "none";
                name.querySelector("small")?.remove();
                if (!on) el("small", "", sum[k], name).title = sum[k];
            };
            name.addEventListener("click", () => this.host.card(k, name.getAttribute("aria-expanded") !== "true"));
            if (k === "topics") fit = this.topics(c, all[k], rows, el); else for (const x of all[k]) this.row(x, rows, el);
            set(look.facts.cards[k] !== false);
            return { k, set };
        });
        // A low pane keeps every heading in sight: the last groups wait as their heading, unless the user opened them.
        // With topics the contents wait first (each list has its number at its head), then there are fewer topics.
        const over = (): number => Math.max(0, this.pane.scrollHeight - this.pane.clientHeight - 1), shorter = (): void => {
            const line = fit && over() ? this.pane.querySelector<HTMLElement>('[data-wv-lo-card="topics"] [data-wv-lo-fact]') : null, h = line ? line.getBoundingClientRect().height + 1 : 0;
            if (fit && h > 1) fit(wvLoTopicsShown(all.topics.length, Math.ceil(over() / h)));
        };
        // "+N" has its words, and so its height, before anything is measured.
        if (fit) (fit as (n: number) => void)(wvLoTopicsShown(all.topics.length, 0));
        for (const k of fit ? ["contents", "marks", "topics"] as const : ["marks", "contents"] as const) {
            if (over() && look.facts.cards[k] === undefined) boxes.find((b) => b.k === k)?.set(false);
            if (fit && k !== "topics") { (fit as (n: number) => void)(wvLoTopicsShown(all.topics.length, 0)); shorter(); }
        }
        if (fit && this.whole(c)) (fit as (n: number) => void)(Infinity);
        // Measured once all the labels are there: the longest one makes the column.
        for (const v of Array.from(this.pane.querySelectorAll<HTMLElement>("[data-wv-lo-whole]"))) { const b = v.querySelector("b"); if (b && v.scrollWidth > v.clientWidth) v.replaceChildren(b); }
    }
    /** The topics, the newest first: eight of them, then "+N" for all of them in place. What is given back shows `n` of them. */
    private topics(c: WvLoCtx, l: Fact[], rows: HTMLElement, el: (tag: string, cls: string, text: string | undefined, into: Element) => HTMLElement): (n: number) => void {
        const lines = (this.whole(c) ? l : l.slice(0, wvLoTopicsShown(l.length, 0))).map((x) => { this.row(x, rows, el); return [rows.children[rows.children.length - 2], rows.lastElementChild] as HTMLElement[]; });
        const foot = [el("span", "", "", rows), el("div", "", undefined, rows)], more = el("button", "wv-lo-flink", "", foot[1]);
        more.dataset.wvLoAt = "topics more";
        more.addEventListener("click", () => {
            const whole = this.whole(c), first = lines.filter((x) => x[0].style.display !== "none").length, had = this.pane.contains(this.pane.ownerDocument.activeElement);
            this.all = whole ? null : c.base.scope;
            this.host.redraw();
            // The keys go on with the first topic that was not there; back, they are on the button, from a topic that is gone too.
            const to = !whole ? l[first] && "fact " + l[first].k : had ? "topics more" : "";
            if (to) this.pane.querySelector<HTMLElement>('[data-wv-lo-at="' + to + '"]')?.focus();
        });
        return (n) => {
            const shown = Math.min(l.length, n), whole = shown === l.length;
            lines.forEach((x, i) => { for (const e of x) e.style.display = i < shown ? "" : "none"; });
            for (const e of foot) e.style.display = whole && (l.length === wvLoTopicsShown(l.length, Infinity) || !this.whole(c)) ? "none" : "";
            more.textContent = !c.read ? "\u00a0" : whole ? say("topics-fewer") : say("more", { n: l.length - shown });
            more.style.visibility = c.read ? "" : "hidden";
        };
    }
    private row(x: Fact, rows: HTMLElement, el: (tag: string, cls: string, text: string | undefined, into: Element) => HTMLElement): void {
        const label = el("span", "", x.label, rows), box = el("div", "", undefined, rows), { link } = x;
        label.title = x.label;
        box.dataset.wvLoFact = x.k;
        const go = (): void => {
            if (!link) return;
            const b = el("button", "wv-lo-flink", link.text, box);
            b.title = link.tip;
            b.dataset.wvLoAt = "fact " + x.k;
            if (link.first) b.dataset.wvLoFirst = "1";
            b.setAttribute("aria-label", x.label + ": " + link.text);
            b.addEventListener("click", () => this.host.go(link.to));
            if (typeof link.to !== "object" || !("topic" in link.to)) return;
            const y = Math.floor(link.to.topic.month / 100);
            b.dataset.wvLoYear = String(y);
            for (const ev of ["pointerenter", "focus"]) b.addEventListener(ev, () => this.host.light(y));
            // The pointer gone, the one that has the keys is lit again; the keys gone, the one pointed at.
            const lit = (e: Element | null | undefined): void => this.host.light(e && this.pane.contains(e) ? Number((e as HTMLElement).dataset.wvLoYear) || 0 : 0);
            b.addEventListener("pointerleave", () => lit(b.ownerDocument.activeElement));
            b.addEventListener("blur", () => lit(this.pane.querySelector("[data-wv-lo-year]:hover")));
        };
        if (link && link.first) go();
        const v = el("span", "wv-lo-fval", undefined, box), i = x.main ? x.text.indexOf(x.main) : -1;
        if (x.main && i >= 0) { v.append(x.text.slice(0, i)); el("b", "", x.main, v); v.append(x.text.slice(i + x.main.length)); }
        else v.textContent = x.text;
        if (x.whole) v.dataset.wvLoWhole = "1";
        v.title = [x.text, x.tip].filter(Boolean).join("\n");
        if (x.end) { v.dataset.wvLoFirst = "1"; el("span", "wv-lo-fval", x.end, box).title = x.end; }
        if (link && !link.first) { el("span", "wv-lo-fsep", DOT, box); go(); }
    }
    private line(c: WvLoCtx, f: WvPf, line: HTMLElement, r: WvLoRead | null): void {
        const { doc } = c, l = pieces(c, r), b = wvHtmlEl(doc, f.can ? "button" : "div", "wv-lo-fhead wv-lo-fline", undefined, line) as HTMLElement;
        wvHtmlEl(doc, "span", "wv-lo-ficon", undefined, b);
        wvHtmlEl(doc, "b", "", say("facts"), b);
        const s = wvHtmlEl(doc, "span", "wv-lo-fsaid", undefined, b) as HTMLElement;
        for (let n = l.length; n > 0; n--) { s.textContent = l.slice(0, n).join(DOT) + (n < l.length ? DOT + "…" : ""); if (s.scrollWidth <= s.clientWidth) break; }
        b.title = (f.can ? say("facts-show") + "\n" : "") + l.join("\n");
        if (!f.can) return;
        b.setAttribute("aria-expanded", "false");
        b.dataset.wvLoAt = "facts";
        b.addEventListener("click", () => this.host.open(true));
    }
}
