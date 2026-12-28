// The lists of a set of papers as lines of the one section Connections (set-lists.ts, set-connections.ts): each list a line under
// the section's buttons, as those and the folds say, and Suggested (connections-suggested.ts) as the last one.

import { wvHtmlEl, wvSetBoolAttr } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvConnAlone, wvConnShort, wvConnShown } from "../lib/conn-section";
import type { WvConnKindBtn } from "../lib/conn-kinds";
import { connPins } from "./connections-pins";
import { WV_CS, wvCsDraw, wvCsName, wvCsNow } from "./connections-suggested";
import type { WvCsOf } from "./connections-suggested";
import { WV_LF_BUTTON } from "./list-filter";
import { WV_SC_KIND, wvScFilter, wvScModes, wvScWhole } from "./set-connections";
import type { WvScOne } from "./set-connections";
import { slBodies, slBoxes, slLive } from "./set-lists";
import type { SlBody, SlBox, SlCalc, SlCtx, SlLive, SlRow, SlSection, WvSlKind } from "./set-lists";
import type { WvSgDraw } from "./suggested-count";

/** Each list a line as the buttons and the folds say, made anew when that changed: what is in a head follows from it. */
export function wvSlLines(M: SlLive, st: SlBox): void {
    const one = st.one as WvScOne, doc = st.box.ownerDocument, c = st.calc, set = st.set;
    // Suggested is counted beside them, once the section is open.
    const of: WvCsOf | null = set && set.base && one.sec.open ? { id: set.sig, base: set.base, lib: set.base.lib } : null;
    const sug = wvCsNow(one.body, of, () => { const lp = slLive(); if (lp && slBoxes.get(st.box) === st) lp._wvSlLines(st); });
    const f = st.filter = wvScFilter(M._wvConnSecFilter(), !!sug), modes = wvScModes(f, M._wvConnSecFolded(), (kind, max) => !c || !(kind === "citers" ? c.citers : c.refs) || left(M, st, st.secs.find((b) => b.kind === kind) as SlBody, c).length > max);
    st.secs.forEach((b, i) => {
        const mode = modes[i], had = b.line, box = wvHtmlEl(doc, "div", "wv-conn-kind") as HTMLElement;
        if (had && had.mode.sig === mode.sig) return;
        const ae = doc.activeElement, held = had && ae && had.box.contains(ae) ? { ring: ae.matches(":focus-visible") } : null;
        if (had) { slBodies.delete(b.body); had.off(); M._wvLfSectionDestroy(b.body); }
        // In its place: before the next line there is.
        const next = st.secs.slice(i + 1).find((x) => x.line);
        one.host.insertBefore(box, had ? had.box : next ? (next.line as { box: Element }).box : null);
        const head = M._wvConnSecHeadDraw(box, one.body, doc, WV_SC_KIND[b.kind], mode.folds ? mode.open : null);
        box.hidden = !mode.shown;
        wvSetBoolAttr(box, "data-whole", mode.all);
        b.sec = box.querySelector("collapsible-section") as SlSection;
        b.body = head.under;
        b.shown = [];
        b.fsig = "";
        slBodies.set(b.body, { st, b });
        let off = (): void => {};
        // A few rows have no search and no sort, for which a list's head keeps room (lib/section-head.ts).
        if (mode.all) {
            M._wvLfSectionInit(b.body, doc);
            const btn = one.button(head.under, WV_LF_BUTTON, () => { const lp = slLive(); if (lp) lp._wvLfButtonClick({ body: b.body }); });
            btn.setAttribute("data-l10n-id", "weavero-lf-toggle");
            off = connPins(box, head.under);
            if (!mode.lone) one.less(head.under, (el) => M._wvSlPress(el, (lp) => lp._wvSlWhole(b.kind, false)), () => { const lp = slLive(); if (lp) lp._wvSlWhole(b.kind, false); });
        }
        b.line = { mode, box, head, btn: { kind: WV_SC_KIND[b.kind], name: "" }, off };
        M._wvSlHead(st, b, null);
        if (had) had.box.remove();
        if (held && mode.shown) (box.querySelector("[tabindex]") as HTMLElement | null)?.focus({ preventScroll: true, focusVisible: held.ring } as FocusOptions);
    });
    st.sug = sug;
    const how = sug && of && set && wvConnShown(f, WV_CS) ? { folds: f.inc.indexOf(WV_CS) < 0, open: f.inc.indexOf(WV_CS) >= 0 || M._wvConnSecFolded().indexOf(WV_CS) < 0, max: modes[0].max, back: false, lone: wvConnAlone(f, [WV_CS]) === WV_CS, listed: !c || c.set.unread < c.set.papers.length, note: wvStr("weavero-setlists-conn-from", { count: set.items.length }, null) } : null;
    one.last(how && sug ? sug.sig + JSON.stringify([how, sug.n, set!.sig.length]) : "", (box) => {
        const ctx: SlCtx = { wvLib: true, itemID: 0, _window: doc.defaultView, tabID: null, type: "pdf" };
        wvCsDraw(box, one.body, of!, sug!, { ...how!, draw: { doc, ctx, split: M._wvRefsCanSplit(ctx), words: [] } as unknown as WvSgDraw, press: (el, go) => M._wvSlPress(el, go) }, (open) => M._wvConnSecHeadDraw(box, one.body, doc, WV_CS, open));
    });
    M._wvSlBar(st);
}

/** "Show All" and "Show Less", for every set while Zotero runs. */
export function wvSlWhole(M: SlLive, kind: WvSlKind, on: boolean): void {
    wvScWhole(kind, on);
    for (const st of slBoxes.values()) if (st.one && st.set) M._wvSlDrawAll(st);
    // Put away from far down its rows: its line is in view again.
    if (!on) for (const st of slBoxes.values()) for (const b of st.secs) if (b.kind === kind && b.line && !st.host.hidden) { const d = b.line.box.getBoundingClientRect().top - st.box.getBoundingClientRect().top; if (d < 0) st.box.scrollTop += d; }
}

/** The buttons, over the lines. */
export function wvSlBar(M: SlLive, st: SlBox): void {
    const one = st.one as WvScOne, btns = st.secs.map((b) => (b.line as { btn: WvConnKindBtn }).btn), f = st.filter, sug = st.sug;
    if (sug) btns.push({ kind: WV_CS, name: wvCsName(sug), none: sug.n === 0, n: sug.n === null ? undefined : wvConnShort(sug.n, Zotero.locale || undefined) });
    one.bar(JSON.stringify([btns, f]), (before) => M._wvConnSecShowDraw(one.host, st.box.ownerDocument, btns, f, before));
}

/** Of `b`'s rows, those the line is about: what is missing from the collection, when that is chosen. */
function left(M: SlLive, st: SlBox, b: SlBody, c: SlCalc): SlRow[] {
    const all = M._wvSlRows(st, b, c);
    return b.kind === "common" && M._wvSlMissingOn(st) ? M._wvSlMissing(st, all).rows : all;
}
