// Session bookmarks, the parts that need no Zotero (plan work/session-bookmark-
// plan-2026-12-06.md; MJT 2026-12-06: "I meant adding a new bookmark type that
// would open another session"). A bookmark of `type: "session"` names a tab
// session by its id (sessions.ts, tab-sessions.json); its click switches to that
// session after a question (Q1), the current session's bookmark carries the
// "you are here" mark, a deleted session leaves an orphan (Q5).
//  - the record a session bookmark stores;
//  - what a bookmark is against the session store: current, other, missing
//    (orphan), off (sessions turned off), unknown (the store not loaded yet or
//    unreadable -- never an orphan then, the flip-flop rule of src-ts-windows.md);
//  - the name a row shows: the session's live name until the user renames the
//    bookmark, computed at DRAW time only (nothing writes the label back);
//  - the auto slot's re-key (its id is fixed: bookmarked as it is, a later auto
//    slot would silently become the bookmark's target);
//  - the badge (the List All Tabs "S" badge as an image, for an icon slot).
// The picker's list is lib/session-move.ts wvSessionTargets({ current: "first",
// auto: "last" }). Guard: test/unit/session-bm.unit.ts; in Zotero:
// test/session-bookmark.spec.js.

import { WV_SESSION_AUTO_ID, type WvSessionEntry } from "./session-move";

export const WV_SESSION_BM_TYPE = "session";

/** What the helpers read of a bookmark record (bookmarks.json). */
export interface WvSessBm { id?: unknown; type?: unknown; sessionId?: unknown; label?: unknown; originalLabel?: unknown; renamed?: unknown; created?: unknown }

/** What the helpers read of the session store (sessions.ts). `loaded`: the
 *  file was read (`_wvTabSessionInit` resolved); `readOnly`: it could not be
 *  read, so the list in memory is an empty stand-in. */
export interface WvSessBmStore { enabled: boolean; loaded: boolean; readOnly: boolean; activeId: string | null; sessions: readonly WvSessionEntry[] }

export type WvSessBmState = "current" | "other" | "missing" | "off" | "unknown";

export interface WvSessBmRecord { id: string; type: "session"; sessionId: string; label: string; originalLabel: string; created: string }

const nameOf = (s: WvSessionEntry | null | undefined): string => (s && typeof s.name === "string") ? s.name : "";

/** A session bookmark of `sess`: its name (or `unnamed`, the session menus'
 *  "Session") as label and original label. Duplicates are allowed, as for every
 *  bookmark kind (bookmarks.ts `_bmAddItemSync`). */
export function wvSessBmMake(sess: WvSessionEntry, id: string, created: string, unnamed: string): WvSessBmRecord {
    const name = nameOf(sess) || unnamed;
    return { id, type: "session", sessionId: String(sess.id), label: name, originalLabel: name, created };
}

/** The bookmark against the store. Off first (the stored sessions sleep while
 *  sessions are off); then "cannot tell" while the store is not loaded or was
 *  unreadable (never an orphan: that would flash, dim, and invite a delete of a
 *  bookmark whose session is fine). */
export function wvSessBmState(bm: WvSessBm | null | undefined, st: WvSessBmStore): WvSessBmState {
    if (!st.enabled) return "off";
    if (!st.loaded || st.readOnly) return "unknown";
    const id = bm && typeof bm.sessionId === "string" ? bm.sessionId : "";
    if (!id || !(st.sessions || []).some((s) => s && s.id === id)) return "missing";
    return id === st.activeId ? "current" : "other";
}

/** The user gave the bookmark its own name: the `renamed` flag, else (records
 *  from before the flag) a label that differs from the original (bookmarks.ts
 *  `_bmReaderIsRenamed`, the same rule for every kind). */
export function wvSessBmIsRenamed(bm: WvSessBm | null | undefined): boolean {
    if (!bm) return false;
    if (bm.renamed != null) return !!bm.renamed;
    return bm.originalLabel != null && bm.label !== bm.originalLabel;
}

/** The session's live name, when the store can tell and the session has one:
 *  the bookmark's default name (Reset to Default Name, the editor's default). */
export function wvSessBmDefaultName(bm: WvSessBm | null | undefined, st: WvSessBmStore): string | null {
    if (!bm || !st.loaded || st.readOnly) return null;
    const id = typeof bm.sessionId === "string" ? bm.sessionId : "";
    const s = id ? (st.sessions || []).find((x) => x && x.id === id) : null;
    const n = nameOf(s);
    return n ? n : null;
}

/** The name a row shows: the user's own name; else the session's live name (a
 *  session is born with a date name and renamed later); else what is stored. */
export function wvSessBmLabel(bm: WvSessBm | null | undefined, st: WvSessBmStore): string {
    if (!bm) return "";
    const stored = typeof bm.label === "string" && bm.label ? bm.label
        : (typeof bm.originalLabel === "string" ? bm.originalLabel : "");
    if (wvSessBmIsRenamed(bm)) return stored;
    return wvSessBmDefaultName(bm, st) || stored;
}

/** The bookmarks of session `sessionId` in `flat` (a flattened bookmark tree), in order. */
export function wvSessBmFor<T extends WvSessBm>(flat: readonly (T | null | undefined)[] | null | undefined, sessionId: string): T[] {
    const out: T[] = [];
    for (const b of (Array.isArray(flat) ? flat : [])) {
        if (b && b.type === WV_SESSION_BM_TYPE && b.sessionId === sessionId) out.push(b);
    }
    return out;
}

/** Give the auto slot `__wv_autosave__` the id `newId` (and the active id with
 *  it), so it becomes an ordinary session that a bookmark can name for good:
 *  the slot's id is fixed, and a slot deleted then made again by a later switch
 *  would otherwise be a stale bookmark's target. The mark of a switch to it whose last
 *  windows are still to come goes with it: left behind, it turned the recording off
 *  (review j5-sessions 1, 2026-12-23). False when nothing changed. */
export function wvSessBmRekeyAuto(doc: { activeSessionId?: string | null; switchingTo?: string; sessions?: WvSessionEntry[] }, newId: string): boolean {
    if (!doc || !newId || !Array.isArray(doc.sessions)) return false;
    if (doc.sessions.some((s) => s && s.id === newId)) return false;
    const slot = doc.sessions.find((s) => s && s.id === WV_SESSION_AUTO_ID);
    if (!slot) return false;
    slot.id = newId;
    if (doc.activeSessionId === WV_SESSION_AUTO_ID) doc.activeSessionId = newId;
    if (doc.switchingTo === WV_SESSION_AUTO_ID) doc.switchingTo = newId;
    return true;
}

/** What the session bookmarks' rows depend on in the session store: a redraw is
 *  owed when it changes (a switch, a rename, a delete, the gate, the load) --
 *  and not on a tracking flush, which changes only tabs. */
export function wvSessBmSig(st: WvSessBmStore): string {
    const parts = [st.enabled ? "1" : "0", st.loaded ? "1" : "0", st.readOnly ? "1" : "0", String(st.activeId || "")];
    for (const s of (st.sessions || [])) if (s) parts.push(String(s.id) + "=" + nameOf(s));
    return JSON.stringify(parts);
}

const xmlEsc = (s: string) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The List All Tabs session badge (sessions.ts `.wv-sessmenu-dot`: an amber
 *  rounded square, an italic serif letter in white) as a 16-px SVG image, for a
 *  bookmark row's icon slot and a menu entry's image (both take an image URL).
 *  The viewBox is the shown size and the square sits on whole pixels. `letter`
 *  is localized text (weavero-session-dot): escaped, never markup. */
export function wvSessBmBadgeUri(letter: string, color: string): string {
    return "data:image/svg+xml," + encodeURIComponent(wvSessBmBadgeSvg(letter, color));
}

/** The same badge as SVG markup (the bookmark filter's Kind chip draws markup). */
export function wvSessBmBadgeSvg(letter: string, color: string): string {
    return "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"16\" height=\"16\" viewBox=\"0 0 16 16\">"
        + "<rect x=\"0\" y=\"0\" width=\"16\" height=\"16\" rx=\"4\" ry=\"4\" fill=\"" + xmlEsc(color) + "\"/>"
        + "<text x=\"8\" y=\"12\" text-anchor=\"middle\" fill=\"#fff\" font-family=\"Georgia, 'Times New Roman', serif\""
        + " font-style=\"italic\" font-weight=\"700\" font-size=\"11\">" + xmlEsc(letter) + "</text></svg>";
}
