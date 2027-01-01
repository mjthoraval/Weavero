// What is typed in a researcher's page and not saved yet, kept when the page is left: Back, the left pane or another
// researcher dropped it without a word (found by hand 2026-12-27). The page opened again shows its forms as they were, in the
// edit mode they were in. Per window and until the tab closes; Done and Cancel leave nothing to keep.
// Guard: test/people-kept-form.spec.js. And on the page itself, a field with unsaved text gives way to no other (test/people-twoforms.spec.js).

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { profAsk, type WvPpAsk } from "../lib/people-ask";
import type { WvPpView } from "./people";
import type { CardEdit } from "./people-cards";
import type { WvPpRecord } from "../lib/people-record";

const FIELDS = ["editing", "nameEdit", "evEdit", "evForm", "linkDraft", "pageEdit", "pageEditFor"] as const satisfies ReadonlyArray<keyof WvPpView>;
export interface WvPpKept { view: Partial<WvPpView>; ask: WvPpAsk | null; card: CardEdit | null }

interface Host {
    _wvPeopleGetRec(id: string): WvPpRecord | null;
    _wvPeoplePageStaged(win: Window): boolean;
    _wvPeopleCardEdit(win: Window): CardEdit | null;
    _wvPeopleCardPut(win: Window, e: CardEdit | null): void;
    _wvPeopleNameEditWire(win: Window): void;
}
const live = (): Host | null => wvLivePlugin() as unknown as Host | null;

/** Another value is to be edited: does the field open now hold unsaved text? Then it stays, and says why. */
export function wvPpEditHeld(v: Pick<WvPpView, "editing">): boolean {
    const e = v.editing;
    if (!e || e.text == null || e.text === e.was) return false;
    e.err = wvStr("weavero-people-edit-first", null, null);
    return true;
}

/** The page `v` shows is about to be left: its forms are put aside when something is typed in them. */
export function wvPpKeep(win: Window, v: WvPpView): void {
    const P = live(), id = v.sel;
    if (!P || !id) return;
    const n = v.nameEdit, r = n && n.id === id ? P._wvPeopleGetRec(id) : null;
    const kept = v.kept || (v.kept = new Map());
    kept.delete(id);
    if (!P._wvPeoplePageStaged(win) && !(n && r && (n.last !== r.last || n.first !== r.first))) return;
    const a = profAsk.get(win), ask = a && a.id === id ? { ...a, busy: false } : null;
    kept.set(id, { view: Object.fromEntries(FIELDS.map((k) => [k, v[k]])), ask, card: P._wvPeopleCardEdit(win) });
    // Not the next researcher's.
    v.editing = null; v.nameEdit = null; v.evEdit = null; v.evForm = null; v.linkDraft = null;
    v.pageEdit = false; v.pageEditFor = null;
    if (ask) profAsk.delete(win);
    P._wvPeopleCardPut(win, null);
}

/** Researcher `id`'s page is opened: what was typed there is back. Called once the view's own fields are set. */
export function wvPpKeptBack(win: Window, v: WvPpView, id: string): void {
    const P = live(), k = v.kept && v.kept.get(id);
    if (!P || !k || !v.kept) return;
    v.kept.delete(id);
    Object.assign(v, k.view);
    if (k.ask) profAsk.set(win, k.ask);
    P._wvPeopleCardPut(win, k.card);
    if (v.nameEdit) P._wvPeopleNameEditWire(win);
}
