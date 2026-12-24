// Researchers: the facts whose sources differ (srcdis140): what a fact's own row says of it, and the page's tab where one
// decides. MJT 2026-12-22 15:02 and 16:40, framing the card at the head of a researcher's page: "I do not understand why
// Sources disagree is a title here?"; 16:43: "Or even better, in a tab on the right pane?", "So that it is shown only when
// the number on the tab says that something need to be checked."; 16:49: "The pane is only for deciding when sources
// disagree; The complete sources info still stays in a separate page for now."
//   - The tab (people-ptabs.ts draws the row), "Sources disagree" as the left pane's list: each fact with its values, their
//     sources and days, "Use This" on each. The profile stays in view beside it, where the fact changes as one is chosen.
//     Its number is that of the facts left to decide; without one there is no tab.
//   - Nothing moves under the pointer: a fact decided keeps its lines, the value kept says so and has Undo where its button
//     was; the last one decided, the tab stays and says that nothing is left. All that goes when the user leaves it (another
//     tab, another researcher, the list).
//   - A fact's row keeps the value shown and, at its end, a small quiet mark: "2 values" ("1 new" for a fact that takes
//     several), its tooltip each value with its sources; a click, or Enter, opens the tab at that fact. In the details
//     pane, which has no tabs, it opens the values in place, under the row; Escape, or a second click, closes them.
//   - Several values true at the same time (two institutions) are no disagreement: "2 more", in place in both.
//   - The edit mode has the values on screen with their own buttons: its mark only says it.
// What counts as what: lib/people-record.ts wvPpDiffer.
import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl } from "../lib/dom";
import { wvPrErrText } from "../lib/prefs-reset";
import { WvPpConflictValue, WvPpConflictWords, wvPpConflictOf, wvPpMoreOf, wvPpYearsBeside, wvPpYearsMean } from "../lib/people-list";
import { WvSfSel, wvSfConflicts } from "../lib/people-srcfilter";
import { WV_PP_FACTS_LIVE, WvPpLine, WvPpRecord, WvPpRef, wvPpFact, wvPpFactBack, wvPpFactLines, wvPpLiveLines, wvPpSame, wvPpShown } from "../lib/people-record";
import { WvPpUtab } from "../lib/people-ptab";
import type { WvPpScholarWas } from "./people-scholar";
import { wvPpAndList, wvPpFromTipEach, wvPpFromTipFor } from "./people-srctip";

/** What this file calls on the plugin. */
interface ValuesHost {
    _wvPeopleDisagreeWords(): WvPpConflictWords;
    _wvPeopleFactAct(win: Window, id: string, fact: string, value: string, act: string, ref?: WvPpRef): Promise<void>;
    _wvPeopleRootOf(win: Window): HTMLElement | null;
    _wvPeopleUtabOnce(win: Window, id: string, tab: WvPpUtab): void;
    _wvPeopleUtabDraw(win: Window): void;
    _wvPeopleSourcesOpen(win: Window, id: string): void;
    _wvPeopleGetRec(id: string | null): WvPpRecord | null;
    _wvPeopleSave(recs: WvPpRecord[]): Promise<void>;
    _wvPeopleSrcfOf(win: Window, id: string): WvSfSel | null;
    _wvPeopleScholarWas(id: string): Promise<WvPpScholarWas>;
    _wvPeopleScholarUndo(id: string, was: WvPpScholarWas): Promise<void>;
}
type ValuesLive = ValuesHost & _PeopleValuesMixin;
const live = (): ValuesLive | null => wvLivePlugin() as ValuesLive | null;

/** The facts open in each window, of one researcher at a time: a redraw keeps them, another researcher starts closed. */
const opened = new WeakMap<Window, { rec: string; facts: Set<string> }>();

/** The fact each window's tab was just opened at: marked again when the page is drawn once more meanwhile, as at its opening. */
const came = new WeakMap<Window, { rec: string; fact: string; until: number }>();
const LIT_MS = 1600;

/** What was decided in the tab of each window since it is open, of one researcher at a time: each fact's values as they
 *  were listed, and its lines before the choice. */
const decided = new WeakMap<Window, { rec: string; facts: Map<string, { list: WvPpConflictValue[]; was: WvPpLine[]; sc?: Promise<WvPpScholarWas> }> }>();
const decidedOf = (win: Window, rec: string) => { const d = decided.get(win); return d && d.rec === rec ? d.facts : null; };

export const WV_PP_VALUES_CSS = `
.wv-pp-vmark { appearance: none; display: inline-flex; align-items: baseline; gap: 3px; flex: none; margin: -1px 0; padding: 0 5px 0 3px; border: none; border-radius: 5px;
  font: inherit; font-size: 0.85em; line-height: 16px; white-space: nowrap; color: var(--fill-secondary, GrayText); background: transparent; cursor: default; }
.wv-pp-vmark::before { content: ""; align-self: center; margin-block: -3px; width: 22px; height: 16px; background: url("chrome://zotero/skin/16/universal/input-dual.svg") center / 22px 16px no-repeat;
  -moz-context-properties: fill, stroke; fill: currentColor; stroke: currentColor; }
/* Several at the same time: nothing to check, so no drawing. */
.wv-pp-vmark[data-wv-pp-conflict="more"]::before { content: none; }
button.wv-pp-vmark:is(:hover, [aria-expanded="true"]) { color: var(--fill-primary, CanvasText); background: var(--fill-quinary, rgba(127,127,127,.12)); }
button.wv-pp-vmark:hover:active { background: var(--fill-quarternary, rgba(127,127,127,.2)); }
button.wv-pp-vmark:focus-visible { outline: var(--focus-border, 2px solid AccentColor); outline-offset: 0; }
/* The mark follows the value's last word, as one more word of it: a long value keeps the whole width to wrap in. */
:is(.wv-pp-main[data-wv-pp-mode="view"], .wv-pp-pane) .wv-pp-val[data-wv-pp-marked] { display: block; }
:is(.wv-pp-main[data-wv-pp-mode="view"], .wv-pp-pane) .wv-pp-val[data-wv-pp-marked] > .wv-pp-vtext { display: inline; }
:is(.wv-pp-main[data-wv-pp-mode="view"], .wv-pp-pane) .wv-pp-val[data-wv-pp-marked] > .wv-pp-vtext::after { content: "  "; white-space: pre-wrap; }
:is(.wv-pp-main[data-wv-pp-mode="view"], .wv-pp-pane) .wv-pp-val[data-wv-pp-marked] > .wv-pp-vmark { padding-inline-start: 0; }
.wv-pp-pane .wv-pp-fvals > .wv-pp-vmark { align-self: flex-start; padding-inline-start: 0; }
/* The values, under the one shown; last in the field, whatever its "+N" adds after it. */
.wv-pp-vbox { order: 9; flex: 1 0 100%; box-sizing: border-box; min-width: 0; margin: 2px 0 5px; padding: 3px 4px 3px 8px; display: flex; flex-direction: column; gap: 2px;
  border: 1px solid var(--fill-quinary, rgba(127,127,127,.3)); border-radius: 5px; }
.wv-pp-vopt { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 8px; min-width: 0; }
.wv-pp-vopt > .wv-pp-vtext { flex: 1 1 11em; }
/* The value's years, after its last word; a source's stay on one line. */
.wv-pp-vyears { margin-inline-start: 0.6em; font-size: 0.92em; color: var(--fill-secondary, GrayText); }
.wv-pp-vyears > span { white-space: nowrap; }
.wv-pp-voptend { display: inline-flex; flex-wrap: wrap; align-items: baseline; justify-content: flex-end; gap: 0 8px; margin-inline-start: auto; }
/* The page: a value too long wraps in its own column, its button and its sources beside its first line, each in a column. The
   pane: a button and its source on one line. */
.wv-pp-main .wv-pp-vbox { display: grid; grid-template-columns: minmax(0, 1fr) auto auto auto; gap: 2px 8px; }
.wv-pp-main .wv-pp-vbox > .wv-pp-vopt { grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; }
.wv-pp-main .wv-pp-vbox > .wv-pp-vopt > .wv-pp-voptend { display: contents; }
.wv-pp-main .wv-pp-vbox .wv-pp-usebtn { grid-column: 3; }
.wv-pp-main .wv-pp-vbox .wv-pp-vsrc { grid-column: 4; }
.wv-pp-pane .wv-pp-voptend { column-gap: 4px; }
/* The Sources disagree tab. Its facts' names one column, as the profile's; over their values in a narrow one. */
.wv-pp-decide { box-sizing: border-box; padding-block: 6px; }
.wv-pp-dfacts { display: grid; grid-template-columns: fit-content(11em) minmax(0, 1fr); gap: 2px 12px; max-width: 60em; }
.wv-pp-dfact { grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; align-items: baseline; margin-inline: -6px; padding: 3px 6px; border-radius: 5px; transition: background-color 0.4s; }
.wv-pp-dfact + .wv-pp-dfact { border-top: 1px solid var(--fill-quinary, rgba(127,127,127,.2)); border-start-start-radius: 0; border-start-end-radius: 0; }
.wv-pp-dvals { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.wv-pp-dvals .wv-pp-vsrc { min-width: 11em; text-align: end; }
.wv-pp-vsay { display: inline-grid; justify-items: end; font-size: 0.85em; }
.wv-pp-vsay > span { grid-area: 1 / 1; font-size: inherit; }
.wv-pp-vsay > [aria-hidden] { visibility: hidden; }
/* "Undo" is as wide as the "Use This" it takes the place of, whatever the language. */
.wv-pp-usebtn { display: inline-grid; justify-items: center; }
.wv-pp-usebtn > span { grid-area: 1 / 1; }
.wv-pp-usebtn > [aria-hidden] { visibility: hidden; }
.wv-pp-dfact[data-wv-pp-decided] .wv-pp-vopt:not([data-wv-pp-kept]) > .wv-pp-vtext { color: var(--fill-secondary, GrayText); }
.wv-pp-dfoot { margin-top: 10px; display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
.wv-pp-dfoot > .wv-pp-dnone { color: var(--fill-secondary, GrayText); }
.wv-pp-dfoot > .wv-pp-ds-link { appearance: none; border: none; padding: 0; margin: 0; background: none; font: inherit; font-size: 0.92em; }
@container (max-width: 480px) { .wv-pp-dfacts { grid-template-columns: minmax(0, 1fr); } }
/* The fact one came for, and the one just settled: marked for a moment. */
[data-wv-pp-lit] { background-color: var(--fill-quarternary, rgba(127,127,127,.2)) !important; border-radius: 5px; transition: background-color 0.4s; }
@media (prefers-reduced-motion: reduce) { .wv-pp-dfact, [data-wv-pp-lit] { transition: none; } }
.wv-pp-vkept, .wv-pp-vshown { font-size: 0.85em; color: var(--fill-secondary, GrayText); }
@media (forced-colors) {
  .wv-pp-vmark { color: ButtonText; }
  button.wv-pp-vmark:is(:hover, [aria-expanded="true"]) { color: SelectedItemText; background: SelectedItem; }
  .wv-pp-vbox { border-color: CanvasText; }
  [data-wv-pp-lit] { outline: 2px solid SelectedItem; }
}
`;

/** `el` marked for a moment. */
function lit(win: Window, el: Element) {
    el.setAttribute("data-wv-pp-lit", "true");
    win.setTimeout(() => el.removeAttribute("data-wv-pp-lit"), LIT_MS);
}

/** A value's sources. */
const namesOf = (words: WvPpConflictWords, x: WvPpConflictValue): string => x.from.map((f) => words.source(f.source)).join(words.sep ? words.sep.sources : ", ");

/** A value's sources, each with the day it was read. */
const fromOf = (words: WvPpConflictWords, x: WvPpConflictValue): string =>
    x.from.map((f) => words.source(f.source) + (f.date && f.source !== "me" ? " · " + f.date : "")).join(words.sep ? words.sep.sources : ", ");

/** The years of `x` in `host`, after the value; each source's own when they differ ("OpenAlex 2024–2026, ORCID 2023–").
 *  ORCID's and OpenAlex's do not mean the same (wvPpYearsMean): said in the tooltip, not on the line. */
function yearsOf(doc: Document, host: Element, words: WvPpConflictWords, fact: string, x: WvPpConflictValue) {
    const list = wvPpYearsBeside(x.from);
    if (!list.length) return;
    const own = list.length > 1, job = fact === "institution" || fact === "position";
    const box = wvHtmlEl(doc, "span", "wv-pp-vyears", undefined, host);
    list.forEach((y, i) => {
        if (i) box.append(words.sep ? words.sep.sources : ", ");
        const s = wvHtmlEl(doc, "span", undefined, (own ? y.sources.map((n) => words.source(n)).join(words.sep ? words.sep.sources : ", ") + " " : "") + y.years, box);
        const says = y.sources.map((n) => {
            const m = job ? wvPpYearsMean(y.years, n) : null;
            const text = m ? wvStr("weavero-people-values-years", { kind: m.kind, from: m.from, to: m.to }, null) : "";
            // The source named when the value has others.
            return text && x.from.length > 1 && !(own && y.sources.length === 1) ? words.line(words.source(n), text) : text;
        });
        s.setAttribute("title", says.every(Boolean) ? says.join("\n") : wvStr("weavero-people-from-years", { sources: wvPpAndList(y.sources.map((n) => words.source(n))) }, null));
    });
}

/** The values of a fact in `box`, one a line: the value with its years, its button, its sources at the end. `use`: the one chosen; `undo`:
 *  a fact decided, the kept value's button takes the choice back. `tab`: in the Sources disagree tab, with the days beside
 *  the sources and the value the page shows now said (`shown`); in a row, narrower, the days are in the sources' tooltip. */
function options(doc: Document, box: Element, words: WvPpConflictWords, fact: string, list: readonly WvPpConflictValue[], use: (x: WvPpConflictValue) => void, tab?: { undo?: () => void; shown: (x: WvPpConflictValue) => boolean }) {
    const undo = tab && tab.undo;
    const useWord = wvStr("weavero-people-values-use", null, null), undoWord = wvStr("weavero-people-disagree-undo", null, null);
    list.forEach((x, i) => {
        const text = words.value ? words.value(fact, x.value) : x.value;
        const o = wvHtmlEl(doc, "div", "wv-pp-vopt", undefined, box);
        o.setAttribute("data-value", x.value);
        if (x.chosen) o.setAttribute("data-wv-pp-kept", "true");
        yearsOf(doc, wvHtmlEl(doc, "span", "wv-pp-vtext", text, o), words, fact, x);
        const end = wvHtmlEl(doc, "span", "wv-pp-voptend", undefined, o);
        const fresh = () => { if (x.isNew) wvHtmlEl(doc, "span", "wv-pp-new", wvStr("weavero-people-new", null, null), end); };
        if (!tab) fresh();
        const kept = wvStr("weavero-people-status-chosen", null, null), now = wvStr("weavero-people-values-shown", null, null);
        const say = x.chosen ? kept : tab && tab.shown(x) ? now : "";
        // In the tab the place of either word is kept whichever is said: without it a choice gave the value more or less
        // room, it took another number of lines, and Undo came where the pointer was not (17 px higher, cifix141).
        const at = tab ? wvHtmlEl(doc, "span", "wv-pp-vsay", undefined, end) : end;
        if (say) wvHtmlEl(doc, "span", x.chosen ? "wv-pp-vkept" : "wv-pp-vshown", say, at);
        if (tab) for (const w of [kept, now]) if (w !== say) wvHtmlEl(doc, "span", undefined, w, at).setAttribute("aria-hidden", "true");
        // Beside its button: the kept place before it, not between them.
        if (tab) fresh();
        const back = !!undo && x.chosen, word = back ? undoWord : useWord;
        const b = wvHtmlEl(doc, "button", "wv-pp-vbtn wv-pp-usebtn", undefined, end);
        for (const w of [useWord, undoWord]) {
            const s = wvHtmlEl(doc, "span", undefined, w, b);
            if (w !== word) s.setAttribute("aria-hidden", "true");
        }
        b.setAttribute("type", "button");
        b.setAttribute("data-wv-pp-do", back ? "undo" : "use");
        b.setAttribute("aria-label", word + " " + text);
        // Drawn again under the keyboard: people.ts _wvPeopleTabRender gives the focus back by this key.
        b.setAttribute("data-wv-pp-focus", "value-" + fact + "-" + i);
        // The second click of a double-click falls on what the first one drew there.
        b.addEventListener("click", (e: MouseEvent) => { if (e.detail > 1) return; if (back && undo) undo(); else use(x); });
        const src = wvHtmlEl(doc, "span", "wv-pp-vsrc", tab ? fromOf(words, x) : namesOf(words, x), end);
        src.setAttribute("data-wv-pp-vsrc", x.from.map((f) => f.source).join(","));
        if (!tab) src.setAttribute("title", fromOf(words, x));
    });
}

class _PeopleValuesMixin {
    /** The mark of `fact` on the field `vals`, drawn last (people.ts _wvPeopleRenderFact), when it has other values than
     *  the one shown. `edit`: the mark alone, no button, and only for a fact to check. */
    _wvPpValuesMark(win: Window, vals: HTMLElement, rec: WvPpRecord, fact: string, edit: boolean) {
        const doc = win.document;
        // Some sources only (people-srcfilter.ts): `rec` is what they tell, the disagreement stays whole, as in its tab.
        const L = this as unknown as ValuesLive, whole = (L._wvPeopleSrcfOf(win, rec.id) && L._wvPeopleGetRec(rec.id)) || rec;
        const check = wvPpConflictOf(whole, fact), list = check || (edit ? null : wvPpMoreOf(rec, fact));
        const d = wvPpFact(fact), shown = wvPpShown(rec, fact)[0];
        if (!list || !d || !shown) return;
        const words = L._wvPeopleDisagreeWords();
        const text = (x: WvPpConflictValue) => (words.value ? words.value(fact, x.value) : x.value);
        const says = wvStr("weavero-people-values", check ? { kind: d.multi ? "new" : "values", count: list.length } : { kind: "more", count: list.length - 1 }, null);
        const mark = wvHtmlEl(doc, edit ? "span" : "button", "wv-pp-vmark", says, undefined);
        mark.setAttribute("data-wv-pp-conflict", !check ? "more" : shown.isNew ? "new" : "values");
        mark.setAttribute("title", check
            ? [wvStr(shown.isNew ? "weavero-people-conflict-new" : "weavero-people-conflict", { count: list.length }, null), ...list.map((x) => words.one(text(x), "(" + fromOf(words, x) + ")", x.isNew))].join("\n")
            : wvStr("weavero-people-values-others", { fact }, null) + "\n" + wvPpFromTipEach(list.slice(1).map((x) => ({ text: text(x), from: wvPpFromTipFor(rec, fact, x.value, x.ref) })), true));
        // A one-value fact: at the end of its value's row. A fact with several: after them, before their "+N".
        const row = d.multi ? null : vals.querySelector<HTMLElement>(":scope > .wv-pp-val");
        if (row) {
            row.setAttribute("data-wv-pp-marked", "true");
            // The edit mode: beside what the sources agree on, after the sources, which keep their column.
            const note = row.querySelector(":scope > .wv-pp-vside > .wv-pp-vend > .wv-pp-vnote"), vt = row.querySelector(":scope > .wv-pp-vtext");
            if (note) note.insertBefore(mark, note.firstChild);
            else row.insertBefore(mark, vt ? vt.nextSibling : null);
        }
        else vals.insertBefore(mark, vals.querySelector(":scope > :is(.wv-pp-fmore, .wv-pp-ffewer, .wv-pp-more)"));
        if (edit) return;
        mark.setAttribute("type", "button");
        mark.setAttribute("data-wv-pp-focus", "values-" + fact);
        // The page: its Sources disagree tab, at this fact.
        if (check && vals.closest(".wv-pp-main")) {
            mark.addEventListener("click", (e: MouseEvent) => {
                const lp = live();
                if (!lp) return;
                lp._wvPeopleUtabOnce(win, rec.id, "disagree");
                lp._wvPeopleUtabDraw(win);
                // A click of the keyboard (no button, no count) goes there with it.
                lp._wvPpDecideGo(win, fact, e.detail === 0);
            });
            return;
        }
        const draw = (open: boolean) => {
            const was = vals.querySelector(":scope > .wv-pp-vbox");
            if (was) was.remove();
            mark.setAttribute("aria-expanded", String(open));
            if (!open) return;
            const box = wvHtmlEl(doc, "div", "wv-pp-vbox", undefined, vals);
            box.setAttribute("role", "group");
            box.setAttribute("aria-label", words.fact(fact));
            box.setAttribute("data-wv-pp-values", fact);
            options(doc, box, words, fact, list, (x) => {
                const lp = live();
                if (!lp) return;
                lp._wvPpValuesSet(win, rec.id, fact, false);
                lp._wvPeopleFactAct(win, rec.id, fact, x.value, "keep", x.ref).then(() => {
                    // Drawn again, the field settled: the keyboard goes on from it.
                    const r = lp._wvPeopleRootOf(win), f = r ? r.querySelector<HTMLElement>("[data-wv-pp-fact='" + win.CSS.escape(fact) + "']") : null;
                    const a = doc.activeElement;
                    if (f && (!a || a === doc.body || a === doc.documentElement)) { f.setAttribute("tabindex", "-1"); f.style.outline = "none"; f.focus({ preventScroll: true }); }
                }).catch((e: unknown) => Zotero.debug("[Weavero] people values err: " + wvPrErrText(e)));
            });
        };
        const isOpen = () => mark.getAttribute("aria-expanded") === "true";
        const set = (open: boolean) => { const lp = live(); if (lp) lp._wvPpValuesSet(win, rec.id, fact, open); draw(open); };
        mark.addEventListener("click", () => set(!isOpen()));
        vals.addEventListener("keydown", (e: KeyboardEvent) => {
            if (e.key !== "Escape" || !isOpen()) return;
            e.preventDefault();
            e.stopPropagation();
            set(false);
            mark.focus();
        });
        const st = opened.get(win);
        draw(!!st && st.rec === rec.id && st.facts.has(fact));
    }

    /** The Sources disagree tab's content in its panel `pane`, for `rec`: the facts to decide, and those decided since it is
     *  open, in the record's order. false: neither, no tab. */
    _wvPpDecideDraw(win: Window, pane: HTMLElement, rec: WvPpRecord): boolean {
        const P = this as unknown as ValuesLive;
        const doc = win.document;
        const had = decided.get(win);
        if (had && had.rec !== rec.id) decided.delete(win);
        const done = decidedOf(win, rec.id), left = new Set(wvSfConflicts(rec, P._wvPeopleSrcfOf(win, rec.id)).map((c) => c.fact));
        const facts = WV_PP_FACTS_LIVE.map((d) => d.key).filter((f) => left.has(f) || (done && done.has(f)));
        pane.textContent = "";
        if (!facts.length) return false;
        const words = P._wvPeopleDisagreeWords();
        const grid = wvHtmlEl(doc, "div", "wv-pp-dfacts", undefined, pane);
        for (const fact of facts) {
            const d = done && done.get(fact);
            const row = wvHtmlEl(doc, "div", "wv-pp-dfact", undefined, grid);
            row.setAttribute("data-wv-pp-decide", fact);
            row.setAttribute("role", "group");
            row.setAttribute("aria-label", words.fact(fact));
            const at = came.get(win);
            if (at && at.rec === rec.id && at.fact === fact && at.until > Date.now()) lit(win, row);
            wvHtmlEl(doc, "div", "wv-pp-flabel", words.fact(fact), row);
            let list = wvPpConflictOf(rec, fact) || [];
            const def = wvPpFact(fact), one = !!def && !def.multi, now = wvPpShown(rec, fact)[0];
            if (d) {
                // As it was listed, the value kept marked, and what a source gave since.
                const kept = wvPpLiveLines(rec).filter((l) => l.fact === fact && l.status === "chosen");
                list = [...d.list, ...list.filter((x) => !d.list.some((y) => wvPpSame(fact, x.value, y.value, x.ref, y.ref)))]
                    .map((x) => Object.assign({}, x, { chosen: kept.some((l) => wvPpSame(fact, l.value, x.value, l.ref, x.ref)) }));
                if (!left.has(fact)) row.setAttribute("data-wv-pp-decided", "true");
            }
            options(doc, wvHtmlEl(doc, "div", "wv-pp-dvals", undefined, row), words, fact, list,
                (x) => { const lp = live(); if (lp) void lp._wvPpDecide(win, rec.id, fact, x); },
                {
                    undo: d ? () => { const lp = live(); if (lp) void lp._wvPpDecide(win, rec.id, fact, null); } : undefined,
                    // Of a fact with one value, nothing decided.
                    shown: (x) => one && left.has(fact) && !!now && wvPpSame(fact, now.value, x.value, now.ref, x.ref),
                });
        }
        const foot = wvHtmlEl(doc, "div", "wv-pp-dfoot", undefined, pane);
        if (!left.size) wvHtmlEl(doc, "div", "wv-pp-dnone", wvStr("weavero-people-disagree-none", null, null), foot).setAttribute("role", "status");
        const all = wvHtmlEl(doc, "button", "wv-pp-ds-link", wvStr("weavero-people-disagree-all", null, null), foot);
        all.setAttribute("type", "button");
        all.setAttribute("data-wv-pp-focus", "decide-all");
        all.addEventListener("click", () => { const lp = live(); if (lp) lp._wvPeopleSourcesOpen(win, rec.id); });
        return true;
    }

    /** The tab of the page of `win`, shown already, brought to `fact`, marked for a moment; `keyboard`: the focus on its
     *  first button. */
    _wvPpDecideGo(win: Window, fact: string, keyboard: boolean) {
        const r = (this as unknown as ValuesLive)._wvPeopleRootOf(win);
        const row = r ? r.querySelector<HTMLElement>(".wv-pp-main .wv-pp-decide [data-wv-pp-decide='" + win.CSS.escape(fact) + "']") : null;
        if (!row) return;
        row.scrollIntoView({ block: "nearest" });
        const m = row.closest("[data-wv-pp-record]");
        if (m) came.set(win, { rec: m.getAttribute("data-wv-pp-record") || "", fact, until: Date.now() + LIT_MS });
        lit(win, row);
        const b = keyboard ? row.querySelector<HTMLElement>("button") : null;
        if (b) b.focus({ preventScroll: true });
    }

    /** `x` chosen for `fact` in the tab; null: the choice taken back, the fact as it was before the first one. The page is
     *  drawn again, the focus on the same button (its key); the profile beside it shows the fact as it is now, in view and
     *  marked for a moment. */
    async _wvPpDecide(win: Window, id: string, fact: string, x: WvPpConflictValue | null) {
        const P = this as unknown as ValuesLive;
        const rec = P._wvPeopleGetRec(id);
        if (!rec) return;
        try {
            let d = decided.get(win);
            if (!d || d.rec !== id) { d = { rec: id, facts: new Map() }; decided.set(win, d); }
            const had = d.facts.get(fact);
            if (x) {
                if (!had) {
                    // A Google Scholar profile brings what its page says to other facts: taken back with it.
                    const sc = fact === "scholar" ? P._wvPeopleScholarWas(id) : undefined;
                    d.facts.set(fact, { list: wvPpConflictOf(rec, fact) || [], was: wvPpFactLines(rec, fact), ...(sc !== undefined ? { sc } : {}) });
                    if (sc !== undefined) await sc;
                }
                await P._wvPeopleFactAct(win, id, fact, x.value, "keep", x.ref);
            }
            else if (had) {
                d.facts.delete(fact);
                wvPpFactBack(rec, fact, had.was);
                if (had.sc !== undefined) await P._wvPeopleScholarUndo(id, await had.sc);
                await P._wvPeopleSave([rec]);
            }
            const r = P._wvPeopleRootOf(win), m = r ? r.querySelector<HTMLElement>(".wv-pp-main[data-wv-pp-record='" + win.CSS.escape(id) + "']") : null;
            const left = m ? m.querySelector<HTMLElement>("[data-wv-pp-track='profile']") : null, right = m ? m.querySelector<HTMLElement>("[data-wv-pp-track='main']") : null;
            const f = left ? left.querySelector<HTMLElement>("[data-wv-pp-fact='" + win.CSS.escape(fact) + "']") : null;
            if (!left || !right || !f || !f.getClientRects().length) return;
            // One column (the profile above the tab): the page stays where the user is.
            if (Math.abs(left.getBoundingClientRect().left - right.getBoundingClientRect().left) > 40) f.scrollIntoView({ block: "nearest" });
            lit(win, f);
        }
        catch (e) { Zotero.debug("[Weavero] people decide err: " + wvPrErrText(e)); }
    }

    /** The tab left: what was decided is settled. true when there was something. */
    _wvPpDecideLeave(win: Window): boolean { return decided.delete(win); }

    _wvPpValuesSet(win: Window, rec: string, fact: string, open: boolean) {
        let st = opened.get(win);
        if (!st || st.rec !== rec) { st = { rec, facts: new Set() }; opened.set(win, st); }
        if (open) st.facts.add(fact); else st.facts.delete(fact);
    }
}

const _pvDescriptors = Object.getOwnPropertyDescriptors(_PeopleValuesMixin.prototype);
delete (_pvDescriptors as { constructor?: unknown }).constructor;
export const peopleValuesMethods = _pvDescriptors;

declare const Zotero: { debug(s: string): void };
