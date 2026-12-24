// The sources of the family tree in the interface's words (ltsrc140; lib/people-tree-src.ts): "From: Wikidata, read on
// 2026-12-22" in the tooltips, by the page's one rule (people-srctip.ts), and the line "Sources: Wikidata (CC0) ·
// Academic Family Tree (CC BY 4.0, export of ...)" under the tree, under the Mentors and Trainees card and in the
// exports. The line is what CC BY's section 3(a) asks for: the source, its licence, a link to each.

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl } from "../lib/dom";
import type { WvAftInfo } from "../lib/people-aft";
import { WV_PP_WEB } from "../lib/people-sources";
import type { WvPpFrom } from "../lib/people-srctip";
import { WV_LT_AFT, WV_LT_LICENCE, wvLtCredited, wvLtFromsSort, wvLtLicenceUrl } from "../lib/people-tree-src";
import { WV_PP_SRC_LINE } from "./people-pane";
import { WV_PP_LOCAL, wvPpFromTip, wvPpSrcMark, wvPpSrcName, wvPpSrcOrder } from "./people-srctip";

export const WV_LT_SRC_CSS = `
/* Under the tree, in sight whatever its box scrolls, on the box's own ground; under the page's card, a plain line. */
.wv-pp-lt-sources { margin-top: 4px; padding-block: 2px; font-size: 0.92em; color: var(--fill-secondary, GrayText); overflow-wrap: anywhere; }
[data-wv-pp-sec="tree"] > .wv-pp-lt-sources { flex: none; position: sticky; bottom: 0; z-index: 2; background: var(--material-background, Canvas); }
.wv-pp-lt-sources [role="link"] { color: var(--wv-link-http, LinkText); cursor: pointer; }
.wv-pp-lt-sources [role="link"]:hover { text-decoration: underline; }
.wv-pp-lt-sources [role="link"]:focus-visible { outline: 2px solid var(--color-focus-outline, var(--accent-blue, #4072e5)); outline-offset: 1px; }
`;

const exportOf = (aft: WvAftInfo): string => (aft.version ? wvStr("weavero-people-lt-export-of", { version: aft.version }, null) : "");

/** The tooltip's line for a card or a chip; "" without a source. The Academic Family Tree has an export, not a day. */
export function wvLtFromTip(froms: readonly WvPpFrom[], aft: WvAftInfo | null): string {
    return wvPpFromTip(wvLtFromsSort(froms, wvPpSrcOrder()), (s) => {
        if (s !== WV_LT_AFT || !aft) return wvPpSrcMark(s, wvPpSrcName(s));
        const v = exportOf(aft);
        return v ? wvStr("weavero-people-from-dated", { source: aft.name, date: v }, null) : aft.name;
    });
}

/** A source of the line: its name and page, its licence and that one's page, what else stands in the brackets. */
interface Credit { key: string; name: string; url: string; licence: string; licenceUrl: string; more: string; tip: string }

function credits(keys: Iterable<string>, aft: WvAftInfo | null): Credit[] {
    return wvLtCredited(keys, wvPpSrcOrder(), WV_PP_LOCAL).map((key) => {
        const src = WV_PP_SRC_LINE[key];
        if (key === WV_LT_AFT && aft) return { key, name: aft.name, url: aft.site, licence: aft.licence, licenceUrl: wvLtLicenceUrl(aft.licence), more: exportOf(aft), tip: "" };
        const l = WV_LT_LICENCE[key];
        return { key, name: wvPpSrcName(key), url: src ? src.home : "", licence: l ? l.name : "", licenceUrl: l ? l.url : "", more: "", tip: (src && src.credit) || "" };
    });
}

const inBrackets = (c: Credit): string => [c.licence, c.more].filter(Boolean).join(", ");

/** The line as text (the picture); "" when nothing outside is drawn. `long`: with the Academic Family Tree's address
 *  and doi, for a picture that has no links. */
export function wvLtSourcesText(keys: Iterable<string>, aft: WvAftInfo | null, long?: boolean): string {
    const parts = credits(keys, aft).map((c) => {
        const b = inBrackets(c);
        const at = long && c.key === WV_LT_AFT && aft ? ", " + aft.site + (aft.doi ? ", doi:" + aft.doi : "") : "";
        return c.name + (b ? " (" + b + ")" : "") + at;
    });
    return parts.length ? wvStr("weavero-people-lt-sources", { sources: parts.join(" · ") }, null) : "";
}

/** One source with its licence, for a cell of the CSV. */
export function wvLtSourceCell(key: string, aft: WvAftInfo | null): string {
    const c = credits([key], aft)[0];
    return c ? c.name + (c.licence ? " (" + c.licence + ")" : "") : wvPpSrcName(key);
}

/** ... and when that source was read: the day, or the export's version. */
export const wvLtSourceRead = (f: WvPpFrom, aft: WvAftInfo | null): string => (f.source === WV_LT_AFT ? (aft ? aft.version : "") : f.date);

/** The line itself, in `parent`; null when nothing outside is drawn. */
export function wvLtSourcesLine(doc: Document, parent: Element, keys: Iterable<string>, aft: WvAftInfo | null): HTMLElement | null {
    const list = credits(keys, aft);
    if (!list.length) return null;
    const line = wvHtmlEl(doc, "div", "wv-pp-lt-sources", undefined, parent) as HTMLElement;
    line.setAttribute("data-wv-lt-sources", list.map((c) => c.key).join(" "));
    const link = (text: string, url: string, tip: string) => {
        if (!url) { line.append(text); return; }
        const a = wvHtmlEl(doc, "span", undefined, text, line);
        a.setAttribute("role", "link");
        a.setAttribute("tabindex", "0");
        a.setAttribute("data-url", url);
        // The address first, then what the source asks to be said (MJT 2026-11-25: "must show the link in the tooltip").
        a.setAttribute("title", [url, tip].filter(Boolean).join("\n"));
        const go = () => { const lp = wvLivePlugin() as unknown as { _launchURL?(u: string): void } | null; if (lp && lp._launchURL) lp._launchURL(url); };
        a.addEventListener("click", go);
        a.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); go(); } });
    };
    const around = wvStr("weavero-people-lt-sources", { sources: "\u0001" }, null).split("\u0001");
    line.append(around[0] || "");
    list.forEach((c, i) => {
        if (i) line.append(" · ");
        link(c.name, c.url, c.tip);
        if (!inBrackets(c)) return;
        line.append(" (");
        if (c.licence) link(c.licence, c.licenceUrl, "");
        line.append((c.licence && c.more ? ", " : "") + c.more + ")");
    });
    line.append(around.slice(1).join(""));
    return line;
}

/** The person's own pages at the tree's sources, for the right-click menu. `ids`: what is known of them. */
export function wvLtPages(ids: { wikidata?: string; idref?: string; aft?: string }, aft: WvAftInfo | null): Array<{ key: string; name: string; url: string }> {
    const out: Array<{ key: string; name: string; url: string }> = [];
    if (ids.wikidata) out.push({ key: "wikidata", name: wvPpSrcName("wikidata"), url: WV_PP_WEB.wikidata(ids.wikidata) });
    if (ids.aft && aft) out.push({ key: WV_LT_AFT, name: aft.name, url: ids.aft });
    if (ids.idref) out.push({ key: "thesesfr", name: wvPpSrcName("thesesfr"), url: WV_PP_WEB.thesesfr(ids.idref) });
    return out;
}
