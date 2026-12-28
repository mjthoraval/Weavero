// The saved windows (Save and Close Window, weavero/saved-windows.json), the parts that need no Zotero.
// Guards: test/unit/saved-windows.unit.ts, test/saved-window-sessions.spec.js, test/saved-window-docs.spec.js.

/** The session whose box in List All Tabs shows a saved window: the one it was saved in (`own`) while
 *  that one is in the list, else the current one's (`current`, null when there is none). By the exact id
 *  alone, a window whose session was deleted, or never was one, was shown nowhere, with no way to open it
 *  (independent review, 2026-12-26). Drawing only: the record keeps its session. `listed`: the sessions the
 *  list has a box for, none when sessions are turned off. */
export function wvSavedWindowShownIn(own: string | null | undefined, current: string | null | undefined, listed: readonly string[]): string | null {
    return own && own !== current && listed.includes(own) ? own : current || null;
}

// ---- Whose documents a saved window holds --------------------------------
// A tab was stored by its number, which is this computer's own: in a file put back on another computer, or
// after a data folder is made anew, the number is another document, and that one was opened (independent
// review, 2026-12-26). Its library ("u", "g<groupID>") and key are written beside the number, which an older
// Weavero still reads. The key decides. A tab stored without one is what its number finds only when the title
// stored agrees. What is not found is said, stays in the file, and nothing is opened for it.

/** A saved tab: a main window's (the number in `data`) or a reader window's. */
export interface WvSavedDocTab { type?: string; title?: string; itemID?: number | string | null; data?: { itemID?: number | string | null; [k: string]: unknown }; lib?: string; key?: string; [k: string]: unknown }
export interface WvSavedEntry { kind?: string; tabs?: WvSavedDocTab[]; count?: number; savedAt?: number; putBack?: boolean; renamesAsked?: boolean; [k: string]: unknown }

/** What the rule asks Zotero. */
export interface WvSavedLook {
    keyOf(itemID: number): { lib: string; key: string } | null;
    /** Null: no such library, or no such document in it. */
    idOf(lib: string, key: string): number | null;
    /** The titles its tab can have (wvSavedTitles); null: no such document; "unloaded": its library is not loaded yet. */
    titles(itemID: number): string[] | "unloaded" | null;
    /** The one of its titles that many documents have ("PDF", an empty note's), "" for none. */
    vague(itemID: number): string;
}

/** A tab's document here. `sure` false: by its number, with nothing to check it by (yet). */
export type WvSavedDoc = { itemID: number; sure: boolean } | null;

export const wvSavedIsDoc = (t: WvSavedDocTab | null | undefined): boolean => !!t && !String(t.type || "").startsWith("library") && wvSavedNumber(t) != null;

function wvSavedNumber(t: WvSavedDocTab): number | null {
    const id = t.itemID != null ? t.itemID : t.data && t.data.itemID;
    return id != null && Number(id) > 0 ? Number(id) : null;
}

/** Titles are compared without the marks around a name in another script, which Zotero takes off on Windows only. */
const plain = (s: unknown): string => (typeof s === "string" ? s : "").replace(/[\u200e\u200f\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim().normalize();

/** Every title Zotero gives a document's tab (Item.getTabTitle, zotero 11.0: by "Show tabs as", and by whether
 *  it is its item's main attachment). `own`: its own title. */
export function wvSavedTitles(d: { own: string; file?: string; parent?: { title: string; creator: string; year: string } | null }): string[] {
    const out = [d.own, d.file || ""];
    if (d.parent) {
        const { title, creator } = d.parent, year = d.parent.year === "0000" ? "" : d.parent.year;
        for (const parts of [[title], [creator, year, title], [title, creator, year]]) out.push(parts.filter(Boolean).join(" - "));
        for (const parts of [[], [creator, year]]) out.push([d.own, ...parts].filter(Boolean).join(" - "));
    }
    return [...new Set(out.map(plain).filter(Boolean))];
}

/** The document of each of a saved window's tabs, in their order. One stored with no title and no key has only
 *  the rest of its window to go by: with another tab there that is not what its number finds, it is not either. */
export function wvSavedDocs(tabs: readonly WvSavedDocTab[], look: WvSavedLook): WvSavedDoc[] {
    let agree = false, differ = false;
    const docs = tabs.map((t): WvSavedDoc => {
        if (t.key) {
            const id = look.idOf(String(t.lib || ""), t.key);
            return id ? { itemID: id, sure: true } : null;
        }
        const id = wvSavedNumber(t), titles = id == null ? null : look.titles(id);
        if (id == null || !titles) return null;
        const want = plain(t.title);
        if (titles === "unloaded" || !want) return { itemID: id, sure: false };
        const same = titles.includes(want);
        if (same) agree = true; else differ = true;
        return same ? { itemID: id, sure: true } : null;
    });
    return docs.map((d, i) => {
        if (!d || d.sure || plain(tabs[i].title)) return d;
        return differ ? null : { itemID: d.itemID, sure: agree };
    });
}

/** `t` with its document's library and key beside its number. */
export function wvSavedTabKeyed(t: WvSavedDocTab, look: WvSavedLook): WvSavedDocTab {
    const k = wvSavedIsDoc(t) ? look.keyOf(wvSavedNumber(t)!) : null;
    return k && k.lib && k.key ? { ...t, lib: k.lib, key: k.key } : t;
}

/** Gives the tabs stored without a key theirs, where the document is sure. True when one got it. */
export function wvSavedEntryKey(e: WvSavedEntry, look: WvSavedLook): boolean {
    const tabs = e.tabs || [], docs = wvSavedDocs(tabs, look);
    let any = false;
    tabs.forEach((t, i) => {
        const d = docs[i];
        if (!wvSavedIsDoc(t) || t.key || !d || !d.sure) return;
        const k = look.keyOf(d.itemID);
        if (!k || !k.lib) return;
        t.lib = k.lib;
        t.key = k.key;
        any = true;
    });
    return any;
}

/** The file of the saved windows `doc`, from a backup or an export, as it is put back: it can be another computer's, and its
 *  windows say so. Nothing in a backup names the computer it was made on. */
export function wvSavedPutBack<T>(doc: T): T {
    const list = (doc as { windows?: unknown } | null)?.windows;
    if (Array.isArray(list)) for (const e of list as Array<WvSavedEntry | null>) if (e && typeof e === "object") e.putBack = true;
    return doc;
}

/** Whether the papers of `e` renamed since are still to be asked for: once, when its libraries are loaded. Later its numbers
 *  could be other documents'. */
export function wvSavedToAsk(e: WvSavedEntry, look: WvSavedLook): boolean {
    const old = e.putBack || e.renamesAsked ? [] : (e.tabs || []).filter((t) => wvSavedIsDoc(t) && !t.key);
    return old.length > 0 && !old.some((t) => look.titles(wvSavedNumber(t)!) === "unloaded");
}

/** The tabs of the saved windows `all` stored without a key whose title is not their document's any more, in a window
 *  saved on this computer: a paper renamed since, a note whose first line changed. A wrong paper is worse than one not
 *  found, so this computer is proved by documents that agree by number and by a title of their own (not "PDF"; a key is no
 *  proof, it may come from such a title): in the tab's window more of them than of those that do not, the tab being one of
 *  these, so two at least. And no key of the file has another number here. When a window was saved is no proof: the clocks
 *  of two computers differ. Two computers synced from one account can agree on most numbers and still differ on some: the
 *  windows of a file put back are left out (wvSavedPutBack), and each window is asked once (wvSavedToAsk). What is not
 *  told apart: a file copied by hand into the folder, or put back by 1.4.0-beta.3 or older, from a computer with the same
 *  account (accepted, 2026-12-27). The caller also checks that the document was changed here since `at`, when the window was
 *  saved, and its number not given again (modules/saved-look.ts). */
export function wvSavedRest(all: readonly WvSavedEntry[], look: WvSavedLook): Array<{ tab: WvSavedDocTab; itemID: number; at: number }> {
    const idOf = (t: WvSavedDocTab): number | null => look.idOf(String(t.lib || ""), String(t.key));
    if (all.some((e) => (e.tabs || []).some((t) => { const id = wvSavedIsDoc(t) && t.key ? idOf(t) : null; return !!id && id !== wvSavedNumber(t); }))) return [];
    return all.filter((e) => wvSavedToAsk(e, look)).flatMap((e) => {
        const at = Number(e.savedAt) || 0, agree = new Set<number>(), not = new Set<number>(), out: Array<{ tab: WvSavedDocTab; itemID: number; at: number }> = [];
        for (const tab of e.tabs || []) {
            const itemID = wvSavedIsDoc(tab) ? wvSavedNumber(tab) : null, want = plain(tab.title);
            if (itemID == null || !want) continue;
            const titles = look.titles(itemID), here = Array.isArray(titles) ? titles : null;
            if (tab.key && !idOf(tab)) not.add(itemID);
            else if (here && here.includes(want)) { if (want !== plain(look.vague(itemID))) agree.add(itemID); }
            // Its key and its number are one document's here: renamed since, neither for nor against.
            else if (!tab.key) { not.add(itemID); if (here) out.push({ tab, itemID, at }); }
        }
        return at > 0 && agree.size > not.size ? out : [];
    });
}

/** A saved window as it opens here: `open`, a copy with this computer's numbers and without what is not found,
 *  null when no document of it is; `left`, what stays saved after that, null when all of it opens. */
export function wvSavedResolve<T extends WvSavedEntry>(e: T, look: WvSavedLook): { open: T | null; left: WvSavedDocTab[] | null } {
    const tabs = e.tabs || [], docs = wvSavedDocs(tabs, look), here: WvSavedDocTab[] = [], left: WvSavedDocTab[] = [];
    let found = 0;
    tabs.forEach((t, i) => {
        const d = docs[i];
        if (!wvSavedIsDoc(t)) { if (t) here.push(t); }   // a library tab, or one with no document (Researchers)
        else if (!d) left.push(t);
        else {
            found++;
            const { lib: _lib, key: _key, ...rest } = t;
            here.push(t.itemID != null ? { ...rest, itemID: d.itemID } : { ...rest, data: { ...t.data, itemID: d.itemID } });
        }
    });
    return { open: found || !left.length ? { ...e, tabs: here } : null, left: left.length ? left : null };
}

/** `tabs` in the order of the documents `ids`, a document in twice having its two tabs; the others after. */
export function wvSavedOrder<T extends { itemID?: unknown }>(tabs: T[], ids: number[]): T[] {
    const left = tabs.slice(), out: T[] = [];
    for (const id of ids) {
        const i = left.findIndex((t) => t.itemID === id);
        if (i >= 0) out.push(...left.splice(i, 1));
    }
    return out.concat(left);
}
