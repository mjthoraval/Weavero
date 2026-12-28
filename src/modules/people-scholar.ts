// Is this their Google Scholar profile? (gscheck140, MJT 2026-12-22 15:19: "Make sure that the user should confirm if the
// profile found is not sure. Could you use the publications on the profile to validate if it is the right one?")
//
//   - When: a profile the user saves by its address (people.ts, the form of a profile elsewhere), or one that Wikidata or
//     ORCID gave at a look-up the user clicked, for that one researcher. Its first page is read ONCE, the one robots.txt
//     allows; never at startup, never while a list of researchers is updated, never a second time for the same profile --
//     what the page said is kept in the researcher's cache and compared again there when more of their works are known.
//   - Sure (lib/people-gscheck.ts: the name fits and enough of its publications are known to be theirs): kept without a
//     question, why in its tooltip.
//   - Not sure: the question, where the profile is shown -- on its line of the Identifiers and Profiles (gsqrow141), on the
//     Data Sources page, or in the form it was typed in, before it is saved. The user's Yes is enough, their No is for good.
//   - The figures of that page (h-index, i10-index, citations) are kept with it: shown once the profile is theirs, without
//     another request. So are the position, the institution, the homepage and the research topics its head says (gsfacts140).
//
// Mixed onto WeaveroPlugin.prototype after people-sources-page.ts (index.ts).

import { wvCoWhy } from "../lib/cited-online";
import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvNetOn } from "../lib/net-gate";
import { wvHtmlEl } from "../lib/dom";
import { wvPpCacheOf } from "../lib/people-asked";
import { WV_PP_SOURCES, WvPpLine, WvPpRecord, WvPpSource, wvPpAct, wvPpEdit, wvPpScholarOf, wvPpToday } from "../lib/people-record";
import { WV_PP_API, WvPpScholar, WvPpWork, wvPpScholarFigures, wvPpScholarLinks } from "../lib/people-sources";
import { WvPpScholarAsk, WvPpScholarCheck, WvPpScholarPage, wvPpScholarAgainst, wvPpScholarAsks, wvPpScholarBack, wvPpScholarCheck, wvPpScholarGave, wvPpScholarNot, wvPpScholarPage, wvPpScholarSettle, wvPpScholarTell, wvPpScholarVerdict } from "../lib/people-gscheck";
import { WV_PP_SCHOLAR_PAGES, WvPpGsStatus } from "../lib/people-look-two";

declare const Zotero: {
    debug(s: string): void;
    Items: { getAsync(ids: number[]): Promise<Array<{ getField(f: string): string }>> };
};

/** Titles of the libraries' items compared, at most. */
const ITEMS_MAX = 2000;

interface ScCache { works?: WvPpWork[]; scholar?: WvPpScholar; scholarChecks?: Record<string, WvPpScholarCheck>; [k: string]: unknown }
interface ScHost {
    _wvPeopleGetRec(id: string): WvPpRecord | null;
    _wvPeopleCacheRead(id: string): Promise<ScCache | null>;
    _wvPeopleCacheWrite(id: string, doc: ScCache): Promise<void>;
    _wvPeopleSave(recs: WvPpRecord[]): Promise<unknown>;
    _wvPeopleItemsByName(last: string, first: string, rec?: WvPpRecord): Promise<number[]>;
    _wvPeopleGetText(url: string): Promise<string>;
    _wvPeopleScholarRedraw(id: string): void;
    _launchURL(url: string): void;
    _wvPeopleRootOf(win: Window): HTMLElement | null;
    _wvPeopleSourcesClose(win: Window): void;
    _wvPeopleIdLinesReveal(win: Window): void;
    _wvPpGsStatus?: Map<string, WvPpGsStatus>;
}
type ScLive = ScHost & _PeopleScholarMixin;
const live = (): ScLive | null => wvLivePlugin() as ScLive | null;
const errText = (e: unknown): string => wvCoWhy(e).text;

/** The answers of the question asked before an address the user gave is saved. */
export interface WvPpScholarForm { yes: () => void; no: () => void; cancel: () => void; ask: { focus: boolean } }
/** The questions whose words are open, in each window. */
const opened = new WeakMap<Window, Set<string>>();

/** What a choice of profile changes besides its own lines (_wvPeopleScholarWas). */
export interface WvPpScholarWas { gave: WvPpLine[]; checks?: Record<string, WvPpScholarCheck> | null; fig?: WvPpScholar | null }

/** What a check gave, as Look Up What Is Missing says it (weavero-people-ds-gave). */
export type WvPpScholarGot = Array<{ what: string; n?: number; of?: number }>;

/** In the People tab's sheet (people.ts). */
export const WV_PP_GSQ_CSS = `
.wv-pp-gsq { display: flex; flex-direction: column; gap: 3px; max-width: 46em; line-height: 1.4; }
.wv-pp-gsq-t { font-weight: 600; }
.wv-pp-gsq-who { overflow-wrap: anywhere; }
.wv-pp-gsq-list { margin: 0; padding: 0; padding-inline-start: 1.4em; color: var(--fill-secondary, GrayText); }
.wv-pp-gsq-list > li { overflow-wrap: anywhere; }
.wv-pp-gsq-btns { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 3px; }
/* On one line, beside the profile's id: more words in these selectors than in the values' own (people.ts), which would
   put them side by side with a dot between. */
.wv-pp-main .wv-pp-fvals[data-wv-pp-fact] > .wv-pp-val[data-wv-pp-gsq][data-wv-pp-gsv] { display: flex; flex: 1 1 100%; align-items: baseline; }
.wv-pp-main .wv-pp-fvals[data-wv-pp-fact] > .wv-pp-val[data-wv-pp-gsq][data-wv-pp-gsv]::after { content: none !important; }
.wv-pp-gsq-row { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; }
:is(.wv-pp-val, .wv-pp-gsq-row) > .wv-pp-gsq-btns { flex: 0 1 auto; gap: 2px 4px; margin: 0; }
/* Its words on the edge of the line when it goes under the id: the mark's padding is out of it. */
.wv-pp-gsq-state { flex: 0 1 auto; min-width: 0; margin-inline-start: -4px; }
.wv-pp-gsq-mark { appearance: none; display: inline-flex; align-items: baseline; gap: 4px; max-width: 100%; margin: -1px 0; padding: 0 4px; border: none; border-radius: 5px; text-align: start;
  font: inherit; font-size: 0.92em; color: var(--fill-secondary, GrayText); background: transparent; cursor: default; }
.wv-pp-gsq-mark > span, .wv-pp-gsq-state ~ .wv-pp-gsq-btns > button { min-width: 0; overflow-wrap: anywhere; }
.wv-pp-gsq-mark::after { content: ""; flex: none; align-self: center; width: 8px; height: 8px; background: url("chrome://zotero/skin/8/universal/chevron-8.svg") center / 8px no-repeat;
  -moz-context-properties: fill, stroke; fill: currentColor; stroke: currentColor; transform: rotate(-90deg); }
.wv-pp-gsq-mark:-moz-locale-dir(rtl)::after { transform: rotate(90deg); }
.wv-pp-gsq-mark[aria-expanded="true"]::after { transform: none; }
/* Said without opening anything. */
.wv-pp-gsq-mark[data-wv-pp-gsq-mark="not"] { font-weight: 600; color: var(--fill-primary, CanvasText); }
.wv-pp-gsq-mark:is(:hover, [aria-expanded="true"]) { color: var(--fill-primary, CanvasText); background: var(--fill-quinary, rgba(127,127,127,.12)); }
.wv-pp-gsq-mark:hover:active { background: var(--fill-quarternary, rgba(127,127,127,.2)); }
.wv-pp-gsq-mark:focus-visible { outline: var(--focus-border, 2px solid AccentColor); outline-offset: 0; }
.wv-pp-gsq-more { flex: 1 0 100%; box-sizing: border-box; min-width: 0; max-width: 46em; margin: 2px 0 5px; line-height: 1.4; }
.wv-pp-gsq-more[hidden] { display: none; }
`;

/** "18 of its 20 listed publications are theirs": why a profile is kept without a question. */
export const wvPpScholarWhy = (c: { n: number; of: number }): string => wvStr("weavero-people-gsq-sure", { count: c.n, of: c.of }, null);

class _PeopleScholarMixin {
    /** The titles of the works known to be theirs: OpenAlex's list, the items of the libraries by their name. */
    async _wvPeopleScholarKnown(rec: WvPpRecord): Promise<string[]> {
        const P = this as unknown as ScLive;
        const cache = wvPpCacheOf(rec, await P._wvPeopleCacheRead(rec.id));
        const out = (cache && Array.isArray(cache.works) ? cache.works : []).map((w) => String((w && w.title) || ""));
        try {
            const ids = (await P._wvPeopleItemsByName(rec.last, rec.first, rec)).slice(0, ITEMS_MAX);
            for (const it of ids.length ? await Zotero.Items.getAsync(ids) : []) { try { out.push(String(it.getField("title") || "")); } catch (e) {} }
        }
        catch (e) { Zotero.debug("[Weavero] people scholar items err: " + errText(e)); }
        return out.filter(Boolean);
    }

    /** Profile `user`'s first page read, and compared with researcher `id`. `error`: why it was not read. */
    async _wvPeopleScholarCheck(id: string, user: string): Promise<{ check: WvPpScholarCheck; error: string } | null> {
        const P = this as unknown as ScLive;
        let page: WvPpScholarPage | null = null, fig: WvPpScholar | null = null, none: "refused" | "error" = "refused", error = "";
        try {
            const html = await (live() || P)._wvPeopleGetText(WV_PP_API.scholarProfile(user));
            page = wvPpScholarPage(html);
            fig = wvPpScholarFigures(html, user, wvPpToday());
        }
        catch (e) { error = errText(e); if (!/\b(429|403)\b/.test(error)) none = "error"; }
        const rec = (live() || P)._wvPeopleGetRec(id);
        if (!rec) return null;
        const check = wvPpScholarCheck(page, rec, page ? await this._wvPeopleScholarKnown(rec) : [], user, wvPpToday(), none);
        if (fig) check.fig = fig;
        return { check, error };
    }

    /** What check `c` of profile `user` changes: the record (`word`: the user gave it or said yes; a sure check confirms it),
     *  its figures and what its head says once it is theirs (returns how many new values), and the check kept while there is something to ask or to compare again. */
    async _wvPeopleScholarTake(id: string, user: string, c: WvPpScholarCheck | null, word: boolean): Promise<number> {
        const P = (live() || this) as unknown as ScLive;
        const rec = P._wvPeopleGetRec(id);
        if (!rec) return 0;
        const before = JSON.stringify(rec.lines);
        if (word && !wvPpAct(rec, "scholar", user, "keep")) wvPpEdit(rec, "scholar", user, wvPpToday());
        const sure = !!c && wvPpScholarSettle(rec, c);
        const cur = (await P._wvPeopleCacheRead(id)) || { v: 1 };
        const all = Object.assign({}, cur.scholarChecks || {}, c ? { [user]: c } : {});
        const theirs = wvPpScholarOf(rec) === user && !wvPpScholarLinks(rec).length;
        const kept = rec.lines.some((l) => l.fact === "scholar" && l.value === user && l.status === "chosen");
        if (sure || kept) delete all[user];
        // Only of the profiles the record still holds.
        for (const k of Object.keys(all)) if (!rec.lines.some((l) => l.fact === "scholar" && l.value === k && l.status !== "rejected")) delete all[k];
        const said: Partial<WvPpScholarCheck> = c || (cur.scholarChecks || {})[user] || {};
        const fig = theirs ? said.fig : undefined;
        // Its position, institution, homepage and topics: once the profile is sure, or the user's.
        const told = theirs && (sure || kept) ? wvPpScholarTell(rec, said.about, user, wvPpToday()) : 0;
        await P._wvPeopleCacheWrite(id, Object.assign({}, cur, { scholarChecks: all }, fig ? { scholar: fig } : {}));
        if (JSON.stringify(rec.lines) !== before) await P._wvPeopleSave([rec]);
        return told;
    }

    /** After a look-up the user clicked for researcher `id`: the profile it gave, checked. Null when there is none to check;
     *  `on`: called with a profile before its page is read, and again when Google Scholar refused it (`refused`): it is not
     *  asked for another one then, a robot check is for every page. */
    async _wvPeopleScholarArrived(id: string, on?: (user: string, refused?: boolean) => void): Promise<WvPpScholarGot | null> {
        const P = this as unknown as ScLive;
        const rec = P._wvPeopleGetRec(id);
        const st = P._wvPpGsStatus || (P._wvPpGsStatus = new Map());
        const was = st.get(id);
        if (!rec || (was && was.busy)) return null;
        const cache = await P._wvPeopleCacheRead(id);
        const had = (cache && cache.scholarChecks) || {};
        const users = wvPpScholarAsks(rec, had).map((q) => q.user);
        const own = wvPpScholarOf(rec);
        // One that ORCID gives, not checked yet. The user's own word is never checked behind them.
        if (own && !users.length && !rec.lines.some((l) => l.fact === "scholar" && l.value === own && (l.status === "chosen" || l.check))) users.push(own);
        if (!users.length || (!wvNetOn("scholar") && !users.some((u) => had[u] && !had[u].none))) return null;
        let read = 0, refused = false, out: WvPpScholarGot | null = null;
        for (const user of users) {
            const h = had[user];
            let c: WvPpScholarCheck | null = null;
            // Its page was read before: compared again with what is known now, nothing asked.
            if (h && !h.none) c = Object.assign(wvPpScholarCheck(h, rec, await this._wvPeopleScholarKnown(rec), user, h.date), h.fig ? { fig: h.fig } : {});
            // Turned off in Settings (netset141): no page is read.
            else if (!refused && read < WV_PP_SCHOLAR_PAGES && wvNetOn("scholar")) {
                read++;
                if (on) on(user);
                st.set(id, { busy: true, msg: "", last: was });
                P._wvPeopleScholarRedraw(id);
                const r = await this._wvPeopleScholarCheck(id, user);
                c = r && r.check;
                refused = !!c && c.none === "refused";
                if (refused && on) on(user, true);
            }
            const lp = live() || P;
            if (!c || !lp._wvPeopleGetRec(id)) break;
            const told = await lp._wvPeopleScholarTake(id, user, c, false);
            const v = wvPpScholarVerdict(c);
            if (v === "sure") { out = [{ what: "checked", n: c.shared, of: c.listed }, ...(told ? [{ what: "values", n: told }] : []), ...(c.fig ? [{ what: "figures" }] : [])]; break; }
            const asked = wvPpScholarAsks(lp._wvPeopleGetRec(id)!, { [user]: c }).some((q) => q.user === user);
            out = [...(c.none ? [{ what: c.none === "refused" ? "refused" : "failed" }] : []), ...(asked ? [{ what: "profile" }] : c.fig ? [{ what: "figures" }] : [])];
        }
        const lp = live() || P;
        (lp._wvPpGsStatus || (lp._wvPpGsStatus = new Map())).set(id, refused ? { busy: false, msg: wvStr("weavero-people-gs-failed", { why: "refused", error: "" }, null), date: wvPpToday() } : { busy: false, msg: "" });
        lp._wvPeopleScholarRedraw(id);
        return out && out.length ? out : null;
    }

    /** The user's word on profile `user`: theirs (kept, with the figures its page already gave), or not, for good. */
    async _wvPeopleScholarSay(id: string, user: string, theirs: boolean): Promise<void> {
        const P = this as unknown as ScLive;
        const rec = P._wvPeopleGetRec(id);
        if (!rec) return;
        if (theirs) await this._wvPeopleScholarTake(id, user, null, true);
        else {
            wvPpScholarNot(rec, user, wvPpToday());
            await P._wvPeopleSave([rec]);
            await this._wvPeopleScholarTake(id, user, null, false);
        }
        P._wvPeopleScholarRedraw(id);
    }

    /** Before a choice of profile in the Sources disagree tab: what the profiles' pages gave, their checks and figures. */
    async _wvPeopleScholarWas(id: string): Promise<WvPpScholarWas> {
        const P = this as unknown as ScLive, rec = P._wvPeopleGetRec(id), gave = rec ? wvPpScholarGave(rec) : [];
        const c = await P._wvPeopleCacheRead(id);
        return { gave, checks: c && c.scholarChecks, fig: c && c.scholar };
    }

    /** That choice undone: all this back. Without the checks, the next look-up read the profile's page a second time. */
    async _wvPeopleScholarUndo(id: string, was: WvPpScholarWas): Promise<void> {
        const P = this as unknown as ScLive, rec = P._wvPeopleGetRec(id);
        if (!rec) return;
        wvPpScholarBack(rec, was.gave);
        const c = await P._wvPeopleCacheRead(id);
        if (!c) return;
        const now: ScCache = { ...c };
        if (was.checks) now.scholarChecks = was.checks; else delete now.scholarChecks;
        if (was.fig) now.scholar = was.fig; else delete now.scholar;
        await P._wvPeopleCacheWrite(id, now);
    }

    /** What is said of profile `q`: whose page it is, what of it is known here and who gave it, its first titles. */
    _wvPeopleScholarSaid(q: WvPpScholarAsk): { who: string; line: string; first: string; titles: string[] } {
        const c = q.check;
        const say = (kind: string) => wvStr("weavero-people-gsq-line", { kind, count: c ? c.shared : 0, of: c ? c.listed : 0 }, null);
        const lines: string[] = [];
        if (!c) lines.push(say("unread"));
        else if (c.none) lines.push(say(c.none));
        else {
            if (!c.fits) lines.push(say("name"));
            lines.push(say(!c.listed ? "empty" : !c.known ? "nothing" : c.shared ? "some" : "none"));
        }
        if (q.sources.length) lines.push(wvStr("weavero-people-ds-cand", { sources: q.sources.map((k) => (WV_PP_SOURCES[k as WvPpSource] || { name: k }).name).join(", ") }, null));
        return { who: c && c.name ? [c.name, c.position].filter(Boolean).join(" · ") : "", line: lines.join(" "), first: say("titles"), titles: c ? c.titles.slice(0, 3) : [] };
    }

    /** Those words, in `parent`. */
    _wvPeopleScholarSaidIn(parent: HTMLElement, q: WvPpScholarAsk) {
        const doc = parent.ownerDocument, t = this._wvPeopleScholarSaid(q);
        if (t.who) wvHtmlEl(doc, "div", "wv-pp-gsq-who", t.who, parent).setAttribute("data-wv-pp-gsq-who", "");
        wvHtmlEl(doc, "div", "wv-pp-muted", t.line, parent).setAttribute("data-wv-pp-gsq-line", "");
        if (!t.titles.length) return;
        wvHtmlEl(doc, "div", "wv-pp-muted", t.first, parent);
        const ul: HTMLElement = wvHtmlEl(doc, "ul", "wv-pp-gsq-list", undefined, parent);
        for (const x of t.titles) wvHtmlEl(doc, "li", undefined, x, ul);
    }

    /** `box` is the question about profile `q`: its name for a screen reader, its verdict. */
    _wvPeopleScholarBox(box: HTMLElement, q: WvPpScholarAsk) {
        box.setAttribute("role", "group");
        box.setAttribute("aria-label", wvStr("weavero-people-gsq-title", null, null));
        box.setAttribute("data-wv-pp-gsq", q.user);
        box.setAttribute("data-wv-pp-gsv", q.check ? wvPpScholarVerdict(q.check) : "unread");
    }

    /** Open Profile / Yes / No, in `parent`. `short`: "Yes" alone, its whole words in the tooltip. `form`: its own answers,
     *  and Cancel. Returns the first. */
    _wvPeopleScholarBtns(win: Window, parent: HTMLElement, rec: WvPpRecord, q: WvPpScholarAsk, short: boolean, form?: WvPpScholarForm): HTMLElement {
        const btns: HTMLElement = wvHtmlEl(win.document, "span", "wv-pp-gsq-btns", undefined, parent);
        const word = (act: string) => wvStr("weavero-people-gsq-act", { act }, null);
        const button = (act: string, label: string, fn: (e: MouseEvent) => void) => {
            const b: HTMLElement = wvHtmlEl(win.document, "button", "wv-pp-vbtn", label, btns);
            b.setAttribute("type", "button");
            b.setAttribute("data-wv-pp-gsa", act);
            b.setAttribute("data-wv-pp-focus", "gsq-" + act + "-" + q.user);
            b.addEventListener("click", fn);
            return b;
        };
        const say = (theirs: boolean) => (e: MouseEvent) => {
            const lp = live(), ring = (e.currentTarget as HTMLElement).matches(":focus-visible");
            if (lp) lp._wvPeopleScholarSay(rec.id, q.user, theirs).then(() => { const now = live(); if (now) now._wvPeopleScholarFocus(win, ring); })
                .catch((er: unknown) => Zotero.debug("[Weavero] people scholar say err: " + errText(er)));
        };
        const open = button("open", word("open"), () => { const lp = live(); if (lp) lp._launchURL(q.url); });
        open.setAttribute("title", q.url);
        open.setAttribute("data-wv-url", q.url);
        const yes = button("yes", word(short ? "short" : "yes"), form ? form.yes : say(true));
        if (short) yes.setAttribute("title", word("yes"));
        button("no", word("no"), form ? form.no : say(false));
        if (form) button("cancel", wvStr("weavero-common-cancel", null, null), form.cancel);
        return open;
    }

    /** The answer given, its buttons are gone with the keyboard: on the profile's line, else on what stands in its place. */
    _wvPeopleScholarFocus(win: Window, ring: boolean) {
        const P = this as unknown as ScLive, ae = win.document.activeElement, root = P._wvPeopleRootOf(win);
        if (!root || (ae && ae !== win.document.body && ae !== win.document.documentElement)) return;
        const el = root.querySelector<HTMLElement>("[data-wv-pp-focus='id-scholar']") || root.querySelector<HTMLElement>("[data-wv-pp-focus='il-gs-add']");
        if (el) el.focus({ preventScroll: true, focusVisible: ring } as FocusOptions);
    }

    /** The question on one line (gsqrow141), in `row`, which holds the profile's id: a mark, "not confirmed" or "probably not
     *  theirs", and the buttons. The mark's tooltip says the rest, a click on it opens it under the line, with the first
     *  titles. `edit`: the row's own Keep and Reject answer. */
    _wvPeopleScholarLine(win: Window, row: HTMLElement, rec: WvPpRecord, q: WvPpScholarAsk, o: { edit?: boolean; busy?: boolean; form?: WvPpScholarForm }) {
        const doc = win.document, c = q.check, key = rec.id + " " + q.user;
        this._wvPeopleScholarBox(row, q);
        const against = !!c && wvPpScholarAgainst(c), wait = !!o.busy && (!c || !!c.none);
        const put = (el: HTMLElement) => { el.setAttribute("data-wv-pp-il", "scholar"); return el; };
        const status = put(wvHtmlEl(doc, "span", "wv-pp-gsq-state", undefined, undefined));
        status.setAttribute("role", "status");
        const mark: HTMLElement = wvHtmlEl(doc, "button", "wv-pp-gsq-mark", undefined, status);
        wvHtmlEl(doc, "span", undefined, wvStr("weavero-people-gsq-mark", { kind: against ? "not" : wait ? "busy" : "open" }, null), mark);
        mark.setAttribute("type", "button");
        mark.setAttribute("data-wv-pp-gsq-mark", against ? "not" : "open");
        mark.setAttribute("data-wv-pp-focus", "gsq-mark-" + q.user);
        const t = this._wvPeopleScholarSaid(q);
        mark.setAttribute("title", [t.who, t.line].filter(Boolean).join("\n"));
        const link = row.querySelector(":scope > :is(.wv-pp-vtext, .wv-pp-gsq-ask)");
        row.insertBefore(status, link ? link.nextSibling : null);
        // After "probably not theirs" a bare "Yes" reads as "yes, not theirs": its whole words then.
        const first = o.edit ? null : this._wvPeopleScholarBtns(win, row, rec, q, !against, o.form);
        if (first) put(first.parentElement as HTMLElement);
        const more = put(wvHtmlEl(doc, "div", "wv-pp-gsq-more", undefined, row));
        more.id = "wv-pp-gsq-more-" + q.user;
        more.setAttribute("data-wv-pp-gsq-more", "");
        this._wvPeopleScholarSaidIn(more, q);
        mark.setAttribute("aria-controls", more.id);
        const open = opened.get(win) || new Set<string>();
        opened.set(win, open);
        const show = () => { mark.setAttribute("aria-expanded", open.has(key) ? "true" : "false"); more.hidden = !open.has(key); };
        mark.addEventListener("click", () => { if (!open.delete(key)) open.add(key); show(); });
        show();
        if (!o.form) return;
        const form = o.form;
        row.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); form.cancel(); } });
        if (form.ask.focus && first) win.setTimeout(() => { try { if (form.ask.focus && first.isConnected) { form.ask.focus = false; first.focus(); } } catch (e) {} }, 0);
    }

    /** The question whole, in `parent`, for the Data Sources page: its title, its words, its buttons. */
    _wvPeopleScholarQuestion(win: Window, parent: HTMLElement, rec: WvPpRecord, q: WvPpScholarAsk): HTMLElement {
        const doc = win.document, box: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-gsq", undefined, parent);
        this._wvPeopleScholarBox(box, q);
        const text: HTMLElement = wvHtmlEl(doc, "div", undefined, undefined, box);
        text.setAttribute("role", "status");
        wvHtmlEl(doc, "div", "wv-pp-gsq-t", wvStr("weavero-people-gsq-title", null, null), text);
        this._wvPeopleScholarSaidIn(text, q);
        this._wvPeopleScholarBtns(win, box, rec, q, false);
        return box;
    }

    /** From the Data Sources page to the line of profile `user`, the keyboard on its mark. */
    _wvPeopleScholarShow(win: Window, user: string) {
        const P = this as unknown as ScLive;
        P._wvPeopleSourcesClose(win);
        P._wvPeopleIdLinesReveal(win);
        const root = P._wvPeopleRootOf(win), el = root && root.querySelector<HTMLElement>("[data-wv-pp-focus='gsq-mark-" + win.CSS.escape(user) + "']");
        if (el) { el.scrollIntoView({ block: "nearest" }); el.focus({ preventScroll: true }); }
    }
}

const _gsDescriptors: PropertyDescriptorMap = Object.getOwnPropertyDescriptors(_PeopleScholarMixin.prototype);
delete (_gsDescriptors as { constructor?: unknown }).constructor;
export const peopleScholarMethods = _gsDescriptors;
