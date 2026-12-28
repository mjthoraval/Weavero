// Module: addresses kept as plain text in notes (issue #90, links140; MJT
// 2026-12-17, "Choice 1.": switch off single links, no new setting).
//
// With "Show: URLs" (or Zotero links, App links) on, every address in a note
// is clickable, except those the person switched off: a right-click on an
// address, "Keep as Plain Text"; on one switched off, "Make Clickable"; with a
// selection, every address in it at once (a bibliography to send). An
// address whose link the person removes (Weavero's Unlink, or the Unlink of
// Zotero's own link popup) is kept plain too.
//
// Display only: the note's text and HTML never change. The choices live in
// <data dir>/weavero/plain-addresses.json, this computer only, keyed by
// library and note key ("u:<key>" for My Library, "g<groupID>:<key>" for a
// group, "p:<id>" for a researcher's note, which is no Zotero item:
// people-notes.ts) -- the same name on every computer, so a later sync can carry them
// unchanged. An address is matched by its text, as the decoration finds it:
// one choice covers every copy of it in the note; a real link stays a link.
// An address unlinked before this build, on another computer or while
// Weavero was off starts clickable (MJT 2026-12-17, "Fine to keep this
// limitation").
//
// The page half (note-editor-inject.ts) skips the addresses listed on
// `window.__wvPlainAddrs` and finds the ones under a right-click or in the
// selection (`__wvPlainAddrsJSON`).

import { wvMenuItem, wvMenuSeparator } from "../lib/menu";
import { wvLivePlugin } from "../lib/live";
import { wvStorePath, wvStoreRead, wvStoreWrite } from "../lib/store";
import { wvTimeout, wvClearTimeout } from "../lib/timers";
import { schemeAltPart, joinSchemeAlt, buildUrlRegex } from "../lib/links";
import { wvUnsavedAfter, wvUnsavedNotice } from "../lib/unsaved";
import { wvPaStoreFromRead, wvPaAddressOf, wvPaCutForm, wvPaKept, type WvPaEntry as PaEntry, type WvPaDoc as PaDoc } from "../lib/plain-addrs";
import { URL_SCHEMES } from "./url";

declare const Zotero: {
    Libraries: { userLibraryID: number; get(id: number): { libraryType?: string } | false | null };
    Groups: { getGroupIDFromLibraryID(id: number): number | false | null };
    Notifier: {
        registerObserver(o: { notify(event: string, type: string, ids: unknown[], extra?: unknown): void }, types: string[], id: string, prio: number): string;
        unregisterObserver(id: string): void;
    };
    debug(s: string): void;
};

export const PA_FILE = "plain-addresses.json";

/** The URL regex source over every address kind (web, `www.`, zotero://,
 *  each App-link scheme), toggles ignored: an address unlinked while its
 *  kind is off must stay plain once the kind is on again. The same parts
 *  as backlinks.ts BL_EXT_ALT, plus zotero://. */
let paAnySrc = "";
function paAnyAddressSrc(): string {
    if (!paAnySrc) {
        const parts = ["https?:\\/\\/", "\\bwww\\.", "zotero:\\/\\/"]
            .concat(URL_SCHEMES.map((d: { name: string; sep: string }) => schemeAltPart(d.name, d.sep)));
        paAnySrc = buildUrlRegex(joinSchemeAlt(parts)).source;
    }
    return paAnySrc;
}

interface PaItem { key: string; libraryID: number; wvOwn?: boolean; wvOwnID?: string }
interface PaPage {
    __wvPlainAddrs?: string;
    __wvPlainAddrsJSON?: (scopeJSON: string) => string;
    __wvLinkTextsJSON?: () => string;
}
interface PaNoteEditor { item?: PaItem | null }
interface PaFrame {
    contentWindow: { wrappedJSObject?: PaPage } | null;
    closest?(sel: string): PaNoteEditor | null;
}
interface PaAddr { a: string; plain: boolean }
interface PaCtx { ctxX?: number | null; ctxY?: number | null; ctxAt: number }
interface PaMenu { ownerDocument: unknown; firstChild: unknown; insertBefore(a: unknown, b: unknown): unknown }
interface PaElement { nodeType?: number; parentNode?: PaElement | null; closest?(sel: string): unknown }

function paLive(): _PlainAddrsMixin | null {
    return wvLivePlugin() as unknown as _PlainAddrsMixin | null;
}

/** A caught error as text, for Zotero.debug. */
function paErrText(e: unknown): string {
    if (typeof e === "string") return e;
    const m = e && typeof e === "object" ? (e as { message?: unknown }).message : null;
    return typeof m === "string" ? m : "error";
}

class _PlainAddrsMixin {
    declare _wvPa: PaDoc | null;
    declare _wvPaLoading: Promise<PaDoc> | null;
    declare _wvPaReadOnly: boolean;
    /** Read-only because a newer Weavero wrote the file. */
    declare _wvPaNewer: boolean;
    declare _wvPaPushWaits: boolean;
    declare _wvPaSaveT: unknown;
    /** The pending save holds a choice of the user: a failure is said. */
    declare _wvPaSay: boolean;
    declare _wvDestroyed: boolean;
    declare URL_REGEX: RegExp;
    declare _getEnableNotes: () => boolean;
    declare _refreshNoteLinkifyRegex: () => void;
    declare _wvNnPage: (iframe: unknown) => PaPage | null;
    declare _wvWireTag: () => string;

    /** The note's name in the store: "u:<key>" in My Library,
     *  "g<groupID>:<key>" in a group, "p:<id>" for a researcher's; "" when
     *  it has none. */
    _wvPaKey(item: PaItem | null | undefined): string {
        try {
            if (item && item.wvOwn) return item.wvOwnID ? "p:" + item.wvOwnID : "";
            if (!item || !item.key) return "";
            if (item.libraryID === Zotero.Libraries.userLibraryID) return "u:" + item.key;
            const lib = Zotero.Libraries.get(item.libraryID);
            if (lib && lib.libraryType === "group") {
                const gid = Zotero.Groups.getGroupIDFromLibraryID(item.libraryID);
                return gid ? "g" + gid + ":" + item.key : "";
            }
        }
        catch (e) {}
        return "";
    }

    async _wvPaLoad(): Promise<PaDoc> {
        if (this._wvPa) return this._wvPa;
        if (this._wvPaLoading == null) {
            this._wvPaLoading = (async () => {
                const r = await wvStoreRead(wvStorePath(PA_FILE), { guard: true });
                // An unreadable file (a lock, antivirus) or a newer Weavero's
                // is kept and never overwritten this session.
                const { doc, readOnly, newer } = wvPaStoreFromRead(r);
                this._wvPaReadOnly = readOnly;
                this._wvPaNewer = newer;
                if (readOnly) Zotero.debug("[Weavero] " + PA_FILE + " kept as it is, not written this session (" + r.status + ")");
                if (!this._wvDestroyed) this._wvPa = doc;
                return doc;
            })();
        }
        return this._wvPaLoading;
    }

    /** `silent`: not the user's own choice, nothing to say when the write fails. */
    _wvPaSave(silent?: boolean) {
        if (!this._wvPa || this._wvPaReadOnly || this._wvDestroyed) return;
        if (!silent) this._wvPaSay = true;
        if (this._wvPaSaveT) wvClearTimeout(this._wvPaSaveT);
        this._wvPaSaveT = wvTimeout(() => {
            this._wvPaSaveT = null;
            void this._wvPaWrite();
        }, 200);
    }

    /** The write itself; a choice that did not reach the file is said once, under the command's own name. */
    async _wvPaWrite() {
        if (!this._wvPa || this._wvPaReadOnly) return;
        const silent = !this._wvPaSay;
        this._wvPaSay = false;
        await wvUnsavedAfter(this, "pa", "weavero-menu-note-addr-plain", silent, wvStoreWrite(wvStorePath(PA_FILE), this._wvPa, { report: true }));
    }

    /** Write now (a spec): the pending save's file. */
    async _wvPaFlush() {
        if (this._wvPaSaveT) { wvClearTimeout(this._wvPaSaveT); this._wvPaSaveT = null; }
        await this._wvPaWrite();
    }

    /** A spec's restart: the store written, forgotten, and read from disk. */
    async _wvPaReloadForTest(): Promise<PaDoc> {
        await this._wvPaFlush();
        this._wvPa = null;
        this._wvPaLoading = null;
        return this._wvPaLoad();
    }

    /** The addresses `item` keeps as plain text ([] while the store loads). */
    _wvPaList(item: PaItem | null | undefined): string[] {
        const k = this._wvPaKey(item);
        const doc = this._wvPa;
        if (!k || !doc) return [];
        return (doc.notes[k] || []).map((e) => String(e.a));
    }

    /** Keep `addrs` plain (`plain` true) or make them clickable again, in
     *  note `item`; `by` is "menu" or "unlink". Every open editor of the note
     *  shows the change. The number of addresses changed. A file that cannot
     *  be written this session: said once, the choice ends with it. */
    _wvPaSet(item: PaItem | null | undefined, addrs: string[], plain: boolean, by: string): number {
        const k = this._wvPaKey(item);
        const doc = this._wvPa;
        if (!k || !doc) return 0;
        const list: PaEntry[] = (doc.notes[k] || []).slice();
        let n = 0;
        const t = new Date().toISOString();
        for (const raw of addrs) {
            const a = String(raw || "");
            if (!a) continue;
            const kept = wvPaKept(a, new Set(list.map((e) => e.a)));
            if (kept === plain) continue;
            if (plain) list.push({ a, t, by });
            else for (const form of [a, wvPaCutForm(a)]) { const i = list.findIndex((e) => e.a === form); if (i >= 0) list.splice(i, 1); }
            n++;
        }
        if (!n) return 0;
        if (this._wvPaReadOnly) wvUnsavedNotice(this, "pa", this._wvPaNewer ? "weavero-note-addr-unsaved-newer" : "weavero-note-addr-unsaved");
        if (list.length) doc.notes[k] = list;
        else delete doc.notes[k];
        this._wvPaSave();
        try { this._refreshNoteLinkifyRegex(); } catch (e) {}
        return n;
    }

    /** Two researchers merged, their notes joined: what `from`'s note keeps plain, `to`'s does (joinrev141). */
    async _wvPaMove(from: string, to: string): Promise<void> {
        try {
            await this._wvPaLoad();
            const own = (id: string): PaItem => ({ key: "", libraryID: 0, wvOwn: true, wvOwnID: id });
            const addrs = this._wvPaList(own(from));
            if (!addrs.length) return;
            this._wvPaSet(own(to), addrs, true, "merge");
            this._wvPaSet(own(from), addrs, false, "merge");
        }
        catch (e) { Zotero.debug("[Weavero] plain addresses of a merged researcher err: " + paErrText(e)); }
    }

    /** Hand the note's list to the editor page in `iframe` (every install
     *  attempt, every re-decorate pass). The first call starts the store's
     *  read and re-decorates every open editor once it is in: once, however
     *  many pushes wait for it (the startup gate can hold the read 20 s). */
    _wvPaPush(iframe: PaFrame) {
        try {
            const wj = iframe && iframe.contentWindow && iframe.contentWindow.wrappedJSObject;
            if (!wj) return;
            const ne = iframe.closest ? iframe.closest("note-editor") : null;
            const item = ne && ne.item;
            if (!this._wvPa) {
                wj.__wvPlainAddrs = "";
                if (this._wvPaPushWaits) return;
                this._wvPaPushWaits = true;
                this._wvPaLoad().finally(() => { this._wvPaPushWaits = false; }).then(() => {
                    const p = paLive();
                    if (p && p._wvPa) p._refreshNoteLinkifyRegex();
                }).catch(() => {});
                return;
            }
            wj.__wvPlainAddrs = JSON.stringify(item ? this._wvPaList(item) : []);
        }
        catch (e) {}
    }

    /** The page's addresses for `scope` (note-editor-inject.ts plainAddrsJSON). */
    _wvPaAddrs(iframe: unknown, scope: { mode: string; x?: number | null; y?: number | null }): PaAddr[] {
        const wj = this._wvNnPage(iframe);
        if (!wj || typeof wj.__wvPlainAddrsJSON !== "function") return [];
        try {
            const r = JSON.parse(String(wj.__wvPlainAddrsJSON(JSON.stringify(scope)))) as { addrs?: PaAddr[] } | null;
            return (r && r.addrs) || [];
        }
        catch (e) { return []; }
    }

    /** Distinct addresses of `addrs` whose `plain` is `plain`. */
    _wvPaPick(addrs: PaAddr[], plain: boolean): string[] {
        const out: string[] = [];
        for (const l of addrs) if (!!l.plain === plain && out.indexOf(l.a) < 0) out.push(l.a);
        return out;
    }

    /** The entries of the note's own menu (from note-nav.ts
     *  _wvNnOnMenuShowing), at its top as the citation entries: on a
     *  right-clicked address, "Keep as Plain Text" or "Make Clickable"; with
     *  a selection holding addresses, "Keep Addresses in Selection as Plain
     *  Text (N)" and / or "Make Addresses in Selection Clickable (N)", N the
     *  distinct addresses each acts on. */
    _wvPaMenuAdd(ne: PaNoteEditor, iframe: unknown, menu: PaMenu, st: PaCtx | null) {
        try {
            if (!this._getEnableNotes() || !this._wvPa) return;
            const item = ne && ne.item;
            if (!item || !this._wvPaKey(item)) return;
            const doc = menu.ownerDocument;
            const run = (addrs: string[], plain: boolean) => {
                const p = paLive();
                if (p) p._wvPaSet(ne.item, addrs, plain, "menu");
            };
            const top: unknown[] = [];
            if (st && st.ctxX != null && Date.now() - st.ctxAt <= 3000) {
                const l = this._wvPaAddrs(iframe, { mode: "at", x: st.ctxX, y: st.ctxY })[0];
                if (l) {
                    top.push(wvMenuItem(doc, {
                        l10n: { id: l.plain ? "weavero-menu-note-addr-clickable" : "weavero-menu-note-addr-plain" },
                        attrs: { id: l.plain ? "wv-note-plain-clickable" : "wv-note-plain-keep" },
                        onCommand: () => run([l.a], !l.plain),
                    }));
                }
            }
            const sel = this._wvPaAddrs(iframe, { mode: "sel" });
            const toPlain = this._wvPaPick(sel, false);
            const toLink = this._wvPaPick(sel, true);
            if (toPlain.length) {
                top.push(wvMenuItem(doc, { l10n: { id: "weavero-menu-note-addr-sel-plain", args: { n: toPlain.length } },
                    attrs: { id: "wv-note-plain-sel-keep" }, onCommand: () => run(toPlain, true) }));
            }
            if (toLink.length) {
                top.push(wvMenuItem(doc, { l10n: { id: "weavero-menu-note-addr-sel-clickable", args: { n: toLink.length } },
                    attrs: { id: "wv-note-plain-sel-clickable" }, onCommand: () => run(toLink, false) }));
            }
            if (top.length) {
                const sep = wvMenuSeparator(doc);
                sep.id = "wv-note-plain-sep";
                menu.insertBefore(sep, menu.firstChild);
                for (const mi of top.reverse()) menu.insertBefore(mi, menu.firstChild);
            }
        }
        catch (er) { Zotero.debug("[Weavero] plain-address menu err: " + paErrText(er)); }
    }

    /** The address in `text`, as the page finds it, when the text is one
     *  address from end to end (lib/plain-addrs.ts wvPaAddressOf), of ANY kind
     *  Weavero can make clickable, whatever its toggle says now; else "".
     *  Never the live URL_REGEX: it leaves out the kinds switched off, and
     *  Zotero's own popup Unlink is there ONLY while the link's kind is off,
     *  so every popup unlink of an https address read "" and was never kept
     *  plain (issue #90, 2026-12-17, note-plain-address-popup.spec.js). */
    _wvPaWholeAddress(text: string): string {
        try { return wvPaAddressOf(text, paAnyAddressSrc()); }
        catch (e) { return ""; }
    }

    /** A link whose text is one whole address was just removed from note
     *  `item` (Weavero's Unlink, or Zotero's own popup): keep that address
     *  plain, so it does not come back clickable. `text`: the link's text. */
    _wvPaOnUnlink(item: PaItem | null | undefined, text: string) {
        try {
            const a = this._wvPaWholeAddress(text);
            if (!a || !item) return;
            if (this._wvPa) { this._wvPaSet(item, [a], true, "unlink"); return; }
            this._wvPaLoad().then(() => {
                const p = paLive();
                if (p) p._wvPaSet(item, [a], true, "unlink");
            }).catch(() => {});
        }
        catch (e) {}
    }

    /** The note shown in editor document `idoc`, or null. */
    _wvPaItemOfDoc(idoc: { defaultView?: { browsingContext?: { embedderElement?: PaFrame | null } | null } | null } | null): PaItem | null {
        try {
            const fr = idoc && idoc.defaultView && idoc.defaultView.browsingContext
                && idoc.defaultView.browsingContext.embedderElement;
            const ne = fr && fr.closest ? fr.closest("note-editor") : null;
            return (ne && ne.item) || null;
        }
        catch (e) { return null; }
    }

    /** The texts under a link in the editor in `iframe`, with how often each
     *  stands there (note-editor-inject.ts linkTextsJSON); null when no note
     *  is open in it: "cannot tell", never "no link". */
    _wvPaLinkTexts(iframe: unknown): Map<string, number> | null {
        const wj = this._wvNnPage(iframe);
        if (!wj || typeof wj.__wvLinkTextsJSON !== "function") return null;
        try {
            const l = JSON.parse(String(wj.__wvLinkTextsJSON())) as string[] | null;
            if (!l) return null;
            const m = new Map<string, number>();
            for (const t of l) m.set(t, (m.get(t) || 0) + 1);
            return m;
        }
        catch (e) { return null; }
    }

    /** A press on a button of Zotero's OWN link popup (shown when Weavero
     *  does not take the link over: its "Show:" toggle off). Its Unlink
     *  removes the link and leaves no trace Weavero can read later, so the
     *  note's links are read at the press and again after it: a text no link
     *  holds any more, when it is an address, stays plain (issue #90; the
     *  reply to the reporter promises it for 1.4.0). The button is never
     *  named: Edit changes nothing at once, Set (the edit field's button)
     *  changes the link's address but keeps its text under a link, and Set on
     *  an emptied field is an unlink too. Only the same note, still open in
     *  the same editor, is compared: a note closed or changed for another
     *  within the second made every one of its links read as removed (review
     *  2026-12-18, test/note-plain-address-guard.spec.js). */
    _wvPaPopupPress(e: { target?: PaElement | null } | null, ne: PaNoteEditor, iframe: unknown) {
        try {
            let t = e && e.target;
            if (t && t.nodeType === 3) t = t.parentNode;
            if (!t || !t.closest || !t.closest(".popup.link-popup") || !t.closest("button")) return;
            const item = ne && ne.item;
            const key = this._wvPaKey(item);
            const before = key ? this._wvPaLinkTexts(iframe) : null;
            if (!before) return;
            const check = () => {
                const p = paLive();
                if (!p || p._wvPaKey(ne.item) !== key) return;
                const after = p._wvPaLinkTexts(iframe);
                if (!after) return;
                for (const [text, n] of before) {
                    if ((after.get(text) || 0) < n) p._wvPaOnUnlink(item, text);
                }
            };
            // Zotero acts on the press or on the click after it.
            wvTimeout(check, 300);
            wvTimeout(check, 1200);
        }
        catch (er) {}
    }

    /** From init: the store's read starts, and the item observer that drops
     *  erased notes is wired (stamped, as every Notifier observer). */
    _wvPaInit() {
        try {
            this._wvPaLoad().catch(() => {});
            const g = Zotero as unknown as { _wvPaObsID?: string; _wvPaObsVer?: string };
            const tag = this._wvWireTag();
            if (g._wvPaObsID) {
                if (g._wvPaObsVer === tag) return;
                try { Zotero.Notifier.unregisterObserver(g._wvPaObsID); } catch (e) {}
                delete g._wvPaObsID;
            }
            g._wvPaObsVer = tag;
            g._wvPaObsID = Zotero.Notifier.registerObserver({
                notify: (event: string, type: string, ids: unknown[], extra?: unknown) => {
                    try {
                        if (event !== "delete" || type !== "item") return;
                        const lp = paLive();
                        if (!lp || lp._wvWireTag() !== tag) return;
                        lp._wvPaOnDelete(ids || [], extra);
                    }
                    catch (e) {}
                },
            }, ["item"], "weavero-plain-addrs", 96);
        }
        catch (e) { Zotero.debug("[Weavero] plain-addrs init err: " + paErrText(e)); }
    }

    /** From destroy(): the observer goes, a pending save is written. */
    _wvPaDestroy() {
        try {
            const g = Zotero as unknown as { _wvPaObsID?: string; _wvPaObsVer?: string };
            if (g._wvPaObsID) {
                try { Zotero.Notifier.unregisterObserver(g._wvPaObsID); } catch (e) {}
                delete g._wvPaObsID;
                delete g._wvPaObsVer;
            }
            if (this._wvPaSaveT) {
                wvClearTimeout(this._wvPaSaveT);
                this._wvPaSaveT = null;
                if (this._wvPa && !this._wvPaReadOnly) void wvStoreWrite(wvStorePath(PA_FILE), this._wvPa);
            }
        }
        catch (e) {}
    }

    /** Erased notes leave the store (the item notifier's "delete"; the
     *  trash keeps them). */
    _wvPaOnDelete(ids: unknown[], extraData: unknown) {
        try {
            const doc = this._wvPa;
            if (!doc) return;
            const ex = (extraData || {}) as Record<string, { key?: string; libraryID?: number } | undefined>;
            let changed = false;
            for (const id of ids) {
                if (typeof id !== "number" && typeof id !== "string") continue;
                const x = ex[String(id)];
                if (!x || !x.key || x.libraryID == null) continue;
                const k = this._wvPaKey({ key: x.key, libraryID: x.libraryID });
                if (k && doc.notes[k]) { delete doc.notes[k]; changed = true; }
            }
            if (changed) this._wvPaSave(true);
        }
        catch (e) {}
    }
}

const _plainAddrsDescriptors: PropertyDescriptorMap = Object.getOwnPropertyDescriptors(_PlainAddrsMixin.prototype);
delete (_plainAddrsDescriptors as { constructor?: unknown }).constructor;
export const plainAddrsMethods = _plainAddrsDescriptors;
