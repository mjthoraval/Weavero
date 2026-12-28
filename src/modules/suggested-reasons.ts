// Module: the buttons at the top of the Suggested tab (suggested-view.ts) that say why a paper is suggested: papers of yours cite it, it
// cites papers of yours, OpenAlex finds it similar to one (MJT 2026-12-27, "I should have Weavero filters at the top to filter the
// different reasons"). They are the Connections window's kind buttons (lib/conn-kinds.ts), with its icons and its gestures; what they
// choose is a part of the funnel's choice (suggested-filter.ts), so it is said with the rest, and goes to another window with it.
//
// Two of the three come only after a question to OpenAlex. Not asked yet, a button has no number, and a press on it opens the menu that
// asks: nothing is sent by the button itself.

import { wvHtmlEl } from "../lib/dom";
import { WV_CONN_KINDS_CSS, wvConnKindsBar } from "../lib/conn-kinds";
import { wvStr } from "../lib/l10n";
import { wvScopeNext } from "../lib/scope-chip";
import type { WvScopeState } from "../lib/scope-chip";
import { WV_SG_REASONS, wvSgReasonCounts } from "../lib/suggest";
import type { WvSgAsked, WvSgReason, WvSgRow } from "../lib/suggest";

export const WV_SG_REASONS_CSS = `${WV_CONN_KINDS_CSS}
.wv-sg-reasons { flex: none; display: flex; }
.wv-sg-reasons > .wv-conn-show.wv-conn-show { align-self: center; flex-wrap: nowrap; }
.wv-sg-reasons .wv-conn-n { text-align: center; }
`;

export const wvSgReasonName = (k: WvSgReason): string => wvStr("weavero-suggested-reason", { reason: k }, null);

export interface WvSgReasonsOf {
    /** All suggestions, whatever is looked for: the room each number is given. */
    every: WvSgRow[];
    /** Those the buttons choose among: of the view, with the words looked for. */
    rows: WvSgRow[];
    st: WvScopeState;
    asked: WvSgAsked;
    hidden: boolean;
    /** The suggestions are being counted: its place is kept. */
    waits: boolean;
}

export class WvSgReasons {
    readonly host: HTMLElement;
    private sig = "";
    private most: { of: WvSgRow[]; n: Record<WvSgReason, number> } | null = null;
    private now: { of: WvSgRow[]; n: Record<WvSgReason, number> } | null = null;
    private last: WvSgReasonsOf | null = null;

    /** `ask`: opens the menu of what OpenAlex can be asked, under `at`. */
    constructor(doc: Document, private acts: { set: (st: WvScopeState) => void; ask: (at: HTMLElement) => void }) {
        this.host = wvHtmlEl(doc, "div", "wv-sg-reasons") as HTMLElement;
        this.host.setAttribute("role", "group");
        this.host.setAttribute("aria-label", wvStr("weavero-suggested-reasons", null, null));
    }

    draw(o: WvSgReasonsOf): void {
        const host = this.host, doc = host.ownerDocument;
        this.last = o;
        host.hidden = o.hidden;
        host.style.visibility = o.waits ? "hidden" : "";
        if (o.hidden) return;
        if (this.most?.of !== o.every) this.most = { of: o.every, n: wvSgReasonCounts(o.every) };
        if (this.now?.of !== o.rows) this.now = { of: o.rows, n: wvSgReasonCounts(o.rows) };
        const most = this.most.n, n = this.now.n, asked = WV_SG_REASONS.map((k) => o.asked[k]);
        const sig = JSON.stringify([WV_SG_REASONS.map((k) => [n[k], most[k]]), asked, o.st.inc, o.st.exc]);
        if (sig === this.sig) return;
        this.sig = sig;
        const ae = doc.activeElement as HTMLElement | null, had = ae && host.contains(ae) ? { kind: ae.dataset.kind, ring: ae.matches(":focus-visible") } : null;
        const btns = WV_SG_REASONS.map((kind, i) => ({ kind, name: [wvSgReasonName(kind), ...(asked[i] === "yes" ? [wvStr("weavero-suggested-count", { count: n[kind] }, null)] : [])].join("\n"), none: asked[i] !== "yes" || !n[kind], n: asked[i] === "yes" ? n[kind].toLocaleString() : "" }));
        const bar = wvConnKindsBar(doc, btns, o.st, (k, alt) => this.press(k as WvSgReason, alt));
        WV_SG_REASONS.forEach((k, i) => {
            const b = bar.querySelector<HTMLElement>(`[data-kind="${k}"]`)!, num = b.querySelector<HTMLElement>(".wv-conn-n");
            b.setAttribute("aria-label", btns[i].name.replace("\n", ", "));
            // As wide as its number can become: nothing moves while words are typed or another view is shown.
            if (num) num.style.minWidth = most[k].toLocaleString().length + "ch";
            if (asked[i] === "yes") return;
            b.dataset.wvSgAsked = asked[i];
            // What a filter's click does is said only of one that is chosen: a press lets go of it.
            const why = wvStr("weavero-suggested-reason-ask", { can: asked[i] }, null);
            b.title = this.held(k) ? b.title + "\n" + why : wvSgReasonName(k) + "\n" + why;
            b.setAttribute("aria-description", why);
            if (!this.held(k)) { b.removeAttribute("aria-pressed"); if (asked[i] === "no") b.setAttribute("aria-haspopup", "menu"); }
        });
        host.replaceChildren(bar);
        if (had) host.querySelector<HTMLElement>(`[data-kind="${had.kind}"]`)?.focus({ preventScroll: true, focusVisible: had.ring } as FocusOptions);
    }
    /** Chosen or hidden. */
    private held(k: WvSgReason): boolean { const st = this.last!.st; return st.inc.includes(k) || st.exc.includes(k); }

    private press(k: WvSgReason, alt: boolean): void {
        const o = this.last;
        if (!o) return;
        const at = this.host.querySelector<HTMLElement>(`[data-kind="${k}"]`);
        if (o.asked[k] === "yes") this.acts.set(wvScopeNext(o.st, k, alt));
        // Chosen in another window, or before the papers changed: a press lets go of it.
        else if (this.held(k)) this.acts.set({ inc: o.st.inc.filter((x) => x !== k), exc: o.st.exc.filter((x) => x !== k) });
        else if (at && o.asked[k] === "no") this.acts.ask(at);
    }

    /** The numbers under their icons, then the boxes closer, while `over` says that the bar has no room. */
    fit(over: () => boolean): void {
        const bar = this.host.firstElementChild;
        if (!bar || this.host.hidden) return;
        for (const a of ["data-under", "data-tight"]) bar.removeAttribute(a);
        for (const a of ["data-under", "data-tight"]) { if (!over()) return; bar.setAttribute(a, ""); }
    }
}
