// Module: the item pane of the Library Overview's page (MJT 2026-12-29 23:14, "Also put the item pane next to the items list at the bottom"): the one
// Weavero draws beside a researcher's Publications (people-ipane.ts, people-ipform.ts), here with the page as its host (people-iphost.ts). Beside
// the papers when they are below, under them when they are at the right (lib/page-frame.ts). It shows the paper selected; the landmark asked for,
// although it is not among the papers shown, and says so; of several papers how many; with none, how many the list shows.
//
// Drawn again when it is another paper, or when Zotero tells of a change of the one shown: not for a choice in the filters.

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import type { WvLoCtx } from "../lib/libover-types";
import { wvLivePlugin } from "../lib/live";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import type { WvPpWorkRowLike } from "./people-ipane";
import { WV_IP_CSS } from "./people-ipcss";
import { wvIpHostSet } from "./people-iphost";

const say = (id: string, args: Record<string, unknown> | null = null): string => wvStr("weavero-lo-" + id, args, null);
/** A message with a number: `n` for the plural, `t` as it is written. */
const many = (id: string, n: number): string => say(id, { n, t: n.toLocaleString(Zotero.locale || undefined) });
/** So long Zotero is quiet before the paper changed is drawn again. */
const QUIET = 80;
const TYPES = ["item", "item-tag", "collection-item", "collection", "file"] as const;

/** What the pane asks of its page: is it folded, fold it; its tab; the landmark that is not shown let go; drawn again, for a change of the paper. */
interface Host { shut(): boolean; setShut(on: boolean): void; tab(): string | null; close(): void; redraw(): void }
interface Live {
    _wvPeopleIpFill(win: Window, ip: HTMLElement, data: { r: WvPpWorkRowLike } | null): void;
    _wvPeopleIpMulti(win: Window, ip: HTMLElement, count: number): void;
    _wvPpIfDrop(ip: Element): void;
    _wvPpIfShutDraw(ip: Element): void;
    _wvPeopleTabOpen(win: Window, o: { personID: string }): unknown;
    _wvPeopleDB?: unknown;
    _wvPeopleOn(): boolean;
    _wvPeopleAllSync(): Array<{ id: string }>;
}
const live = (): Live | null => wvLivePlugin() as unknown as Live | null;

/** The pane's own rules inside the page alone (nested): the Researchers' sheet, in the same window, has its own of the same weight. */
export const WV_LO_IPANE_CSS = `[data-wv-libover] {
${WV_IP_CSS}
.wv-lo-ip.wv-lo-ip { grid-area: pane; height: auto; min-height: 0; max-height: none; margin: 0; }
.wv-pf-side[data-wv-pf-pane="under"] > .wv-lo-ip { border-inline-start: none; }
.wv-pf-side[data-wv-pf-pane="under"][data-wv-pf-still] > .wv-lo-ip { margin-top: -1px; border-top: var(--material-panedivider, 1px solid rgba(127,127,127,.3)); }
.wv-pf-side[data-wv-pf-pane="under"] > .wv-lo-ip > .wv-pp-ip-nav > [data-wv-pp-ip-act="toggle-pane"] { --wv-ip-nav: url("chrome://zotero/skin/20/universal/sidebar-bottom.svg"); transform: none; }
/* A pane as low as it is under the list: every icon in it, with a graphical abstract's too. */
.wv-pf-side[data-wv-pf-pane="under"] > .wv-lo-ip > .wv-pp-ip-nav:has(> :nth-child(7)) { gap: 2px; }
/* Lower than its icons: they keep their size and scroll. */
.wv-pf-side[data-wv-pf-pane="under"]:not([data-wv-pf-shut]) > .wv-lo-ip > .wv-pp-ip-nav { overflow: hidden auto; scrollbar-width: none; }
.wv-pf-side[data-wv-pf-pane="under"] > .wv-lo-ip > .wv-pp-ip-nav > .wv-pp-ip-navb { flex: none; }
/* Folded: its icons alone, beside the list or in a row under it, the button where the pane's edge was. */
.wv-pf-side[data-wv-pf-shut] > .wv-lo-ip > .wv-pp-ip-main { display: none; }
.wv-pf-side[data-wv-pf-shut] > .wv-lo-ip > .wv-pp-ip-nav { width: 36px; border-inline-start: none; padding-inline-start: 3px; }
.wv-pf-side[data-wv-pf-shut][data-wv-pf-pane="under"] > .wv-lo-ip > .wv-pp-ip-nav { flex: 1 1 0; flex-direction: row; justify-content: flex-end; gap: 6px; width: auto; padding: 0 4px; }
.wv-pf-side[data-wv-pf-shut][data-wv-pf-pane="under"] > .wv-lo-ip > .wv-pp-ip-nav > [data-wv-pp-ip-act="toggle-pane"] { order: 9; margin-inline-start: 8px; }
.wv-pf-side[data-wv-pf-shut][data-wv-pf-pane="under"] > .wv-lo-ip > .wv-pp-ip-nav > .wv-pp-ip-navline { display: none; }
/* Under the list of a narrow page it does not fold, as the Researchers' (people-ipform.ts). */
.wv-pf[data-wv-pf-place="below"] > .wv-pf-side[data-wv-pf-pane="under"] > .wv-lo-ip > .wv-pp-ip-nav[data-wv-idle] { display: none; }
.wv-pf[data-wv-pf-place="below"] > .wv-pf-side[data-wv-pf-pane="under"] > .wv-lo-ip > .wv-pp-ip-nav > :is([data-wv-pp-ip-act="toggle-pane"], .wv-pp-ip-navline) { display: none; }
/* Over a paper that is not among those shown; its × as that of what is chosen (chosen-line.ts). */
.wv-lo-away { flex: none; display: flex; align-items: center; gap: 6px; min-width: 0; margin-bottom: 6px; padding: 2px 3px 2px 7px; border-radius: 5px; background: var(--fill-quinary); }
.wv-lo-away:-moz-locale-dir(rtl) { padding: 2px 7px 2px 3px; }
.wv-lo-away > span { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wv-lo-away > button { appearance: none; flex: none; width: 18px; height: 18px; min-height: 0; margin: 0; padding: 0; border: 0; border-radius: 4px; background: none; color: inherit; font: inherit; font-size: 1.1em; line-height: 1; opacity: .6; }
.wv-lo-away > button:hover { opacity: 1; background-color: var(--fill-quinary); }
}
`;

/** Of the copies of a paper, those Zotero still has; of a library it has not loaded they are taken for there. */
function there(ids: readonly number[]): number[] {
    return ids.filter((id) => {
        let it: Zotero.Item | false | null = null;
        try { it = Zotero.Items.get(id) as Zotero.Item | false; }
        catch (e) { return true; /* ignored: not loaded yet, the pane says so and waits for it */ }
        return !!it && !it.deleted;
    });
}
/** The pane shows and opens the first of the copies: one that has a PDF, as in References (refs.ts _wvRefsOrder), else an EPUB. */
function pdfFirst(ids: number[]): number[] {
    const kind = (id: number): number => {
        try { const a = Zotero.Items.get(id) as Zotero.Item | false; return !a || a.deleted ? 2 : a.isPDFAttachment() ? 0 : a.isEPUBAttachment() ? 1 : 2; }
        catch (e) { return 2; /* ignored: not loaded yet, asked again once it is (fresh) */ }
    };
    const rank = (id: number): number => Math.min(2, ...kidsOf(id).map(kind));
    return ids.length < 2 ? ids : ids.map((id) => ({ id, no: rank(id) })).sort((a, b) => a.no - b.no).map((x) => x.id);
}
/** The paper `p` of the index as the pane takes one: what the index knows of it, for a copy that is not loaded; the rest is read from the copies. */
function rowOf(c: WvLoCtx, p: number, ids: number[]): WvPpWorkRowLike {
    const { ix } = c, authors: string[] = [];
    for (let i = ix.who.at[p]; i < ix.who.at[p + 1]; i++) authors.push(ix.people[ix.who.v[i]].name);
    return { w: { id: "item-" + ids[0], doi: "", title: ix.title[p] || say("no-title"), year: ix.year[p] || null, venue: ix.pub[p], authors, nAuthors: authors.length }, ids, kind: "lib", type: ix.types[ix.type[p]] || "", venue: ix.pub[p], volume: "", issue: "", pages: "", url: "" };
}

export class WvLoPane {
    /** What it shows, in a word; "": nothing yet. */
    private sig = "";
    /** The same word for these copies, in their order. */
    private sign: (ids: readonly number[]) => string = () => "";
    private old = false;
    /** Of the paper shown: its copies, and what hangs on them. */
    private ids: number[] = [];
    private kids: Set<number> = new Set();
    private n = 0;
    private away = false;
    private timer: unknown = null;
    private watch: string | null;

    constructor(private win: Window, private ip: HTMLElement, private host: Host) {
        wvIpHostSet(ip, {
            ctx: (w) => ({ wvLib: false, itemID: 0, _window: w, tabID: host.tab(), type: "pdf" }),
            label: () => say("ip-label"),
            none: () => ({ text: many("ip-count", this.n), n: this.n }),
            many: (n) => many("ip-selected", n),
            shut: () => host.shut(),
            setShut: (_w, on) => host.setShut(on),
            mark: () => { /* The frame says it (lib/page-frame.ts). */ },
            // Its library is loaded: which copy has a PDF is known now, and what hangs on them.
            fresh: (r) => {
                const ids = pdfFirst(there(r.ids || []));
                if (!ids.length) return { ...r };
                this.ids = ids;
                this.kids = new Set(ids.flatMap(kidsOf));
                this.sig = this.sign(ids);
                return { ...r, ids };
            },
            // Of papers one has: as Zotero's own item pane, which has it for a feed's alone.
            why: false,
            person: (w, id) => { const P = live(); if (P) P._wvPeopleTabOpen(w, { personID: id }); },
            over: (head) => this.over(head),
        });
        this.watch = Zotero.Notifier.registerObserver({ notify: (event: string, type: string, ids: Array<string | number>) => { try { if (this.mine(event, type, ids || [])) this.soon(); } catch (e) { Zotero.logError(e as Error); } } } as unknown as Parameters<typeof Zotero.Notifier.registerObserver>[0], TYPES as unknown as Parameters<typeof Zotero.Notifier.registerObserver>[1], "weavero-libover-pane");
    }

    stop(): void {
        if (this.watch !== null) Zotero.Notifier.unregisterObserver(this.watch);
        this.watch = null;
        wvClearTimeout(this.timer);
        this.timer = null;
        this.clear();
    }
    clear(): void {
        const P = live();
        if (P && this.sig) P._wvPpIfDrop(this.ip);
        this.ip.textContent = "";
        this.sig = "";
        this.ids = [];
        this.kids.clear();
    }
    /** Folded or not, said on its button. */
    fold(): void { const P = live(); if (P && this.sig) P._wvPpIfShutDraw(this.ip); }

    /** `picked`: the papers selected, by their places in the index; `away`: the landmark that is not among the papers shown, -1 for none. */
    draw(c: WvLoCtx, picked: readonly number[], away: number): void {
        const P = live(), { ip, win } = this;
        if (!P) return;
        this.n = c.got.papers.length;
        const p = away >= 0 ? away : picked.length === 1 ? picked[0] : -1, ids = p < 0 ? [] : pdfFirst(there(c.ix.ids[p]));
        // Who has a page: the marks of its authors, editors, ...
        const kept = ids.length && P._wvPeopleDB && P._wvPeopleOn() ? P._wvPeopleAllSync().map((r) => r.id).join() : "";
        const lead = away >= 0 ? "away " + this.n + " " : "one ", sign = (l: readonly number[]): string => lead + l.join() + " " + kept;
        const sig = ids.length ? sign(ids) : picked.length > 1 ? "many " + picked.length : "none " + this.n;
        if (sig === this.sig && !this.old) return;
        const same = ids.some((id) => this.ids.includes(id)), was = same ? this.stand() : null;
        this.sig = sig;
        this.sign = sign;
        this.old = false;
        this.ids = ids;
        this.away = away >= 0 && ids.length > 0;
        this.kids = new Set(ids.flatMap(kidsOf));
        if (ids.length) P._wvPeopleIpFill(win, ip, { r: rowOf(c, p, ids) });
        else if (picked.length > 1) P._wvPeopleIpMulti(win, ip, picked.length);
        else P._wvPeopleIpFill(win, ip, null);
        if (was) was();
    }

    /** Where the user is in the pane, to be there again after the same paper is drawn anew: how far down, and on what the keys are. */
    private stand(): () => void {
        const { ip } = this, top = ip.querySelector(".wv-pp-ip-body")?.scrollTop || 0, on = ip.ownerDocument.activeElement, el = on && ip.contains(on) ? on : null;
        const key = el && ["data-wv-pp-ip-act", "data-wv-ip-nav", "data-wv-pp-ip-child", "data-wv-pp-ip-link"].find((k) => el.hasAttribute(k)), at = key && el ? "[" + key + "='" + el.getAttribute(key) + "']" : "";
        return () => {
            const body = ip.querySelector(".wv-pp-ip-body");
            if (body && top) body.scrollTop = top;
            // What had the keys is gone, or has no name: they stay in the pane.
            if (el) ((at && ip.querySelector<HTMLElement>(at)) || Array.from(ip.querySelectorAll<HTMLElement>(".wv-pp-ip-nav > button:not([disabled])")).find((b) => b.getClientRects().length))?.focus({ preventScroll: true });
        };
    }
    private over(head: HTMLElement): void {
        if (!this.away) return;
        const doc = this.ip.ownerDocument, box = wvHtmlEl(doc, "div", "wv-lo-away", undefined, head) as HTMLElement, s = wvHtmlEl(doc, "span", "", many("fact-away", this.n), box) as HTMLElement, b = wvHtmlEl(doc, "button", "", "×", box) as HTMLElement;
        s.setAttribute("role", "status");
        s.title = s.textContent || "";
        b.title = say("fact-away-close");
        b.setAttribute("aria-label", b.title);
        b.addEventListener("click", () => this.host.close());
    }

    // ---- the paper followed ----------------------------------------------------------------------

    /** Does what Zotero tells touch the paper shown? */
    private mine(event: string, type: string, ids: ReadonlyArray<string | number>): boolean {
        if (!this.ids.length || event === "redraw") return false;
        const half = (i: number): boolean => ids.some((x) => this.ids.includes(Number(String(x).split("-")[i])));
        switch (type) {
            case "item-tag": return half(0);
            case "collection-item": return half(1);
            // A name, or one that is gone.
            case "collection": return event === "modify" || event === "delete" || event === "trash";
        }
        return ids.some((x) => {
            const id = Number(x);
            if (this.ids.includes(id) || this.kids.has(id)) return true;
            // A file or a note that is new, or came from another paper.
            const it = event === "add" || event === "modify" ? Zotero.Items.get(id) as Zotero.Item | false : false;
            return !!it && !!it.parentItemID && this.ids.includes(Number(it.parentItemID));
        });
    }
    private soon(): void {
        wvClearTimeout(this.timer);
        this.timer = wvTimeout(() => { this.timer = null; this.old = true; this.host.redraw(); }, QUIET);
    }
}
/** The files and the notes of the item `id`, once it is loaded. */
function kidsOf(id: number): number[] {
    try { const it = Zotero.Items.get(id) as Zotero.Item | false; return it && it.isRegularItem() ? it.getAttachments().concat(it.getNotes()) : []; }
    catch (e) { return []; /* ignored: not loaded yet, nothing to follow */ }
}
