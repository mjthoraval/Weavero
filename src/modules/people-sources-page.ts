// A researcher's Data Sources page (srcpage140, MJT 2026-12-22: "I need to have a big information page explaining all the
// different sources available and how they are used in Weavero", "The top right info button is too small to give useful
// information, including all statistics of where the data already included and what could still be used to complete the
// data"). It takes the place of the small menu that button opened (ppage140) and says everything that menu said.
//
//   - A view inside the Researchers tab, under the researcher's own top line (people.ts _wvPeopleRenderHead, the page's),
//     opened by that line's info button, there and in the side pane. The button stays pressed while it is open; the
//     button, the title line's x or Escape close it: the researcher's page, at the same scroll place, the focus on the
//     button. The arrow goes to the list they were opened from (srchead140, MJT 2026-12-22 16:35). No new window.
//   - Two parts told apart by words, place and ground (dsfold142; MJT 2026-12-25 18:28: "It should be made more clear what
//     are the sources specific to the researcher, and the part that just gives general information on the sources"):
//       above, "Sources for <name>": What Each Source Gave (each source, what it gave, when, THEIR page there; the totals;
//       where the citation figures come from; the item they were added from), What Could Complete It (each gap, the source
//       that could fill it, one action);
//       below, About the Sources, the same for every researcher: "a compact pane at the bottom, with the list of the sources
//       in a vertical left sub-pane, and a click on each will show the details", with the source's own address. The line
//       between is the researcher's page's (people.ts _wvPeoplePsplitPill), with a height of its own, kept.
//   - NOTHING is asked online by opening or drawing it: the record, its cache, the libraries' index and the Academic
//     Family Tree's file on this computer only. The actions are the ones the researcher's page has, and one more
//     (srcauto140, MJT 2026-12-22 13:04, "Are there tools that could get data automatically from them"): Look Up What Is
//     Missing asks, in one click, every source that can answer for the gaps shown (_wvPeopleSourcesComplete), says which
//     one it is asking, then what each gave. A Google Scholar profile another source links to is compared with their
//     publications, and asked about when that is not sure (people-scholar.ts).
//   - The numbers come from one pure function, lib/people-srcstat.ts wvPsStats. The list of sources comes from the
//     existing tables (lib/people-record.ts WV_PP_SOURCES, people-pane.ts WV_PP_SRC_LINE): a source added there shows by
//     itself, with its numbers and its link; its own words need its key in the weavero-people-ds-* messages and in
//     WV_DS_TOLD below.
// State: on the tab's view (WvPpView.src), per window, not saved.
//
// Mixed onto WeaveroPlugin.prototype after people-pane.ts (index.ts).

import { wvLivePlugin } from "../lib/live";
import { WV_ACCENT_FILL, WV_ACCENT_INK } from "../lib/on-accent";
import { wvSleep } from "../lib/timers";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl, wvTitlePlain } from "../lib/dom";
import { wvAccelAny } from "../lib/keys";
import { WV_PP_SOURCES, WvPpRecord, WvPpSource, wvPpFiguresDate, wvPpIds, wvPpNameAs, wvPpScholarOf, wvPpToday, wvPpWorksDate, wvPpLiveLines } from "../lib/people-record";
import { WvPpWork, wvPpFranceSign, wvPpMetrics, wvPpWorkIsDoiOnly } from "../lib/people-sources";
import { WvPpScholarAsk, WvPpScholarCheck, wvPpScholarAsks } from "../lib/people-gscheck";
import { WvPpEpmcWork, wvPpEpmcAbsOld } from "../lib/people-epmc";
import type { WvPpEpmcAbsResult, WvPpEpmcRow } from "./people-epmc";
import { WvAftSource, wvAftPhdYear } from "../lib/people-aft";
import { WV_PS_LOOKUP, WvPsFigures, WvPsGap, WvPsInput, WvPsStats, WvPsWork, wvPsAsked, wvPsEpmc, wvPsEpmcNone, wvPsPlan, wvPsS2None, wvPsStats, wvPsTalks, wvPsTalksNone } from "../lib/people-srcstat";
import { wvHoldTime } from "../lib/host-hold";
import { wvNetOffIds, wvNetOn } from "../lib/net-gate";
import { WV_NET_IDS, WV_NET_SOURCES, WvNetSource } from "../lib/net-sources";
import { WV_PP_SRC_LINE } from "./people-pane";
import { WvSplitDriver, wvSplitHandle, wvSplitWire } from "../lib/split-handle";
import type { WvPpSplitOf, WvPpLookup, WvPpPstate, WvPpS2Result, WvPpS2What, WvPpTalksResult } from "./people";
import type { WvPpScholarGot } from "./people-scholar";
import { wvPpCacheOf } from "../lib/people-asked";
import type { WvPpRestAsk } from "./people-rest";
import { wvPpCutOf } from "../lib/people-rest";
import { WV_PP_LOCAL as LOCAL, wvPpSrcMark, wvPpSrcOrder as order, wvPpSubLine } from "./people-srctip";
import { wvRefsIndexPressed } from "./refs-index-wait";
import { wvPpEditHeld } from "./people-kept";

declare const Zotero: {
    debug(s: string): void;
    locale?: string;
    Prefs: { get(k: string): unknown; set(k: string, v: unknown): void; clear(k: string): void };
    Items: { get(id: number): { getField(f: string): string } | null | false };
    Libraries: { userLibraryID: number };
    Groups: { getGroupIDFromLibraryID(id: number): number };
};

/** The sources with words of their own in the messages; any other gets its name, its numbers, its link and how sure it is. */
const WV_DS_TOLD: readonly string[] = ["openalex", "orcid", "thesesfr", "idref", "hal", "epmc", "zbmath", "inspire", "anr", "wikidata", "academictree", "s2", "aps", "scholar", "crossref", "radar", "items", "me"];
/** Asked for references, never for a researcher: in About the Sources only. */
const REF_ONLY: Record<string, WvNetSource> = { crossref: WV_NET_SOURCES.crossref };
/** About the Sources: its height in px and its state ("fold": its head only, "max": all the page), the last ones kept for a
 *  new window (prefs-table.ts); the least height of each part, in the page's em; the px near the usual height that count as it. */
const PREF_H = "weavero.people.dsplit", PREF_STATE = "weavero.people.dsplit.state";
const H_DEF = 236, MIN_EM = { top: 8, all: 9 }, SNAP = 8;
const states = new WeakMap<Window, WvPpPstate>();
/** The source shown there, for each window: the last one looked at. */
const shownOf = new WeakMap<Window, string>();
/** The rows of a source's card, and the sources that have one (none: every told source). */
const FIELDS: Array<{ key: string; only?: readonly string[]; not?: readonly string[] }> = [
    { key: "takes" }, { key: "when" }, { key: "sent" }, { key: "trust" },
    { key: "limits", not: ["radar", "items", "me"] },
    { key: "also", only: ["openalex", "scholar"] },
    { key: "licence", only: ["openalex", "orcid", "wikidata", "s2", "epmc", "inspire"] },
];

/** The page as opened: the researcher, the scroll places of their page to go back to. */
export interface WvDsView { id: string; at: Record<string, number>; gutter?: number; memo?: { stats: WvPsStats; aft: WvAftSource["info"] | null; cache: DsCache | null; sig: string } | null }

/** What one source gave at the last Look Up What Is Missing: `what` (weavero-people-ds-gave), its counts; `text`: words of its own instead. */
interface DsGave { source: string; got: Array<{ what: string; n?: number; of?: number; at?: string }>; text?: string; tip?: string }
/** Look Up What Is Missing, for one researcher: the source being asked while it runs (`wait`: a busy service, the seconds before it is
 *  asked again; `k` of `of`: the talk pages read one by one, `stop`: the user ended that; `s2stop`: they ended the wait for Semantic Scholar), then what each gave. In memory only. */
interface DsAuto { busy: boolean; source: string; wait: number; date: string; gave: DsGave[]; k?: number; of?: number; stop?: boolean; s2stop?: boolean }

interface DsCache {
    date?: string; worksDate?: string; works?: WvPpWork[]; worksCount?: number; raw?: { openalex?: Record<string, unknown>; orcid?: unknown; wikidata?: unknown };
    asked?: unknown; thesesHits?: number; s2abs?: { date?: string; none?: unknown }; aps?: { date?: string; none?: unknown }; links?: unknown;
    epmc?: { date?: string; works?: WvPpEpmcWork[] }; epmcabs?: { date?: string; none?: unknown };
    s2?: { h?: unknown; url?: unknown; date?: string }; scholar?: { user?: unknown; h?: unknown; date?: string }; scholarChecks?: Record<string, WvPpScholarCheck>;
}
interface DsRow { w: WvPpWork; ids: number[] | null; epmc?: WvPpEpmcRow }
interface DsPeopleView {
    sel: string | null; src?: WvDsView | null; pageEdit?: boolean; pageEditFor?: string | null;
    editing: { fact: string; value: string | null; text?: string; was?: string; err?: string } | null; linkDraft?: { fact: string; text: string } | null;
    works: Map<string, { key: string; inLib: Map<string, number[]> | null }>;
}
/** What this file calls on the plugin. */
interface DsHost {
    _wvPeopleGetRec(id: string | null): WvPpRecord | null;
    _wvPeopleViewOf(win: Window): DsPeopleView | null;
    _wvPeopleTabRender(win: Window): void;
    _wvPeopleTabsPersistSoon(): void;
    _wvPeopleCacheRead(id: string): Promise<DsCache | null>;
    _wvPeopleWorksMatched(memo: Map<string, { key: string; inLib: Map<string, number[]> | null }> | null, recId: string, works: WvPpWork[], date: string): Promise<Map<string, number[]>>;
    _wvPeopleWorksByName(rec: WvPpRecord, rows: DsRow[]): Promise<DsRow[]>;
    _wvPeopleEpmcRows(rec: WvPpRecord, cache: DsCache | null, works: WvPpWork[], memo: Map<string, { key: string; inLib: Map<string, number[]> | null }> | null): Promise<{ on: Map<string, WvPpEpmcRow>; rows: DsRow[] }>;
    _wvPeopleEpmcAbsRead(id: string, ats: readonly string[], on: ReadonlyMap<string, WvPpEpmcRow>, stopped: () => boolean): Promise<WvPpEpmcAbsResult>;
    _wvAftLoad(): Promise<WvAftSource | null>;
    _wvLtPidOfRec(rec: WvPpRecord, src: WvAftSource): string | null;
    _wvPeopleDataSources(rec: WvPpRecord, cache: DsCache | null): Array<{ key: string; url: string; credit: string }>;
    _wvPeopleMetricsSources(rec: WvPpRecord, cache: DsCache | null): Array<{ key: string; how: string; date: string; url: string }>;
    _wvPeopleSrcfOnly(win: Window, id: string, key: string): void;
    _wvPeopleRenderHead(win: Window, main: HTMLElement, rec: WvPpRecord, v: DsPeopleView): { head: HTMLElement; acts: HTMLElement };
    _wvPeoplePaneToggleBtn(win: Window, which: "profile"): HTMLElement;
    _wvPeopleRootOf(win: Window): HTMLElement | null;
    _wvPeoplePsplitPill(win: Window, main: HTMLElement, line: HTMLElement, driver: WvSplitDriver, on: WvPpSplitOf): void;
    _wvPeoplePsplitDraw(main: HTMLElement, s: WvPpPstate, on: WvPpSplitOf): void;
    _wvPeopleRenderCandidates(win: Window, main: HTMLElement, rec: WvPpRecord, cands: unknown): void;
    _wvPeopleLookUp(win: Window, id: string): Promise<unknown>;
    _wvPeopleRefresh(id: string, opts?: { on?: (source: string) => void }): Promise<WvPpLookup>;
    _wvPeopleRestRead(id: string, ask?: WvPpRestAsk): Promise<void>;
    _wvPeopleRestOf(id: string): { busy: boolean; why?: string } | null;
    _wvPeopleRestStop(id: string): void;
    _wvPeopleS2FromTab(id: string, what?: WvPpS2What, onWait?: (ms: number) => void, stop?: () => boolean): Promise<WvPpS2Result | null>;
    _wvPeopleTalksRead(win: Window, id: string, ids: readonly string[], on: (k: number, of: number) => void, stopped: () => boolean): Promise<WvPpTalksResult>;
    _wvPeopleScholarArrived(id: string, on?: (user: string, refused?: boolean) => void): Promise<WvPpScholarGot | null>;
    _wvPeopleScholarShow(win: Window, user: string): void;
    _wvPeopleScholarQuestion(win: Window, parent: HTMLElement, rec: WvPpRecord, q: WvPpScholarAsk): HTMLElement;
    _wvPeopleRenderAll(): void;
    _wvOaLimitText(kind: "budget" | "key", keyed: boolean): string;
    _wvOaHoldNow(): { kind: "budget" | "key"; keyed: boolean; until: number } | null;
    _wvPpDsAuto?: Map<string, DsAuto>;
    _wvPeopleProfileAsk(win: Window, what: { id: string; at: "gs" | "ids" } | null): void;
    _wvPeopleScholarRead(id: string): Promise<boolean>;
    _launchURL(url: string): void;
    _wvPeopleBusy?: Set<string>;
    _wvPpStatus?: Map<string, { kind: string; text: string; key?: boolean; two?: "scholar" | "s2" }>;
    _wvKeyLink(parent: Element, service: "openalex" | "s2", focus?: string): HTMLElement;
    _wvPpCands?: Map<string, unknown>;
    _wvPpS2Status?: Map<string, { busy: boolean; msg: string; noKey?: boolean; waits?: boolean }>;
    _wvPeopleS2StopButton(parent: HTMLElement, id: string, focus?: string): HTMLElement;
    _wvPeopleS2KeyLink(parent: HTMLElement, focus?: string): HTMLElement;
    _wvPeopleS2Keyed(): boolean;
    _wvPpGsStatus?: Map<string, { busy: boolean; msg: string }>;
}
type DsLive = DsHost & _PeopleSourcesPageMixin;
/** An error for the debug log. */
const errText = (e: unknown): string => (e instanceof Error ? e.message : typeof e === "string" ? e : JSON.stringify(e));
const live = (): DsLive | null => wvLivePlugin() as DsLive | null;

/** In the People tab's sheet (people.ts). Two containers: above, the two parts side by side from 1000 px, a source's row on
 *  two lines under 700; below, a source's fields in two columns from 760 px, the list over them under 460. */
export const WV_PP_DS_CSS = `
/* The top line where the researcher's page has it (.wv-pp-main[data-wv-pp-psplit] > .wv-pp-head), the page's own title
   line under it, the rest scrolling. The edit form scrolls as a whole: its scroll bar's width is kept at the end. */
.wv-pp-main[data-wv-pp-ds] { display: grid; grid-template: auto auto minmax(${MIN_EM.top}em, 1fr) 1px minmax(${MIN_EM.all}em, var(--wv-pp-dsplit, ${H_DEF}px)) / minmax(0, 1fr); padding: 0; }
.wv-pp-main[data-wv-pp-ds][data-wv-pp-pstate="fold"] { grid-template-rows: auto auto minmax(${MIN_EM.top}em, 1fr) 1px auto; }
.wv-pp-main[data-wv-pp-ds][data-wv-pp-pstate="max"] { grid-template-rows: auto auto 0 1px minmax(${MIN_EM.all}em, 1fr); }
.wv-pp-main[data-wv-pp-ds] > .wv-pp-head { grid-row: 1; }
.wv-pp-main[data-wv-pp-ds] > .wv-pp-dshead { grid-row: 2; }
.wv-pp-main[data-wv-pp-ds] > .wv-pp-dsbody { grid-row: 3; }
.wv-pp-main[data-wv-pp-ds] > :is(.wv-pp-pctl, .wv-split) { grid-row: 4; grid-column: 1; }
.wv-pp-main[data-wv-pp-ds] > .wv-pp-ds-pane { grid-row: 5; }
.wv-pp-main[data-wv-pp-ds][data-wv-pp-pstate="max"] > .wv-pp-dsbody, .wv-pp-main[data-wv-pp-ds][data-wv-pp-pstate="fold"] > .wv-pp-ds-pane > .wv-pp-ds-about2 { display: none; }
.wv-pp-main[data-wv-pp-ds] > .wv-pp-head { padding: 5px 18px; padding-inline-end: calc(18px + var(--wv-pp-ds-gutter, 0px)); }
.wv-pp-dshead { display: flex; align-items: center; gap: 8px; padding: 8px 18px 6px; padding-inline-end: calc(18px + var(--wv-pp-ds-gutter, 0px)); }
.wv-pp-dstitle { flex: 1 1 auto; min-width: 0; font-size: 1.2em; font-weight: 600; }
.wv-pp-dsbody { min-height: 0; min-width: 0; overflow: auto; padding: 0 18px 24px; box-sizing: border-box; container-type: inline-size; }
.wv-pp-ds { display: flex; flex-direction: column; gap: 18px; margin-top: 10px; max-width: 1800px; }
.wv-pp-ds-two { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px 28px; align-items: start; }
.wv-pp-ds .wv-pp-sec { margin-top: 0; min-width: 0; }
.wv-pp-ds .wv-pp-sectitle { font-size: calc(1em * 15 / 13); font-weight: 600; color: var(--fill-primary, CanvasText); }
.wv-pp-ds-note { color: var(--fill-secondary, GrayText); margin: 6px 0 0; line-height: 1.4; }
.wv-pp-ds-rows { display: flex; flex-direction: column; }
.wv-pp-ds-row { display: grid; grid-template-columns: minmax(0, 9em) minmax(0, 1fr) max-content max-content; gap: 2px 14px; padding: 6px 0; align-items: baseline;
  border-bottom: 1px solid var(--fill-quinary, rgba(127,127,127,.15)); }
.wv-pp-ds-name { font-weight: 600; overflow-wrap: anywhere; }
.wv-pp-ds-link { color: var(--wv-link-http, LinkText); cursor: pointer; }
.wv-pp-ds-link:hover { text-decoration: underline; }
.wv-pp-ds-link:focus-visible { outline: var(--focus-border, 2px solid AccentColor); outline-offset: 1px; border-radius: 3px; }
.wv-pp-ds-kinds { min-width: 0; overflow-wrap: anywhere; line-height: 1.4; }
.wv-pp-ds-date { color: var(--fill-secondary, GrayText); white-space: nowrap; }
.wv-pp-ds-sub { color: var(--fill-secondary, GrayText); margin-top: 2px; }
.wv-pp-ds-totals { display: flex; flex-wrap: wrap; gap: 4px 20px; margin-top: 10px; }
.wv-pp-ds-total { display: inline-flex; gap: 5px; align-items: baseline; }
.wv-pp-ds-total > b { font-weight: 600; font-variant-numeric: tabular-nums; }
.wv-pp-ds-gap { grid-template-columns: minmax(0, 1fr) max-content; align-items: center; }
.wv-pp-ds-gap > .wv-pp-btn { justify-self: end; }
.wv-pp-ds-gaphead { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 14px; }
.wv-pp-ds-gaphead > .wv-pp-sectitle { margin: 0; }
.wv-pp-ds-auto[aria-disabled="true"] { opacity: .6; cursor: default; }
.wv-pp-ds-gave { margin: 6px 0 8px; padding: 8px 12px; border-radius: 6px; background: var(--fill-quinary, rgba(127,127,127,.12)); line-height: 1.5; }
.wv-pp-ds-gave > div { overflow-wrap: anywhere; }
.wv-pp-ds-gave b { font-weight: 600; }
.wv-pp-ds-gave > [data-wv-pp-act="talks-stop"] { margin-inline-start: 10px; }
.wv-pp-ds-gave > [data-wv-pp-act="talks-stop"][hidden] { display: none; }
.wv-pp-ds-gap .wv-pp-gsq { margin-top: 4px; }
/* About the Sources: the same for every researcher. The bar's ground (people.ts), Zotero's toolbar colour, under its pane
   divider: the side panes' would make one piece of it and the left pane. */
.wv-pp-main[data-wv-pp-ds] > .wv-split { border-top: var(--material-panedivider, 1px solid rgba(127,127,127,.3)); }
.wv-pp-main[data-wv-pp-ds] > .wv-pp-ds-pane { margin: 0; border: none; min-width: 0; min-height: 0; box-sizing: border-box; padding: 8px 18px 0; display: flex; flex-direction: column; overflow: clip;
  background: var(--material-toolbar, var(--material-background, Canvas)); container-type: inline-size; }
.wv-pp-ds-panehead { flex: none; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 8px; padding-bottom: 6px; }
.wv-pp-ds-panehead > .wv-pp-sectitle { margin: 0; padding: 0; border: none; font-size: calc(1em * 15 / 13); font-weight: 600; color: var(--fill-primary, CanvasText); }
.wv-pp-ds-panehead > span { color: var(--fill-secondary, GrayText); }
.wv-pp-ds-panehead > .wv-pp-ds-private { margin-inline-start: auto; font-size: 0.92em; }
.wv-pp-ds-about2 { flex: 1 1 0; min-height: 0; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 15em) minmax(0, 1fr); }
.wv-pp-ds-list { overflow: auto; box-sizing: border-box; padding: 1px 6px 8px 1px; border-inline-end: 1px solid var(--color-panedivider, rgba(127,127,127,.45)); }
.wv-pp-ds-tab { appearance: none; display: block; width: 100%; box-sizing: border-box; margin: 0; padding: 3px 8px; border: none; border-radius: 5px; background: transparent; font: inherit; color: var(--fill-primary, CanvasText);
  text-align: start; overflow-wrap: anywhere; cursor: default; }
.wv-pp-ds-tab:hover { background: var(--fill-quinary, rgba(127,127,127,.15)); }
.wv-pp-ds-tab[aria-selected="true"] { background: var(--fill-quarternary, rgba(127,127,127,.25)); }
.wv-pp-ds-list:focus-within > .wv-pp-ds-tab[aria-selected="true"] { background: ${WV_ACCENT_FILL}; color: ${WV_ACCENT_INK}; }
.wv-pp-ds-tab:focus-visible { outline: var(--focus-border, 2px solid AccentColor); outline-offset: -1px; }
.wv-pp-ds-det { overflow: auto; padding: 1px 1px 10px 18px; box-sizing: border-box; line-height: 1.4; }
.wv-pp-ds-card[hidden] { display: none; }
.wv-pp-ds-cardhead { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 12px; }
.wv-pp-ds-cardhead > .wv-pp-ds-name { font-size: calc(1em * 14 / 13); }
.wv-pp-ds-cardhead > .wv-pp-ds-link { overflow-wrap: anywhere; }
.wv-pp-ds-card > .wv-pp-ds-about { margin: 2px 0 8px; }
.wv-pp-ds-fields { margin: 0; column-gap: 28px; }
.wv-pp-ds-field { display: grid; grid-template-columns: minmax(0, 7.5em) minmax(0, 1fr); gap: 10px; padding-bottom: 6px; break-inside: avoid; }
.wv-pp-ds-field > dt { color: var(--fill-secondary, GrayText); }
.wv-pp-ds-field > dd { margin: 0; overflow-wrap: anywhere; }
@container (min-width: 760px) { .wv-pp-ds-fields { columns: 2; } }
@container (max-width: 759.98px) { .wv-pp-ds-about2 { grid-template-columns: minmax(0, 10em) minmax(0, 1fr); } .wv-pp-ds-panehead > .wv-pp-ds-private { margin-inline-start: 0; } }
@container (max-width: 460px) {
  .wv-pp-ds-about2 { grid-template: minmax(3em, 6.5em) minmax(0, 1fr) / minmax(0, 1fr); }
  .wv-pp-ds-list { border-inline-end: none; border-bottom: 1px solid var(--color-panedivider, rgba(127,127,127,.45)); padding-inline-end: 1px; }
  .wv-pp-ds-det { padding: 6px 1px 10px; }
}
@media (forced-colors) { .wv-pp-ds-list > .wv-pp-ds-tab[aria-selected="true"] { background: SelectedItem; color: SelectedItemText; forced-color-adjust: none; } }
@container (min-width: 1000px) { .wv-pp-ds-two { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } }
@container (max-width: 700px) {
  .wv-pp-ds-row:not(.wv-pp-ds-gap) { grid-template-columns: minmax(0, 1fr) max-content; }
  .wv-pp-ds-row:not(.wv-pp-ds-gap) > .wv-pp-ds-kinds { grid-column: 1; grid-row: 2; }
  .wv-pp-ds-row:not(.wv-pp-ds-gap) > .wv-pp-ds-their { grid-column: 2; grid-row: 2; justify-self: end; }
  .wv-pp-ds-row:not(.wv-pp-ds-gap) > .wv-pp-ds-date { grid-column: 2; grid-row: 1; justify-self: end; }
}
`;

/** A source's name: a proper name, or the interface's words for the user's own ("Your items"). */
export const wvPpSourceName = (key: string): string => {
    if (LOCAL.includes(key)) { const s = wvStr("weavero-people-source-" + key, null, null); return s.charAt(0).toLocaleUpperCase() + s.slice(1); }
    const line = WV_PP_SRC_LINE[key] || REF_ONLY[key];
    if (line) return line.name;
    const d = WV_PP_SOURCES[key as WvPpSource];
    return d ? d.name : key;
};
const nameOf = wvPpSourceName;
/** The same for a list, marked when the user turned that service off (people-srctip.ts wvPpSrcMark). */
const markOf = (key: string): string => wvPpSrcMark(key, nameOf(key));
/** A number stays on the line of its first word. */
const together = (s: string): string => s.replace(/(\d) /g, "$1\u00a0");
/** The sources as a list in the interface's language ("A, B, and C"). */
const listOf = (names: string[]): string => {
    try { return new Intl.ListFormat(Zotero.locale || "en-US", { type: "unit", style: "short" }).format(names); } catch (e) { return names.join(", "); }
};
/** The names a lookup's errors carry (people.ts _wvPeopleRefresh), as the sources' keys. */
const ERR_KEY: Record<string, string> = Object.fromEntries(WV_NET_IDS.map((k) => [WV_NET_SOURCES[k].name, k]));
/** The button that opens the page and closes it. */
const INFO = ".wv-pp-actions [data-wv-pp-act='sources']";
/** The places a page scrolls: itself (the upper part keeps its own: people-colscroll.ts). */
const SCROLLS = ["wv-pp-main", "wv-pp-dsbody"];
/** About the Sources: its height as kept, and what the control on its line works on. */
const paneH = (): number => { const h = Number(Zotero.Prefs.get(PREF_H)); return Number.isFinite(h) && h > 0 ? Math.round(h) : H_DEF; };
const LINE: WvPpSplitOf = {
    state: (win) => { const s = states.get(win); if (s != null) return s; const p = Zotero.Prefs.get(PREF_STATE); return p === "fold" || p === "max" ? p : ""; },
    set: (win, s) => { const lp = live(); if (lp) lp._wvPeopleSourcesPaneSet(win, s); },
    get: paneH,
    middle: (win) => { Zotero.Prefs.clear(PREF_H); LINE.set(win, ""); },
    say: (_win, show) => wvStr("weavero-people-ds-view", { show }, null),
};
/** The Academic Family Tree's licence line, with the day of its file (`info`), or that there is none here. */
const aftLicence = (info: WvAftSource["info"] | null): string => (info ? wvStr("weavero-people-src-aft", { name: info.name, licence: info.licence, version: info.version }, null) : wvStr("weavero-people-ds-noaft", null, null));

class _PeopleSourcesPageMixin {
    [k: string]: unknown;

    /** The info button's page for researcher `id`, under their top line: from their page, or from the side pane beside
     *  the table (their page is then what closing it shows, as its top line is already there). */
    _wvPeopleSourcesOpen(win: Window, id: string) {
        const P = this as unknown as DsLive;
        const v = P._wvPeopleViewOf(win);
        if (!v || !P._wvPeopleGetRec(id)) return;
        const at: Record<string, number> = {};
        const root = win.document.querySelector("#tabs-deck > [data-wv-people] .wv-pp-root");
        if (v.sel === id) for (const k of SCROLLS) { const el = root && root.querySelector("." + k); if (el) at[k] = el.scrollTop; }
        const form = v.sel === id && v.pageEdit && root ? root.querySelector<HTMLElement>(".wv-pp-main") : null;
        v.src = { id, at, gutter: form ? form.offsetWidth - form.clientWidth : 0 };
        v.sel = id;
        P._wvPeopleTabRender(win);
        this._wvPeopleSourcesAfter(win, null, INFO);
        P._wvPeopleTabsPersistSoon();
    }

    /** Closed: the researcher's page, its scroll place, the keyboard on the info button. */
    _wvPeopleSourcesClose(win: Window) {
        const P = this as unknown as DsLive;
        const v = P._wvPeopleViewOf(win);
        const s = v && v.src;
        if (!v || !s) return;
        v.src = null;
        P._wvPeopleTabRender(win);
        this._wvPeopleSourcesAfter(win, s.at, INFO);
        P._wvPeopleTabsPersistSoon();
    }

    /** After a change of view: the scroll places (`at`; null: the top) and the keyboard's place. */
    _wvPeopleSourcesAfter(win: Window, at: Record<string, number> | null, focus: string) {
        const root = win.document.querySelector("#tabs-deck > [data-wv-people] .wv-pp-root");
        if (!root) return;
        for (const k of SCROLLS) { const el = root.querySelector("." + k); if (el) el.scrollTop = at ? at[k] || 0 : 0; }
        const b = root.querySelector(focus) as HTMLElement | null;
        if (b) { try { b.focus({ preventScroll: true }); } catch (e) {} }
    }

    /** What wvPsStats needs for `rec`, read on this computer only: the cache, the Publications' own rows (OpenAlex's
     *  works and the user's items by that name, people.ts _wvPeopleRenderWorks), the family tree's extract. */
    async _wvPeopleSourcesInput(win: Window, rec: WvPpRecord): Promise<{ input: WvPsInput; cache: DsCache | null; aft: WvAftSource["info"] | null; epmc: Map<string, WvPpEpmcRow> }> {
        const P = this as unknown as DsLive;
        const cache = wvPpCacheOf(rec, await P._wvPeopleCacheRead(rec.id));
        const all = cache && Array.isArray(cache.works) ? cache.works : [];
        const works = all.filter((w) => w && !wvPpWorkIsDoiOnly(w));
        // The page's memo of the matches, the same key: the two lists never differ.
        const v = P._wvPeopleViewOf(win);
        const inLib = works.length ? await P._wvPeopleWorksMatched(v ? v.works : null, rec.id, works, wvPpWorksDate(cache)) : new Map<string, number[]>();
        const epmc = await P._wvPeopleEpmcRows(rec, cache, works, v ? v.works : null);
        const rows: DsRow[] = works.map((w) => ({ w, ids: inLib.get(w.id) || null, epmc: epmc.on.get(w.id) }));
        const extra = epmc.rows.concat(await P._wvPeopleWorksByName(rec, rows.concat(epmc.rows)));
        const itemAbs = (ids: number[] | null) => (ids || []).some((i) => { try { const it = Zotero.Items.get(i); return !!it && !!(it.getField("abstractNote") || "").trim(); } catch (e) { return false; } });
        const today = wvPpToday();
        const no = new Set(wvPsS2None(cache, today)), noTalk = new Set(wvPsTalksNone(cache, today)), noEpmc = new Set(wvPsEpmcNone(cache, today));
        const fact = (r: DsRow, oa: boolean): WvPsWork => ({ oa, doi: !!r.w.doi, abs: (oa || !!r.epmc) && !!r.w.abstract, itemAbs: itemAbs(r.ids), inLib: !!(r.ids && r.ids.length),
            s2: r.w.absSrc === "s2", s2No: !r.w.abstract && no.has(String(r.w.doi || "").toLowerCase()),
            id: r.w.id, talk: oa && !!r.w.page, talkAbs: r.w.absSrc === "aps", talkNo: !r.w.abstract && noTalk.has(r.w.id),
            ...(r.epmc ? { epmc: r.epmc.at || undefined, epmcOwn: r.epmc.own, epmcOld: wvPpEpmcAbsOld(r.w), epmcNo: (!r.w.abstract || wvPpEpmcAbsOld(r.w)) && noEpmc.has(r.epmc.at), pre: (r.epmc.pre || []).length } : {}), epmcAbs: r.w.absSrc === "epmc" });
        const looked = wvPpWorksDate(cache).slice(0, 10);
        // The figures shown on the page: three from each (h-index, i10-index or papers, citations).
        const figures: WvPsFigures[] = [];
        const raw = (cache && cache.raw && cache.raw.openalex) || {};
        const mx = wvPpMetrics(wvPpIds(rec, "openalex").map((a) => raw[a]), works);
        if (mx) figures.push({ source: "openalex", n: 3, date: wvPpFiguresDate(cache, mx).slice(0, 10) });
        const s2 = cache && cache.s2, gs = cache && cache.scholar;
        if (s2 && typeof s2.h === "number") figures.push({ source: "s2", n: 3, date: s2.date || "" });
        if (gs && gs.user && gs.user === wvPpScholarOf(rec) && typeof gs.h === "number") figures.push({ source: "scholar", n: 3, date: gs.date || "" });
        const src = await P._wvAftLoad();
        const pid = src ? P._wvLtPidOfRec(rec, src) : null;
        const asked = wvPsAsked(rec, cache), cut = wvPpCutOf(cache);
        // The family tree's file was just looked in.
        if (src && !pid) asked.academictree = { date: today, found: false };
        return {
            cache, aft: src ? src.info : null, epmc: epmc.on,
            input: {
                rec, looked, figures, order: order(), local: LOCAL, today, asked, off: wvNetOffIds(),
                france: wvPpFranceSign(rec, cache && cache.raw, Number(cache && cache.thesesHits) || 0),
                scholarLinks: wvPpScholarAsks(rec, cache && cache.scholarChecks), absAsked: String((cache && cache.s2abs && cache.s2abs.date) || ""),
                talksAsked: String((cache && cache.aps && cache.aps.date) || ""), linksUnread: !!(cache && works.length && !cache.links),
                epmcRead: String((cache && cache.epmc && cache.epmc.date) || ""), epmcAsked: String((cache && cache.epmcabs && cache.epmcabs.date) || ""),
                epmcUnread: !!(cache && works.length && !cache.epmc && wvPpIds(rec, "orcid").length),
                works: rows.map((r) => fact(r, true)).concat(extra.map((r) => fact(r, false))),
                worksLack: (cut && cut.lack) || 0, worksOpen: !!cut && !cut.total,
                worksCount: Math.max(works.length, (Number(cache && cache.worksCount) || all.length) - (all.length - works.length)),
                aft: src && pid ? { up: src.mentors(pid).length, down: src.trainees(pid).length, date: src.info.version, phd: wvAftPhdYear(src, pid) } : null,
            },
        };
    }

    /** The page in the tab's centre (people.ts _wvPeopleRenderMain). Drawn at once from the last reading when there is
     *  one (a lookup under way draws the tab again), then again only when the numbers changed. */
    _wvPeopleRenderSources(win: Window, main: HTMLElement, rec: WvPpRecord, s: WvDsView) {
        const P = this as unknown as DsLive;
        const doc = win.document;
        main.setAttribute("data-wv-pp-ds", rec.id);
        main.setAttribute("role", "region");
        // The first name first, as in a sentence.
        const whose = wvStr("weavero-people-ds-for", { name: wvPpNameAs(rec, "first") }, null);
        main.setAttribute("aria-label", whose);
        const shut = () => { const lp = live(); if (lp) lp._wvPeopleSourcesClose(win); };
        main.addEventListener("keydown", (e: KeyboardEvent) => {
            // What has the key first (the name being edited) keeps it.
            if (e.key !== "Escape" || e.defaultPrevented || e.altKey || e.shiftKey || wvAccelAny(e)) return;
            e.preventDefault(); e.stopPropagation();
            shut();
        });
        const v = P._wvPeopleViewOf(win);
        if (!v) return;
        if (v.pageEdit && s.gutter) main.style.setProperty("--wv-pp-ds-gutter", s.gutter + "px");
        // The researcher's own top line, the same drawing: the lookup's result is in it.
        const { head, acts } = P._wvPeopleRenderHead(win, main, rec, v);
        // Without a position or an institution, the left column's toggle stands in that line on the page: its place is
        // kept, nothing beside it moves.
        if (!v.pageEdit && !wvPpSubLine(doc, rec, doc.createElement("div"))) {
            const gap = P._wvPeoplePaneToggleBtn(win, "profile");
            gap.style.visibility = "hidden";
            head.insertBefore(gap, acts);
        }
        const title = wvHtmlEl(doc, "div", "wv-pp-dshead", undefined, main);
        const h = wvHtmlEl(doc, "span", "wv-pp-dstitle", whose, title);
        h.setAttribute("role", "heading");
        h.setAttribute("aria-level", "1");
        const x = wvHtmlEl(doc, "button", "wv-pp-ract wv-pp-hact wv-pp-lookup", undefined, title);
        x.setAttribute("type", "button");
        x.setAttribute("data-wv-pp-act", "sources-close");
        x.setAttribute("data-wv-pp-focus", "sources-close");
        for (const a of ["title", "aria-label"]) x.setAttribute(a, wvStr("weavero-common-close", null, null));
        // Zotero's close glyph, as its tabs'.
        wvHtmlEl(doc, "span", "icon icon-css icon-x-8 icon-16", undefined, x);
        x.addEventListener("click", shut);
        const box = wvHtmlEl(doc, "div", "wv-pp-dsbody", undefined, main) as HTMLElement;
        // A read-only store's line, drawn before the page (people.ts), scrolls with the rest, as on the page.
        for (const c of Array.from(main.children)) if (c !== head && c !== title && c !== box) box.appendChild(c);
        // The profiles to pick from when a lookup found only names.
        const cands = P._wvPpCands && P._wvPpCands.get(rec.id);
        if (cands) P._wvPeopleRenderCandidates(win, box, rec, cands);
        const body = wvHtmlEl(doc, "div", "wv-pp-ds", undefined, box) as HTMLElement;
        const pane = this._wvPeopleSourcesPane(win, main, box, s.memo ? s.memo.aft : null);
        const draw = () => { if (s.memo) this._wvPeopleSourcesDraw(win, body, rec, s.memo); };
        draw();
        this._wvPeopleSourcesInput(win, rec).then(({ input, cache, aft }) => {
            // Drawn again meanwhile: that drawing reads for itself. This one's numbers, kept here, made the newer one
            // believe that it already showed them, and the page stayed as it was (2026-12-22).
            if (!body.isConnected || !live()) return;
            const stats = wvPsStats(input);
            const sig = JSON.stringify([stats, aft && aft.version, cache && cache.date, wvPpWorksDate(cache)]);
            if (s.memo && s.memo.sig === sig) { body.setAttribute("data-wv-pp-ds-ready", "true"); return; }
            s.memo = { stats, aft, cache, sig };
            const tree = pane.querySelector("[data-wv-pp-ds-card='academictree'] [data-wv-pp-ds-field='licence']");
            if (tree) tree.textContent = aftLicence(aft);
            const top = box.scrollTop;
            // The keyboard stays where it was, as over a redraw of the page (people.ts): Look Up What Is Missing lost it here
            // as soon as something had come (GitHub's tests, 2026-12-24).
            const ae = doc.activeElement, at = ae && body.contains(ae) ? ae.closest("[data-wv-pp-focus]") : null, ring = !!at && !!ae && ae.matches(":focus-visible");
            body.textContent = "";
            draw();
            box.scrollTop = top;
            const to = at && body.querySelector<HTMLElement>("[data-wv-pp-focus='" + win.CSS.escape(at.getAttribute("data-wv-pp-focus") || "") + "']");
            if (to) to.focus({ preventScroll: true, focusVisible: ring } as FocusOptions);
            body.setAttribute("data-wv-pp-ds-ready", "true");
        }).catch((e: unknown) => Zotero.debug("[Weavero] people sources page err: " + errText(e)));
    }

    /** A link of the page: a click or Enter opens it; its address in the tooltip. */
    _wvPeopleSourcesLink(win: Window, parent: HTMLElement, cls: string, text: string, url: string): HTMLElement {
        const a: HTMLElement = wvHtmlEl(win.document, "span", cls + (url ? " wv-pp-ds-link" : ""), text, parent);
        if (!url) return a;
        a.setAttribute("role", "link");
        a.setAttribute("tabindex", "0");
        a.setAttribute("title", url);
        a.setAttribute("data-wv-url", url);
        const go = () => { const lp = live(); if (lp) lp._launchURL(url); };
        a.addEventListener("click", go);
        a.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter" && !wvAccelAny(e)) { e.preventDefault(); go(); } });
        return a;
    }

    /** A part's box with its heading. */
    _wvPeopleSourcesPart(win: Window, parent: HTMLElement, key: string): HTMLElement {
        const sec: HTMLElement = wvHtmlEl(win.document, "div", "wv-pp-sec", undefined, parent);
        sec.setAttribute("data-wv-pp-ds-part", key);
        const t = wvHtmlEl(win.document, "div", "wv-pp-sectitle", wvStr("weavero-people-ds-part", { part: key }, null), sec);
        t.setAttribute("role", "heading");
        t.setAttribute("aria-level", "2");
        return sec;
    }

    _wvPeopleSourcesDraw(win: Window, body: HTMLElement, rec: WvPpRecord, m: NonNullable<WvDsView["memo"]>) {
        const doc = win.document;
        const two: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ds-two", undefined, body);
        this._wvPeopleSourcesHere(win, two, rec, m);
        this._wvPeopleSourcesGaps(win, two, rec, m.stats.gaps, wvPpWorksDate(m.cache).slice(0, 10));
    }

    /** Above, first: what each source gave, the totals, the figures' sources, the item they were added from. */
    _wvPeopleSourcesHere(win: Window, parent: HTMLElement, rec: WvPpRecord, m: NonNullable<WvDsView["memo"]>) {
        const P = this as unknown as DsLive;
        const doc = win.document;
        const sec = this._wvPeopleSourcesPart(win, parent, "here");
        const links = new Map(P._wvPeopleDataSources(rec, m.cache).map((s) => [s.key, s.url]));
        const rows: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ds-rows", undefined, sec);
        rows.setAttribute("role", "list");
        for (const s of m.stats.sources) {
            const row: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ds-row", undefined, rows);
            row.setAttribute("role", "listitem");
            row.setAttribute("data-wv-pp-ds-src", s.key);
            row.setAttribute("data-wv-pp-ds-n", String(s.values));
            // The name shows the source below; the link is THEIR page there, when it is known (else the address was the source's own).
            const nm: HTMLElement = wvHtmlEl(doc, "span", "wv-pp-ds-name", wvPpSrcMark(s.key, nameOf(s.key), true), row);
            const about = () => { const lp = live(); if (lp) lp._wvPeopleSourcesPick(win, s.key, true); };
            nm.setAttribute("role", "button");
            nm.setAttribute("tabindex", "0");
            nm.setAttribute("data-wv-pp-focus", "ds-name-" + s.key);
            nm.setAttribute("title", wvStr("weavero-people-ds-about-open", { source: nameOf(s.key) }, null));
            nm.addEventListener("click", about);
            nm.addEventListener("keydown", (e: KeyboardEvent) => { if ((e.key === "Enter" || e.key === " ") && !wvAccelAny(e)) { e.preventDefault(); about(); } });
            const kinds: HTMLElement = wvHtmlEl(doc, "span", "wv-pp-ds-kinds", listOf(s.kinds.map((k) => together(wvStr("weavero-people-ds-kind", { kind: k.kind, count: k.n }, null)))), row);
            // What it gave, on the researcher's page: that page filtered by this source (people-srcfilter.ts).
            const only = () => { const lp = live(); if (lp) lp._wvPeopleSrcfOnly(win, rec.id, s.key); };
            kinds.setAttribute("role", "button");
            kinds.setAttribute("tabindex", "0");
            kinds.setAttribute("data-wv-pp-ds-only", s.key);
            kinds.setAttribute("data-wv-pp-focus", "ds-only-" + s.key);
            kinds.setAttribute("title", wvStr("weavero-people-srcf-open", { source: nameOf(s.key) }, null));
            kinds.addEventListener("click", only);
            kinds.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); only(); } });
            const url = LOCAL.includes(s.key) ? "" : links.get(s.key) || "", line = WV_PP_SRC_LINE[s.key], theirs = !!url && !(line && url.replace(/\/$/, "") === line.home.replace(/\/$/, ""));
            this._wvPeopleSourcesLink(win, row, "wv-pp-ds-their", theirs ? wvStr("weavero-people-ds-their", { source: nameOf(s.key) }, null) : "", theirs ? url : "");
            wvHtmlEl(doc, "span", "wv-pp-ds-date", s.date ? wvStr("weavero-people-ds-read", { date: s.date, how: s.key === "academictree" ? "export" : s.key === "me" ? "own" : "read" }, null) : "", row);
        }
        if (!m.stats.sources.length) wvHtmlEl(doc, "div", "wv-pp-ds-note", wvStr("weavero-people-ds-nothing", null, null), sec);
        // The sources that gave nothing: asked, with the day, or not asked yet (srcauto140).
        for (const e of m.stats.empty) {
            const n = wvHtmlEl(doc, "div", "wv-pp-ds-note", wvStr("weavero-people-ds-empty", { date: e.date, sources: listOf(e.sources.map(markOf)) }, null), sec);
            n.setAttribute("data-wv-pp-ds-empty", e.sources.join(","));
        }
        if (m.stats.silent.length && m.stats.sources.length) {
            const n = wvHtmlEl(doc, "div", "wv-pp-ds-note", wvStr("weavero-people-ds-silent", { sources: listOf(m.stats.silent.map(nameOf)) }, null), sec);
            n.setAttribute("data-wv-pp-ds-silent", m.stats.silent.join(","));
        }
        const t = m.stats.totals;
        // Of a list read in part: at least so many.
        const cut = wvPpCutOf(m.cache);
        const totals = (group: string, list: Array<[string, number]>) => {
            const box = wvHtmlEl(doc, "div", "wv-pp-ds-totals", undefined, sec);
            box.setAttribute("data-wv-pp-ds-totals", group);
            for (const [kind, n] of list) {
                const el = wvHtmlEl(doc, "span", "wv-pp-ds-total", undefined, box);
                el.setAttribute("data-wv-pp-ds-total", kind);
                wvHtmlEl(doc, "b", undefined, String(n) + (group === "works" && cut ? "+" : ""), el);
                wvHtmlEl(doc, "span", undefined, wvStr("weavero-people-ds-total", { kind, count: n }, null), el);
            }
        };
        totals("values", ([["values", t.values], ["confirmed", t.confirmed], ["suggested", t.suggested], ["chosen", t.chosen], ["items", t.items], ["aside", t.aside], ["rejected", t.rejected]] as Array<[string, number]>)
            .filter(([k, n]) => n || !["aside", "rejected"].includes(k)));
        wvHtmlEl(doc, "div", "wv-pp-ds-note", wvStr("weavero-people-ds-once", null, null), sec);
        totals("works", [["works", t.works], ["doi", t.doi], ["abs", t.abs], ["inLib", t.inLib]]);
        // Where the citation figures come from, each with its day (the old menu's lines).
        for (const f of P._wvPeopleMetricsSources(rec, m.cache)) {
            const line: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ds-note", undefined, sec);
            line.setAttribute("data-wv-pp-metsrc", f.key);
            this._wvPeopleSourcesLink(win, line, "", wvStr("weavero-people-src-metrics", { how: f.how, source: nameOf(f.key), date: f.date || "none" }, "label"), f.url || links.get(f.key) || "");
        }
        const from = rec.from;
        if (from && from.key) {
            let url = "";
            try {
                const libID = from.lib != null ? Number(from.lib) : Number(Zotero.Libraries.userLibraryID);
                url = "zotero://select/" + (libID === Zotero.Libraries.userLibraryID ? "library" : "groups/" + Zotero.Groups.getGroupIDFromLibraryID(libID)) + "/items/" + from.key;
            }
            catch (e) {}
            const line: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ds-note", undefined, sec);
            line.setAttribute("data-wv-pp-from", from.key);
            this._wvPeopleSourcesLink(win, line, "", wvStr("weavero-people-added-from", { title: wvTitlePlain(from.title || from.key) }, "label"), url);
        }
    }

    /** Above, beside it: each gap, the sources that could fill it, one action. */
    _wvPeopleSourcesGaps(win: Window, parent: HTMLElement, rec: WvPpRecord, gaps: WvPsGap[], looked: string) {
        const P = this as unknown as DsLive;
        const doc = win.document;
        const sec = this._wvPeopleSourcesPart(win, parent, "gaps");
        const auto = P._wvPpDsAuto && P._wvPpDsAuto.get(rec.id);
        this._wvPeopleSourcesAuto(win, sec, rec, gaps, auto || null);
        if (!gaps.length) { wvHtmlEl(doc, "div", "wv-pp-ds-note", wvStr("weavero-people-ds-complete", null, null), sec); return; }
        const rows: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ds-rows", undefined, sec);
        rows.setAttribute("role", "list");
        const busy: Record<string, boolean> = {
            lookup: !!(P._wvPeopleBusy && P._wvPeopleBusy.has(rec.id)),
            s2: !!((P._wvPpS2Status && P._wvPpS2Status.get(rec.id)) || { busy: false }).busy,
            scholarRead: !!((P._wvPpGsStatus && P._wvPpGsStatus.get(rec.id)) || { busy: false }).busy,
        };
        busy.s2abs = busy.s2;
        busy.rest = !!(P._wvPeopleRestOf(rec.id) || { busy: false }).busy || busy.lookup;
        // While everything is asked, no single question besides.
        if (auto && auto.busy) for (const k of Object.keys(busy)) busy[k] = true;
        // Said once: beside the figures, else beside the abstracts.
        const said: Record<string, Map<string, { msg: string; noKey?: boolean; busy?: boolean; waits?: boolean }> | undefined> = { s2: P._wvPpS2Status, scholarRead: P._wvPpGsStatus, scholar: P._wvPpGsStatus,
            s2abs: gaps.some((g) => g.act === "s2") ? undefined : P._wvPpS2Status };
        for (const g of gaps) {
            const row: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ds-row wv-pp-ds-gap", undefined, rows);
            row.setAttribute("role", "listitem");
            row.setAttribute("data-wv-pp-ds-gap", g.key);
            const text: HTMLElement = wvHtmlEl(doc, "div", undefined, undefined, row);
            const what = wvStr("weavero-people-ds-gap", { gap: g.key, count: g.n || 0, date: looked }, null);
            const name: HTMLElement = wvHtmlEl(doc, "div", undefined, undefined, text);
            // A profile to confirm: its name here leads to its line in the Identifiers and Profiles.
            if (g.act === "scholarUse" && g.links && g.links.length) {
                const user = g.links[0].user, a: HTMLElement = wvHtmlEl(doc, "span", "wv-pp-vtext", what, name);
                a.setAttribute("role", "link");
                a.setAttribute("tabindex", "0");
                a.setAttribute("data-wv-pp-gsq-show", user);
                a.setAttribute("data-wv-pp-focus", "ds-show-scholar");
                a.setAttribute("title", wvStr("weavero-people-gsq-show", null, null));
                const go = () => { const lp = live(); if (lp) lp._wvPeopleScholarShow(win, user); };
                a.addEventListener("click", go);
                a.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); go(); } });
            }
            else name.textContent = what;
            if (g.act === "scholarUse") {
                text.style.gridColumn = "1 / -1";
                for (const l of g.links || []) P._wvPeopleScholarQuestion(win, text, rec, { user: l.user, url: l.url, sources: l.sources, check: l.check || null });
                continue;
            }
            const no = g.no || 0;
            // Which sources have none, each with the day it said so.
            const none = [g.date ? nameOf("s2") + " (" + g.date + ")" : "", g.noTalk ? nameOf("aps") + " (" + (g.talkDate || "") + ")" : "", g.noEpmc ? nameOf("epmc") + " (" + (g.epmcDate || "") + ")" : ""].filter(Boolean);
            if (g.act !== "talks") wvHtmlEl(doc, "div", "wv-pp-ds-sub", g.act === "none" ? wvStr("weavero-people-ds-gap-none", { gap: g.key, some: !no ? "none" : no === g.n ? "all" : "some", count: no, sources: listOf(none) }, null)
                : g.act === "s2abs" ? wvStr("weavero-people-ds-gap-abs", { count: g.ask || 0 }, null)
                : !g.sources.length ? wvStr("weavero-people-ds-gap-off", null, null)
                : wvStr("weavero-people-ds-gap-from", { sources: listOf(g.sources.map(nameOf)), act: g.vain ? "add" : "other" }, null), text);
            // The record has no PhD, the family tree's file gives its year: said, or the tree beside it seems to know more than this page.
            if (g.aft) wvHtmlEl(doc, "div", "wv-pp-ds-sub", wvStr("weavero-people-ds-gap-aft", { source: nameOf("academictree"), value: wvStr("weavero-people-lt-phd", { year: g.aft }, null) }, null), text).setAttribute("data-wv-pp-ds-aft", g.aft);
            if (g.epmc) wvHtmlEl(doc, "div", "wv-pp-ds-sub", wvStr("weavero-people-ds-gap-epmc", { count: g.epmc }, null), text).setAttribute("data-wv-pp-ds-epmc", String(g.epmc));
            // The talk pages (aps140): asked by Look Up What Is Missing alone, so no button here.
            if (g.talks) wvHtmlEl(doc, "div", "wv-pp-ds-sub", wvStr("weavero-people-ds-gap-talks", { count: g.talks }, null), text).setAttribute("data-wv-pp-ds-talks", String(g.talks));
            // Why the last try gave nothing (Semantic Scholar busy, an address refused), as the Publications' head says it.
            const why = said[g.act] && said[g.act]!.get(rec.id);
            if (why && why.msg) {
                const say: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ds-sub", why.msg, text);
                say.setAttribute("role", "status");
                if (why.noKey) P._wvPeopleS2KeyLink(say, "ds-s2key-" + g.key);
                if (why.busy && why.waits) P._wvPeopleS2StopButton(say, rec.id, "ds-s2stop-" + g.key);
            }
            if (g.act === "none" || g.act === "talks") continue;
            const b = wvHtmlEl(doc, "button", "wv-pp-btn", busy[g.act] ? wvStr("weavero-people-ds-busy", null, null) : wvStr("weavero-people-ds-act", { act: g.act === "lookup" && !looked ? "first" : g.act }, null), row) as HTMLButtonElement;
            b.setAttribute("type", "button");
            b.setAttribute("data-wv-pp-ds-act", g.act);
            b.setAttribute("data-wv-pp-focus", "ds-" + g.key);
            // The same words stand on several rows: which one, for a screen reader.
            b.setAttribute("aria-label", b.textContent + " – " + what);
            b.disabled = !!busy[g.act];
            b.addEventListener("click", () => { const lp = live(); if (lp) lp._wvPeopleSourcesDo(win, rec.id, g.act, g.fact || ""); });
        }
    }

    /** The head of the gaps' part: Look Up What Is Missing when something can be asked, which source it is asking, then
     *  what each gave. */
    _wvPeopleSourcesAuto(win: Window, sec: HTMLElement, rec: WvPpRecord, gaps: WvPsGap[], auto: DsAuto | null) {
        const doc = win.document;
        const busy = !!(auto && auto.busy);
        if (busy || wvPsPlan(gaps, wvNetOffIds()).length) {
            const head: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ds-gaphead", undefined, sec);
            head.appendChild(sec.querySelector(".wv-pp-sectitle") as HTMLElement);
            const b: HTMLElement = wvHtmlEl(doc, "button", "wv-pp-btn wv-pp-ds-auto", wvStr("weavero-people-ds-complete-all", null, null), head);
            b.setAttribute("type", "button");
            b.setAttribute("data-wv-pp-act", "complete");
            b.setAttribute("data-wv-pp-focus", "ds-complete");
            b.setAttribute("title", wvStr("weavero-people-ds-complete-tip", null, null));
            // Not `disabled`: the keyboard stays on it while it asks.
            if (busy) { b.setAttribute("aria-disabled", "true"); b.setAttribute("aria-busy", "true"); }
            b.addEventListener("click", () => { const lp = live(); if (lp) lp._wvPeopleSourcesComplete(win, rec.id).catch((e: unknown) => Zotero.debug("[Weavero] people sources complete err: " + errText(e))); });
        }
        if (!auto) return;
        const box: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ds-gave", undefined, sec);
        box.setAttribute("role", "status");
        box.setAttribute("data-wv-pp-ds-gave", busy ? "busy" : "done");
        if (busy) {
            wvHtmlEl(doc, "span", undefined, undefined, box).setAttribute("data-wv-pp-ds-asking", "");
            // The talk pages, one by one, can take minutes, a busy Semantic Scholar one: the user can end that part.
            const stop: HTMLElement = wvHtmlEl(doc, "button", "wv-pp-btn", wvStr("weavero-people-build-stop", null, null), box);
            stop.setAttribute("type", "button");
            stop.setAttribute("data-wv-pp-act", "talks-stop");
            stop.setAttribute("data-wv-pp-focus", "ds-talks-stop");
            stop.addEventListener("click", () => {
                if (auto.source === "s2") auto.s2stop = true;
                else if (auto.source === "openalex") (this as unknown as DsLive)._wvPeopleRestStop(rec.id);
                else auto.stop = true;
                const b = sec.querySelector("[data-wv-pp-act='complete']") as HTMLElement | null;
                if (b) b.focus();
                this._wvPeopleSourcesAskingDraw(box, auto);
            });
            this._wvPeopleSourcesAskingDraw(box, auto);
            return;
        }
        if (auto.gave.length) wvHtmlEl(doc, "div", "wv-pp-ds-sub", wvStr("weavero-people-ds-gave-head", { date: auto.date }, null), box);
        for (const g of auto.gave) {
            const line: HTMLElement = wvHtmlEl(doc, "div", undefined, undefined, box);
            line.setAttribute("data-wv-pp-ds-gave-src", g.source);
            line.setAttribute("data-wv-pp-ds-gave-what", g.got.map((x) => x.what).join(","));
            if (g.tip) line.setAttribute("title", g.tip);
            wvHtmlEl(doc, "b", undefined, nameOf(g.source), line);
            line.append(" \u2013 " + (g.text || listOf(g.got.map((x) => together(wvStr("weavero-people-ds-gave", { what: x.what, count: x.n || 0, of: x.of || 0, time: x.at || "" }, null))))));
            if (g.got.some((x) => x.what === "busyNoKey")) (this as unknown as DsLive)._wvPeopleS2KeyLink(line, "ds-s2key");
            if (g.got.some((x) => x.what === "badkey")) (this as unknown as DsLive)._wvKeyLink(line, g.source === "s2" ? "s2" : "openalex", "ds-badkey-" + g.source);
        }
    }

    /** That line in its box, with Stop while the talk pages are read or a busy Semantic Scholar is waited for (the pages' count would be read out every two seconds:
     *  not said to a screen reader). */
    _wvPeopleSourcesAskingDraw(box: Element, a: DsAuto) {
        const page = box.closest("[data-wv-pp-ds]"), rest = a.source === "openalex" && page ? (this as unknown as DsLive)._wvPeopleRestOf(String(page.getAttribute("data-wv-pp-ds"))) : null;
        const talks = a.source === "aps";
        box.setAttribute("aria-live", talks ? "off" : "polite");
        const t = box.querySelector("[data-wv-pp-ds-asking]"), b = box.querySelector("[data-wv-pp-act='talks-stop']") as HTMLElement | null;
        if (t) t.textContent = this._wvPeopleSourcesAsking(a);
        if (b) b.hidden = talks ? !!a.stop : rest && rest.busy ? false : !(a.source === "s2" && a.wait) || !!a.s2stop;
    }

    /** "Asking ORCID…", or the wait before a busy one is asked again; the talk page being read, of how many. */
    _wvPeopleSourcesAsking(a: DsAuto): string {
        if (a.source === "aps") return wvStr("weavero-people-ds-asking-talks", { source: nameOf("aps"), count: a.k || 0, of: a.of || 0 }, null);
        return wvStr("weavero-people-ds-asking", { source: a.source ? nameOf(a.source) : "none", wait: !a.wait ? "no" : a.source === "s2" && !(this as unknown as DsLive)._wvPeopleS2Keyed() ? "refused" : "yes", seconds: a.wait }, null);
    }

    /** Look Up What Is Missing (srcauto140; MJT 2026-12-22 13:04: "Are there tools that could get data automatically from
     *  them"): every source that can answer for the gaps shown (lib/people-srcstat.ts wvPsPlan), one after the other --
     *  the researcher page's own requests: the lookup (OpenAlex, ORCID, HAL, Europe PMC, zbMATH Open, theses.fr, IdRef, Wikidata, INSPIRE-HEP), then Europe PMC's abstracts, then, for what is
     *  missing after it, Semantic Scholar's figures and abstracts (one request; last when the user has no key), the talk pages of the APS meeting sites
     *  (aps140, one by one, for the works still without an abstract) and the page of the Google Scholar profile the user gave. What each gave is said at the end, "nothing found" too. */
    async _wvPeopleSourcesComplete(win: Window, id: string): Promise<void> {
        const P = this as unknown as DsLive;
        const all = P._wvPpDsAuto || (P._wvPpDsAuto = new Map());
        const was = all.get(id);
        const rec = P._wvPeopleGetRec(id);
        if (!rec || (was && was.busy) || (P._wvPeopleBusy && P._wvPeopleBusy.has(id))) return;
        const a: DsAuto = { busy: true, source: "", wait: 0, date: wvPpToday(), gave: [] };
        all.set(id, a);
        // The source in the line, without drawing the page again.
        const say = (source: string, ms = 0) => {
            a.source = source; a.wait = Math.round(ms / 1000);
            const box = win.document.querySelector("#tabs-deck > [data-wv-people] [data-wv-pp-ds='" + id + "'] [data-wv-pp-ds-gave='busy']");
            if (box) this._wvPeopleSourcesAskingDraw(box, a);
        };
        const gave = (source: string, got: DsGave["got"], text?: string, tip?: string) => a.gave.push({ source, got, ...(text ? { text } : {}), ...(tip ? { tip } : {}) });
        const stats = async () => { const r = P._wvPeopleGetRec(id); return r ? wvPsStats((await this._wvPeopleSourcesInput(win, r)).input) : null; };
        // The older publications read; how it ended: "" well, "stopped" or "failed", null when none took place (the end of an
        // older reading is not this one's). One under way is waited for: it reads the same. One being stopped is let end first.
        const readRest = async (ask: WvPpRestAsk): Promise<string | null> => {
            const other = P._wvPeopleRestOf(id);
            if (other && other.busy) {
                const over = other.why === "stopped";
                say("openalex");
                while (other.busy && live()) await wvSleep(50);
                if (!over) return other.why || "";
            }
            const was = P._wvPeopleRestOf(id);
            say("openalex");
            let ended = false;
            const read = P._wvPeopleRestRead(id, ask).finally(() => { ended = true; });
            // Its Stop is there once the reading has begun: the line written again then.
            while (!ended && P._wvPeopleRestOf(id) === was) await wvSleep(20);
            if (!ended) say("openalex");
            await read;
            const now = P._wvPeopleRestOf(id);
            return now && now !== was ? now.why || "" : null;
        };
        let rest: string | null = null;
        P._wvPeopleRenderAll();
        const open = () => !!live() && !!win.document.querySelector("#tabs-deck > [data-wv-people]");
        let st = null as WvPsStats | null, plan: ReturnType<typeof wvPsPlan> = [];
        const look = async () => { st = await stats(); plan = st ? wvPsPlan(st.gaps, wvNetOffIds()) : []; };
        // Google Scholar or Semantic Scholar still asked by the page's Look Up (people.ts _wvPeopleLookTwo): it ends first, and what is
        // still missing is worked out again. False: it was refused there, its row says so, it is not asked behind that. Until
        // 2026-12-26 it was said to have nothing, or to refuse the page.
        const free = async (source: "scholar" | "s2"): Promise<boolean> => {
            const of = () => { const lp = live(), m = lp && (source === "s2" ? lp._wvPpS2Status : lp._wvPpGsStatus); return (m && m.get(id)) || null; };
            // Which it asks: Semantic Scholar comes after Google Scholar there. "": neither, or the one not waited for.
            const asks = () => { const lp = live(), st = lp && lp._wvPpStatus && lp._wvPpStatus.get(id), two = (st && st.two) || "", now = of(); return now && now.busy ? source : source === "s2" || two === source ? two : ""; };
            if (!asks()) return true;
            for (let s = asks(); s; s = asks()) { if (a.source !== s) say(s); await wvSleep(50); }
            await look();
            const end = of();
            return open() && !(end && end.msg);
        };
        try {
            await look();
            if (st && plan.includes("lookup")) {
                const key = (l: { fact: string; value: string; source: string }) => l.source + "|" + l.fact + "|" + l.value;
                const had = new Set(rec.lines.map(key)), works = st.totals.worksOa, epmcWorks = st.totals.worksEpmc;
                if (P._wvPpCands) P._wvPpCands.delete(id);
                // The line of the page's last look-up goes, unless that one still asks: it says there which.
                if (P._wvPpStatus && !(P._wvPpStatus.get(id) || { two: "" }).two) P._wvPpStatus.delete(id);
                wvRefsIndexPressed();
                const res = await P._wvPeopleRefresh(id, { on: say });
                // The older publications, before what is still missing is asked of the others.
                if (res.rest) rest = await readRest({ start: res.rest, fresh: true, page: true });
                if (res.candidates && res.candidates.length) (P._wvPpCands || (P._wvPpCands = new Map())).set(id, res.candidates);
                st = await stats();
                plan = st ? wvPsPlan(st.gaps, wvNetOffIds()) : [];
                const now = P._wvPeopleGetRec(id) || rec;
                const picks = res.candidates ? res.candidates.length : 0;
                for (const k of WV_PS_LOOKUP) {
                    if (!wvNetOn(k)) continue;
                    const er = res.errors.find((e) => ERR_KEY[e.source] === k);
                    if (er) {
                        if (er.oa === "key") gave(k, [{ what: "badkey" }]);
                        else if (er.oa === "budget") gave(k, [{ what: "failed" }], P._wvOaLimitText(er.oa, !!er.keyed));
                        else if (er.until) gave(k, [{ what: "busyAt", at: wvHoldTime(er.until, Date.now(), String(Zotero.locale || "en-US")) }]);
                        else gave(k, [{ what: /\bHTTP (429|503)\b/.test(er.error) ? "busy" : "failed" }]);
                        continue;
                    }
                    if (k === "openalex" && picks) { gave(k, [{ what: "picks", n: picks }]); continue; }
                    // theses.fr and IdRef are asked by the same identifiers: not asked is said once, there.
                    if (!res.asked[k]) { if (k !== "idref") gave(k, [{ what: "noid" }]); continue; }
                    const got: DsGave["got"] = [];
                    const n = wvPpLiveLines(now).filter((l) => l.source === k && l.status !== "rejected" && !had.has(key(l))).length;
                    if (n) got.push({ what: "values", n });
                    const w = !st ? 0 : k === "openalex" ? st.totals.worksOa - works : k === "epmc" ? st.totals.worksEpmc - epmcWorks : 0;
                    if (w > 0) got.push({ what: "works", n: w });
                    // The user's Stop, while the older publications were read: they are not asked for again below.
                    if (k === "openalex" && rest === "stopped") got.push({ what: "reststopped" });
                    gave(k, got.length ? got : [{ what: res.asked[k].found ? "same" : "none" }]);
                }
            }
            // Not again when they were stopped a moment ago, or OpenAlex had no more; after a failure once more.
            if (plan.includes("rest") && st && (rest === null || rest === "failed")) {
                const n = st.totals.worksOa;
                rest = await readRest({ page: true });
                st = await stats();
                plan = st ? wvPsPlan(st.gaps, wvNetOffIds()) : [];
                const more = st ? st.totals.worksOa - n : 0;
                // OpenAlex answered, and refused: its daily limit (until when; where a key goes in the tooltip), or the key.
                const no = rest === "failed" ? P._wvOaHoldNow() : null;
                const end = no ? (no.kind === "key" ? "badkey" : "limit") : rest === "stopped" ? "reststopped" : rest === "failed" ? "failed" : rest === null || more > 0 ? "" : "same";
                const at = no && no.kind === "budget" ? wvHoldTime(no.until, Date.now(), String(Zotero.locale || "en-US")) : "";
                if (more > 0 || end) gave("openalex", [...(more > 0 ? [{ what: "works", n: more }] : []), ...(end ? [{ what: end, ...(at ? { at } : {}) }] : [])], "", no && at ? P._wvOaLimitText(no.kind, no.keyed) : "");
            }
            // The Google Scholar profile given (now, or before without its page read), compared with their publications.
            let checked = false;
            const gs = !wvNetOn("scholar") || await free("scholar");
            if (gs && (plan.includes("scholarCheck") || (wvNetOn("scholar") && st && !st.gaps.some((g) => g.key === "scholar")))) {
                const got = await P._wvPeopleScholarArrived(id, () => say("scholar"));
                if (got) { checked = true; gave("scholar", got); st = await stats(); plan = st ? wvPsPlan(st.gaps, wvNetOffIds()) : []; }
            }
            // Europe PMC's abstracts, 25 works a request; what it gives is not asked for elsewhere (srcmore140).
            if (plan.includes("epmcAbs")) {
                const r = P._wvPeopleGetRec(id), now = r ? await this._wvPeopleSourcesInput(win, r) : null, ats = now ? wvPsEpmc(now.input.works) : [];
                if (now && ats.length) {
                    say("epmc");
                    const t = await P._wvPeopleEpmcAbsRead(id, ats, now.epmc, () => !open());
                    const got: DsGave["got"] = [];
                    if (t.asked) got.push({ what: t.got ? "abstracts" : "noabstracts", n: t.got, of: t.asked });
                    if (t.why && t.why !== "stopped") got.push({ what: t.why });
                    if (got.length) gave("epmc", got);
                    st = await stats();
                    plan = st ? wvPsPlan(st.gaps, wvNetOffIds()) : [];
                }
            }
            // With a key, before the talk pages (those it gives are not asked for there); without one it refuses most
            // requests: last, once more at the most, so that it holds nothing back (the master, 2026-12-22 14:59).
            const keyed = P._wvPeopleS2Keyed();
            const wants = () => plan.includes("s2") || plan.includes("s2abs");
            const s2 = async (figures: boolean, abstracts: boolean) => {
                if (!figures && !abstracts) return;
                say("s2");
                const r = await P._wvPeopleS2FromTab(id, { figures, abstracts, short: !keyed }, (ms) => { say("s2", ms); }, () => !!a.s2stop);
                // Asked by somebody else this very moment: theirs to say.
                if (!r) return;
                const got: DsGave["got"] = [];
                if (figures && r.ok) got.push({ what: "figures" });
                else if (figures && r.why === "nomatch") got.push({ what: "norecord" });
                if (r.abs.asked) got.push({ what: r.abs.got ? "abstracts" : "noabstracts", n: r.abs.got, of: r.abs.asked });
                if (!r.ok && r.why !== "nomatch") got.push({ what: r.why === "stopped" ? "busy" : r.why === "busy" || r.why === "busyNoKey" ? r.why : r.why === "key" ? "badkey" : "failed" });
                gave("s2", got.length ? got : [{ what: "none" }]);
            };
            if (keyed && wants() && await free("s2")) await s2(plan.includes("s2"), plan.includes("s2abs"));
            if (plan.includes("talks")) {
                // Those Semantic Scholar gave meanwhile are not asked for. Closing the Researchers tab ends it: nothing is
                // read behind the user's back.
                const r = P._wvPeopleGetRec(id);
                const ids = r ? wvPsTalks((await this._wvPeopleSourcesInput(win, r)).input.works) : [];
                if (ids.length) {
                    const gone = () => !live() || !!a.stop || !win.document.querySelector("#tabs-deck > [data-wv-people]");
                    const t = await P._wvPeopleTalksRead(win, id, ids, (k, of) => { a.k = k; a.of = of; say("aps"); }, gone);
                    const got: DsGave["got"] = [];
                    if (t.asked) got.push({ what: t.got ? "abstracts" : "noabstracts", n: t.got, of: t.asked });
                    if (t.why) got.push({ what: t.why === "stopped" ? "stopped" : t.why === "refused" ? "talksrefused" : "failed", n: t.left });
                    gave("aps", got);
                    if (t.error) Zotero.debug("[Weavero] people talk pages: " + t.why + " " + t.error);
                }
            }
            if (gs && !checked && plan.includes("scholarRead") && await free("scholar")) {
                // Read by a look-up meanwhile: not a second time.
                await look();
                if (plan.includes("scholarRead")) {
                    say("scholar");
                    gave("scholar", [{ what: await P._wvPeopleScholarRead(id) ? "figures" : "refused" }]);
                }
            }
            if (!keyed && wants() && await free("s2")) {
                // What the talk pages gave meanwhile is not asked for; nothing is once the Researchers tab is closed.
                const now = await stats(), left = now && live() && win.document.querySelector("#tabs-deck > [data-wv-people]") ? wvPsPlan(now.gaps, wvNetOffIds()) : [];
                await s2(plan.includes("s2") && left.includes("s2"), plan.includes("s2abs") && left.includes("s2abs"));
            }
        }
        finally {
            a.busy = false;
            a.source = "";
            const lp = live() || P;
            lp._wvPeopleRenderAll();
        }
    }

    /** A gap's action: the researcher page's own, never a new kind of request. */
    _wvPeopleSourcesDo(win: Window, id: string, act: string, fact: string) {
        const P = this as unknown as DsLive;
        const fail = (e: unknown) => Zotero.debug("[Weavero] people sources act err: " + errText(e));
        if (act === "lookup") P._wvPeopleLookUp(win, id).catch(fail);
        else if (act === "rest") P._wvPeopleRestRead(id, { page: true }).finally(() => P._wvPeopleRenderAll()).catch(fail);
        else if (act === "s2") P._wvPeopleS2FromTab(id).catch(fail);
        else if (act === "s2abs") P._wvPeopleS2FromTab(id, { abstracts: true }).catch(fail);
        else if (act === "scholar") P._wvPeopleProfileAsk(win, { id, at: "gs" });
        else if (act === "scholarRead") P._wvPeopleScholarRead(id).catch(fail);
        else if (act === "add") {
            // Their page in its edit mode, the field open where the value goes.
            const v = P._wvPeopleViewOf(win);
            if (!v) return;
            v.src = null;
            v.sel = id;
            v.pageEdit = true;
            v.pageEditFor = id;
            // What is typed in the page under this one and not saved stays (people-kept.ts).
            const link = fact.startsWith("link.");
            if (!link) { if (!wvPpEditHeld(v)) v.editing = { fact, value: null }; }
            else if (!v.linkDraft || !v.linkDraft.text.trim()) v.linkDraft = { fact, text: "" };
            P._wvPeopleTabRender(win);
            const el = win.document.querySelector("#tabs-deck > [data-wv-people] .wv-pp-main " + (link ? "[data-wv-pp-focus='linkname']" : "[data-wv-pp-editing] input")) as HTMLElement | null;
            if (el) { try { el.scrollIntoView({ block: "center" }); el.focus({ preventScroll: true }); } catch (e) {} }
        }
    }

    /** About the Sources, under the line below `top`: every source Weavero knows, from the tables, in its own words; nothing
     *  of the researcher. The list at the left (a vertical tab list), the one chosen at the right. */
    _wvPeopleSourcesPane(win: Window, main: HTMLElement, top: HTMLElement, aft: WvAftSource["info"] | null): HTMLElement {
        const P = this as unknown as DsLive, doc = win.document;
        const h = wvSplitHandle(doc, main, "dsplit", wvStr("weavero-people-ds-split-label", null, null), true);
        const pane: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-sec wv-pp-ds-pane", undefined, main);
        pane.setAttribute("data-wv-pp-ds-part", "all");
        pane.setAttribute("role", "region");
        const head = wvHtmlEl(doc, "div", "wv-pp-ds-panehead", undefined, pane);
        const t = wvHtmlEl(doc, "div", "wv-pp-sectitle", wvStr("weavero-people-ds-part", { part: "all" }, null), head);
        t.setAttribute("role", "heading");
        t.setAttribute("aria-level", "2");
        pane.setAttribute("aria-label", t.textContent || "");
        wvHtmlEl(doc, "span", "wv-pp-ds-same", wvStr("weavero-people-ds-same", null, null), head);
        wvHtmlEl(doc, "span", "wv-pp-ds-private", wvStr("weavero-people-ds-private", null, null), head);
        const two = wvHtmlEl(doc, "div", "wv-pp-ds-about2", undefined, pane);
        const list: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ds-list", undefined, two), det: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ds-det", undefined, two);
        list.setAttribute("role", "tablist");
        list.setAttribute("aria-orientation", "vertical");
        list.setAttribute("aria-label", t.textContent || "");
        const known = order(), keys = known.filter((k) => !LOCAL.includes(k)).concat(Object.keys(REF_ONLY), LOCAL);
        for (const k of keys) {
            const b = wvHtmlEl(doc, "button", "wv-pp-ds-tab", wvPpSrcMark(k, nameOf(k), true), list);
            b.setAttribute("type", "button");
            b.setAttribute("role", "tab");
            b.id = "wv-pp-ds-tab-" + k;
            b.setAttribute("aria-controls", "wv-pp-ds-card-" + k);
            b.setAttribute("data-wv-pp-ds-pick", k);
            b.setAttribute("data-wv-pp-focus", "ds-pick-" + k);
            b.addEventListener("click", () => { const lp = live(); if (lp) lp._wvPeopleSourcesPick(win, k, false); });
            this._wvPeopleSourcesCard(win, det, k, aft);
        }
        list.addEventListener("keydown", (e: KeyboardEvent) => {
            const at = keys.indexOf((e.target as Element).getAttribute("data-wv-pp-ds-pick") || "");
            const to = e.key === "ArrowDown" ? at + 1 : e.key === "ArrowUp" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? keys.length - 1 : -2;
            if (at < 0 || to === -2 || e.altKey || e.shiftKey || wvAccelAny(e)) return;
            e.preventDefault();
            e.stopPropagation();
            const k = keys[to], lp = live();
            if (!k || !lp) return;
            lp._wvPeopleSourcesPick(win, k, false);
            const b = list.querySelector<HTMLElement>("[data-wv-pp-ds-pick='" + k + "']");
            if (b) b.focus();
        });
        const was = shownOf.get(win) || "";
        this._wvPeopleSourcesPick(win, keys.includes(was) ? was : keys[0], false, pane);
        // The line: a drag, the arrows of its control, a double-click, as on the researcher's page.
        main.style.setProperty("--wv-pp-dsplit", paneH() + "px");
        h.setAttribute("aria-valuemin", "0");
        const em = () => parseFloat(win.getComputedStyle(main).fontSize) || 13;
        const avail = () => top.getBoundingClientRect().height + pane.getBoundingClientRect().height;
        let side: WvPpPstate = "";
        const driver: WvSplitDriver = {
            at: (_x, y) => Math.round(pane.getBoundingClientRect().bottom - y - 0.5),
            clamp: (v) => {
                const lo = Math.ceil(MIN_EM.all * em()), hi = Math.floor(avail() - MIN_EM.top * em()), n = Math.min(Math.max(lo, hi), Math.max(lo, v));
                return Math.abs(n - H_DEF) <= SNAP && H_DEF <= hi ? H_DEF : n;
            },
            show: (v) => { main.style.setProperty("--wv-pp-dsplit", v + "px"); h.setAttribute("aria-valuenow", String(v)); },
            keep: (v) => { if (v === H_DEF) Zotero.Prefs.clear(PREF_H); else Zotero.Prefs.set(PREF_H, v); },
            fold: {
                on: () => main.hasAttribute("data-wv-pp-pstate"),
                past: (v) => { side = avail() - v < (MIN_EM.top / 2) * em() ? "max" : v < (MIN_EM.all / 2) * em() ? "fold" : ""; return !!side; },
                set: (on) => { const to = on ? side || "fold" : ""; side = ""; LINE.set(win, to); },
            },
        };
        h.setAttribute("aria-valuenow", String(paneH()));
        wvSplitWire(h, driver);
        P._wvPeoplePsplitPill(win, main, h, driver, LINE);
        return pane;
    }

    /** The two parts of the page in `win`: both (""), the lower one down to its head ("fold"), or the lower one alone ("max"). */
    _wvPeopleSourcesPaneSet(win: Window, s: WvPpPstate) {
        const P = this as unknown as DsLive;
        states.set(win, s);
        if (s) Zotero.Prefs.set(PREF_STATE, s); else Zotero.Prefs.clear(PREF_STATE);
        const root = P._wvPeopleRootOf(win), main = root && root.querySelector<HTMLElement>(".wv-pp-main[data-wv-pp-ds]");
        if (!main) return;
        main.style.setProperty("--wv-pp-dsplit", paneH() + "px");
        P._wvPeoplePsplitDraw(main, s, LINE);
    }

    /** Source `key` shown in About the Sources (`pane`, else the page's); `open`: from the part above, the pane unfolded for it. */
    _wvPeopleSourcesPick(win: Window, key: string, open: boolean, pane?: HTMLElement) {
        const P = this as unknown as DsLive, root = P._wvPeopleRootOf(win), at = pane || (root && root.querySelector<HTMLElement>(".wv-pp-ds-pane"));
        const tab = at && at.querySelector<HTMLElement>("[data-wv-pp-ds-pick='" + key + "']");
        if (!at || !tab) return;
        if (open && LINE.state(win) === "fold") LINE.set(win, "");
        const other = shownOf.get(win) !== key;
        shownOf.set(win, key);
        for (const b of Array.from(at.querySelectorAll<HTMLElement>("[data-wv-pp-ds-pick]"))) {
            b.setAttribute("aria-selected", b === tab ? "true" : "false");
            b.tabIndex = b === tab ? 0 : -1;
        }
        for (const c of Array.from(at.querySelectorAll<HTMLElement>("[data-wv-pp-ds-card]"))) c.hidden = c.getAttribute("data-wv-pp-ds-card") !== key;
        const det = at.querySelector(".wv-pp-ds-det");
        if (det && other) det.scrollTop = 0;
        if (at.isConnected) tab.scrollIntoView({ block: "nearest" });
    }

    /** What source `k` is, takes, asks, sends; how sure; its limits; its licence: a panel of `det`. */
    _wvPeopleSourcesCard(win: Window, det: HTMLElement, k: string, aft: WvAftSource["info"] | null) {
        const doc = win.document, card: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ds-card", undefined, det);
        card.setAttribute("role", "tabpanel");
        card.id = "wv-pp-ds-card-" + k;
        card.setAttribute("aria-labelledby", "wv-pp-ds-tab-" + k);
        card.setAttribute("data-wv-pp-ds-card", k);
        const line = WV_PP_SRC_LINE[k] || REF_ONLY[k], head = wvHtmlEl(doc, "div", "wv-pp-ds-cardhead", undefined, card);
        wvHtmlEl(doc, "span", "wv-pp-ds-name", wvPpSrcMark(k, nameOf(k), true), head).setAttribute("data-wv-pp-ds-name", k);
        // The source's own address, written out.
        if (line) this._wvPeopleSourcesLink(win, head, "wv-pp-ds-home", line.home.replace(/\/$/, ""), line.home);
        const told = WV_DS_TOLD.includes(k);
        wvHtmlEl(doc, "div", "wv-pp-ds-about", wvStr("weavero-people-ds-about", { source: told ? k : "other" }, null), card);
        const dl: HTMLElement = wvHtmlEl(doc, "dl", "wv-pp-ds-fields", undefined, card);
        const field = (key: string, text: string) => {
            const f = wvHtmlEl(doc, "div", "wv-pp-ds-field", undefined, dl);
            wvHtmlEl(doc, "dt", undefined, wvStr("weavero-people-ds-field", { field: key }, null), f);
            const dd: HTMLElement = wvHtmlEl(doc, "dd", undefined, text, f);
            dd.setAttribute("data-wv-pp-ds-field", key);
            return dd;
        };
        const auto = WV_PP_SOURCES[k as WvPpSource] ? WV_PP_SOURCES[k as WvPpSource].auto : "";
        for (const f of FIELDS) {
            if ((f.only && !f.only.includes(k)) || (f.not && f.not.includes(k))) continue;
            if (f.key === "trust") {
                const how = k === "academictree" ? "tree" : k === "aps" ? "talk" : k === "epmc" ? "works" : k === "s2" || k === "scholar" ? "figures" : k === "crossref" ? "match" : k === "idref" ? "idref" : auto;
                // Google Scholar gives figures, and values to keep or reject.
                if (how) field("trust", [how, ...(k === "scholar" ? ["suggested"] : [])].map((h) => wvStr("weavero-people-ds-trust", { how: h }, null)).join(" "));
            }
            else if (told) {
                const dd = field(f.key, wvStr("weavero-people-ds-" + f.key, { source: k }, null)), terms = WV_PP_SRC_LINE[k] && WV_PP_SRC_LINE[k].terms;
                if (f.key === "licence" && terms) { dd.append(" · "); this._wvPeopleSourcesLink(win, dd, "", wvStr("weavero-people-ds-terms", null, null), terms); }
            }
        }
        // What the source's terms ask to be said, in full (people-pane.ts WV_PP_SRC_LINE).
        if (k === "academictree") field("licence", aftLicence(aft));
        else if (WV_PP_SRC_LINE[k] && WV_PP_SRC_LINE[k].credit) {
            const { credit, terms } = WV_PP_SRC_LINE[k];
            const dd = field("licence", String(credit) + (terms ? " · " : ""));
            if (terms) this._wvPeopleSourcesLink(win, dd, "", wvStr("weavero-people-ds-terms", null, null), terms);
        }
    }
}

const _srcDescriptors: PropertyDescriptorMap = Object.getOwnPropertyDescriptors(_PeopleSourcesPageMixin.prototype);
delete (_srcDescriptors as { constructor?: unknown }).constructor;
export const peopleSourcesPageMethods = _srcDescriptors;
