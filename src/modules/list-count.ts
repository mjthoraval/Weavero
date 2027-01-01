// Module: the number at the end of each line of an item-pane list sorted by a count -- "Cited in your libraries", "Cited in all
// (OpenAlex)" --, in grey, the one the order goes by (MJT 2026-12-31 06:40, option A of the page of that day). Its tooltip has both,
// OpenAlex's with its day, or why one is not known. The two counts are never mixed: a paper without the one chosen has a dash, not
// the other one, and not 0. The orders are list-filter.ts's, OpenAlex's numbers list-totals.ts's.

import { winOf, wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import type { WvLfField } from "../lib/list-filter";
import { wvNetOn } from "../lib/net-gate";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { wvLtOf, wvLtWhy } from "./list-totals";
import type { WvLfTot, WvLtNow } from "./list-totals";
import type { WvWtHost } from "./totals-store";

/** What a line shows at its end, and what its tooltip says, put together when it is asked for. */
export interface WvLfCount { text: string; tip: () => string }

/** `--wv-lf-nw`, on the row: the room the number takes, for the buttons that come over the line's end (refs.ts SEC_CSS). */
export const WV_LC_CSS = `
.wv-refs-sec-row > .wv-lf-n { flex: none; color: var(--fill-secondary, GrayText); font-size: 0.93em; line-height: 1lh; font-variant-numeric: tabular-nums; white-space: nowrap; }
.wv-refs-sec-row.wv-cb-row:has(> .wv-lf-n) { grid-template-columns: auto minmax(0, 1fr) auto; }
.wv-refs-sec-row.wv-cb-row:has(> .wv-lf-n) > .wv-cb-libs { grid-column: 2 / -1; }
`;

const NONE = "–", ASKED = "…";
let format: { locale: string; f: Intl.NumberFormat } | null = null;
function say(n: number): string {
    const locale = String(Zotero.locale || "en-US");
    if (!format || format.locale !== locale) format = { locale, f: new Intl.NumberFormat(locale) };
    return format.f.format(n);
}

/** What the tooltip of each number says now: 300 lines have 600 sentences, and one is read. */
const tips: WeakMap<Element, () => string> = new WeakMap();
function tell(n: Element): void {
    const tip = tips.get(n), s = tip ? tip() : "";
    if (n.getAttribute("title") === s) return;
    n.setAttribute("title", s);
    n.setAttribute("aria-label", s);
}

/** The number of `row`, put, changed or, `c` null, taken away. */
export function wvLfCountPut(row: Element | null | undefined, c: WvLfCount | null | undefined): void {
    if (!row) return;
    let n = row.querySelector(":scope > .wv-lf-n");
    if (!c) {
        if (n) { n.remove(); (row as HTMLElement).style.removeProperty("--wv-lf-nw"); }
        return;
    }
    if (!n) {
        const text = row.querySelector(":scope > .wv-refs-sec-text");
        if (!text) return;
        const made = n = wvHtmlEl(row.ownerDocument, "span", "wv-lf-n") as Element;
        n.setAttribute("role", "img");
        text.after(n);
        n.addEventListener("mouseenter", () => tell(made));
        row.addEventListener("focusin", () => { if (made.isConnected) tell(made); });
    }
    tips.set(n, c.tip);
    if (n.textContent === c.text) return;
    n.textContent = c.text;
    n.removeAttribute("title");
    n.setAttribute("aria-label", c.text);
    (row as HTMLElement).style.setProperty("--wv-lf-nw", `calc(${c.text.length} * 0.93ch + 4px)`);
}

/** The list whose numbers are said: what list-filter.ts knows of it. */
interface Said { item: number; sorts: WvLfField[]; tot?: WvLfTot | null }

/** The sentences after "not known": the list's own order, how to ask. */
function after(tot: WvLfTot, why: string, some: boolean): string[] {
    const out: string[] = [];
    if (!some && tot.list === "references") out.push(wvStr("weavero-lf-n-order", null, null));
    if (why === "failed" || why === "click") out.push(wvStr("weavero-lf-n-again", { why }, null));
    return out;
}
const unknown = (why: string): string => (why === "failed" || why === "list" || why === "old" ? wvStr("weavero-lf-n-why", { why }, null)
    : why === "off" ? wvStr("weavero-conn-total-off", null, null) : wvStr("weavero-conn-total-unknown", { why: why === "click" ? "unasked" : why }, null));

/** The numbers of `list`, sorted by `field`; null: that order has none. `cites`: how many of your papers cite a row's, -1 not counted;
 *  `now`: OpenAlex's numbers as they are. */
export function wvLfCounts(P: WvWtHost, list: Said, field: WvLfField, now: WvLtNow | null, cites: (row: unknown) => number): ((row: unknown) => WvLfCount) | null {
    const tot = list.tot || null;
    if (field !== "cited" && !(field === "total" && tot && now)) return null;
    const tip = (row: unknown): string => {
        const out: string[] = [], n = list.sorts.includes("cited") ? cites(row) : null;
        if (n !== null) out.push(wvStr("weavero-lf-n-yours", { state: n < 0 ? "none" : "counted", count: Math.max(0, n) }, null));
        if (!tot) return out.join("\n");
        const k = wvLtOf(tot, row);
        if (field === "total" && now!.busy) out.push(unknown("busy"));
        else if (k) out.push(wvStr("weavero-lf-n-total", { count: k.n, date: k.day }, null));
        else {
            const w = wvLtWhy(P, list.item, tot, row), why = w === "list" && tot.old ? "old" : w;
            // Sorted by the other count, nothing is asked: it is only said that it was not.
            if (field === "cited") out.push(unknown(why === "failed" || why === "click" || why === "busy" ? "unasked" : why));
            else out.push(unknown(why), ...after(tot, why, now!.some));
        }
        return out.join("\n");
    };
    if (field === "cited") return (row) => { const n = cites(row); return { text: n < 0 ? NONE : say(n), tip: () => tip(row) }; };
    return (row) => { const k = now!.busy ? null : wvLtOf(tot!, row); return { text: now!.busy ? ASKED : k ? say(k.n) : NONE, tip: () => tip(row) }; };
}

/** What the sort's own tooltip says of OpenAlex's numbers, that order chosen. */
export function wvLfTotNotes(P: WvWtHost, list: Said, now: WvLtNow | null): string[] {
    const tot = list.tot;
    if (!now || !tot) return [];
    if (now.busy) return [unknown("busy")];
    if (!tot.ask) return [];
    if (!wvNetOn("openalex")) return [unknown("off"), ...after(tot, "off", now.some)];
    const why = now.failed ? "failed" : !P._wvCbOaAuto() && tot.rows.some((r) => !wvLtOf(tot, r) && wvLtWhy(P, list.item, tot, r) === "click") ? "click" : "";
    return why ? [unknown(why), ...after(tot, why, now.some)] : [];
}

/** `go`, `wait` ms from now, once `body` is open and has a size: an item only passed by, or a folded section, costs nothing. At once
 *  when it is not `alive` any more, which `go` looks at. Gives what stops it. */
export function wvLfWhenSeen(body: Element, wait: number, alive: () => boolean, go: () => void): () => void {
    let seen: ResizeObserver | null = null;
    const open = (): boolean => { const b = body.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
    const off = (): void => { if (seen) seen.disconnect(); seen = null; };
    const t = wvTimeout(() => {
        if (!alive() || open()) { go(); return; }
        seen = new (winOf(body)).ResizeObserver(() => { if (!seen || !open()) return; off(); go(); });
        seen!.observe(body);
    }, wait);
    return () => { wvClearTimeout(t); off(); };
}
