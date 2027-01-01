// Add a paper that is in none of the user's libraries ("Add to My Library", brief addmiss140,
// MJT 2026-12-20 17:07 "Add it now for the beta", 17:10 the connector-like popup): the pure
// decisions, unit-tested in test/unit/add-target.unit.ts. The Zotero side is
// src/modules/add-missing.ts.
//
// Zotero first, read in the upstream mirrors 2026-12-20:
//  - the TARGET is the one Zotero's "Add Item by Identifier" and the connector take: the row
//    selected in the window's collections pane, else My Library when that row cannot take a new
//    item (xpcom/server/server_connector.js getSaveTarget: "If not editable, switch to My
//    Library"; lookup.js addItemsFromIdentifier reads ZoteroPane.getSelectedLibraryIDs /
//    getSelectedCollections);
//  - a target is spelled as Zotero's tree-view ids, "L<libraryID>" / "C<collectionID>"
//    (server_connector.js resolveTarget, saveSession.js recentSaveTargets);
//  - the identifier is handed to Zotero.Translate.Search as Zotero.Utilities.extractIdentifiers
//    spells it ({DOI}, {arXiv}, {ISBN}, {PMID}), DOI first;
//  - tags are typed comma-separated, trimmed, empty ones dropped (connector ProgressWindow.jsx
//    TagsInput.addTag without autocomplete; saveSession.js _updateItems trims and filters).

import { wvPwDoi } from "./people-works";

/** A string or a number as text; anything else "". */
function str(v: unknown): string {
    return typeof v === "string" ? v : typeof v === "number" ? String(v) : "";
}

/** One row of the collections pane, as much of it as the target decision reads. */
export interface WvAtRow {
    /** "library", "collection", or anything else Zotero shows there (feed, search, trash,
     *  unfiled, duplicates, publications, retracted, a group header...). */
    kind: string;
    libraryID: number;
    collectionID?: number | null;
    /** The row's library can take a new item (library.editable). */
    editable: boolean;
    /** The library is a feed (a feed's library is never a target). */
    isFeed?: boolean;
}

/** A save target: a library, and a collection in it or none. */
export interface WvAtTarget {
    libraryID: number;
    collectionID: number | null;
}

/** Zotero's tree-view id of a target: "C<id>" for a collection, else "L<id>". */
export function wvAtTargetId(t: WvAtTarget): string {
    return t.collectionID != null ? "C" + t.collectionID : "L" + t.libraryID;
}

/** The target a tree-view id names, or null for anything else. Only the spelling is checked:
 *  whether the library or collection still exists is the caller's question. */
export function wvAtParseTargetId(id: unknown): { kind: "L" | "C"; id: number } | null {
    if (typeof id !== "string") return null;
    const m = /^([LC])(\d+)$/.exec(id.trim());
    if (!m) return null;
    const n = parseInt(m[2], 10);
    return n > 0 ? { kind: m[1] as "L" | "C", id: n } : null;
}

/** The default target (brief rule 2): the selected library or collection when it can take the
 *  item, else My Library with no collection. Any other row (a saved search, the trash, a feed,
 *  Unfiled, My Publications...) falls back to My Library, as Zotero's connector does. */
export function wvAtDefaultTarget(row: WvAtRow | null | undefined, userLibraryID: number): WvAtTarget {
    const mine: WvAtTarget = { libraryID: userLibraryID, collectionID: null };
    if (!row || !row.editable || row.isFeed) return mine;
    if (row.kind === "library") return { libraryID: row.libraryID, collectionID: null };
    if (row.kind === "collection" && row.collectionID != null && row.collectionID > 0) {
        return { libraryID: row.libraryID, collectionID: row.collectionID };
    }
    return mine;
}

/** The identifiers of a reference or a paper, as found on it. */
export interface WvAtIds {
    doi?: string | null;
    arxiv?: string | null;
    isbn?: string | null;
    pmid?: string | null;
    /** A reference as the PDF prints it, for one that writes no identifier: Add first asks Crossref
     *  for its DOI (refmulti140 cut 4, MJT 2026-12-20 23:05 "Where is the button to add to my
     *  library?" -- an author-year list rarely prints a DOI, and such a reference had no Add). */
    ref?: string | null;
    /** The citing paper's own DOIs: never the DOI an Add finds for one of its references. */
    selfDois?: readonly string[] | null;
    /** The preprint `ref` cites is added itself, not its published version (modules/pubver.ts wvPvForAdd). */
    cited?: boolean;
}

/** Words of two letters or more in `s`. */
function wordCount(s: string): number {
    return (s.match(/\p{L}{2,}/gu) || []).length;
}

/** The reference text an Add looks up on Crossref (WvAtIds.ref): only for a reference without an
 *  identifier, and only text that can name a paper -- three words at least. "" otherwise. */
export function wvAtLookupText(ids: WvAtIds | null | undefined): string {
    return wvAtIdentifier(ids) ? "" : wvAtRefText(ids);
}

/** A reference's text, when it can name a paper: also looked up when its printed DOI gives nothing, and compared with what it gives. */
export function wvAtRefText(ids: WvAtIds | null | undefined): string {
    const t = str(ids && ids.ref).replace(/\s+/g, " ").trim();
    return wordCount(t) >= 3 ? t : "";
}

/** Whether a reference or paper gets an Add: it writes an identifier, or its text can be looked up
 *  (wvAtLookupText). */
export function wvAtAddable(ids: WvAtIds | null | undefined): boolean {
    return !!wvAtIdentifier(ids) || !!wvAtLookupText(ids);
}

/** What Zotero.Translate.Search's setIdentifier takes, plus the text that names it to the user. */
export interface WvAtIdentifier {
    /** "DOI" | "arXiv" | "ISBN" | "PMID": the key Zotero.Utilities.extractIdentifiers uses. */
    key: "DOI" | "arXiv" | "ISBN" | "PMID";
    value: string;
}

/** An arXiv id as Zotero's extractIdentifiers keeps it: the new form (2101.01234, a version
 *  dropped) or the old one (hep-th/9901001), any "arXiv:" or abs/pdf address taken off. */
export function wvAtArxiv(s: unknown): string {
    let v = str(s).trim();
    v = v.replace(/^(?:https?:\/\/)?(?:www\.)?arxiv\.org\/(?:abs|pdf)\//i, "").replace(/^arxiv:\s*/i, "").replace(/\.pdf$/i, "");
    let m = /^(\d{4}\.\d{4,5})(?:v\d+)?$/.exec(v);
    if (m) return m[1];
    m = /^([a-z-]+(?:\.[A-Z]{2})?\/\d{7})(?:v\d+)?$/i.exec(v);
    return m ? m[1] : "";
}

/** An ISBN-10 or ISBN-13 with its hyphens and spaces taken off, "" when it is none. The check
 *  digit is not verified: Zotero's lookup refuses a wrong one itself. */
export function wvAtIsbn(s: unknown): string {
    const v = str(s).replace(/^isbn[:\s]*/i, "").replace(/[\s-]/g, "").toUpperCase();
    return /^(?:\d{9}[\dX]|97[89]\d{10})$/.test(v) ? v : "";
}

/** A PubMed id: digits only, "" when it is none. */
export function wvAtPmid(s: unknown): string {
    const v = str(s).replace(/^pmid[:\s]*/i, "").trim();
    return /^\d{1,9}$/.test(v) ? v : "";
}

/** The identifier to look up (brief rule 1): the DOI first, then the arXiv id, the ISBN, the
 *  PubMed id. Null when the reference has none: its Add then looks its text up on Crossref first
 *  (wvAtLookupText; until cut 4, brief rule 4, it had no Add at all). */
export function wvAtIdentifier(ids: WvAtIds | null | undefined): WvAtIdentifier | null {
    if (!ids) return null;
    // A dot or comma after it is the sentence's: Zotero's lookup drops it (utilities.js cleanDOI), and so asked for another DOI than
    // Weavero awaited (add-crossref.ts) and looked for in the library. Guard: test/unit/add-target.unit.ts.
    const doi = wvPwDoi(String(ids.doi || "").trim().replace(/[.,]+$/, ""));
    if (doi) return { key: "DOI", value: doi };
    const ax = wvAtArxiv(ids.arxiv);
    if (ax) return { key: "arXiv", value: ax };
    const isbn = wvAtIsbn(ids.isbn);
    if (isbn) return { key: "ISBN", value: isbn };
    const pmid = wvAtPmid(ids.pmid);
    if (pmid) return { key: "PMID", value: pmid };
    return null;
}

/** The text of the Tags field as tags: split at commas, trimmed, empty ones and repeats
 *  (case-sensitive, as Zotero's tags) dropped, in the order typed. */
export function wvAtParseTags(text: unknown): string[] {
    const out: string[] = [];
    for (const raw of str(text).split(",")) {
        const t = raw.trim();
        if (t && !out.includes(t)) out.push(t);
    }
    return out;
}

/** A tag typed in the popup, on the item since: what the item had under that name before. */
export interface WvAtTyped { tag: string; was: "none" | "auto" | "manual" }

/** `current`, an item's tags, once `typed` is in the popup's Tags field: only what was typed or taken out there since the
 *  last time (`put`, what this gave then). A second Done with fewer tags takes the removed ones off again, as the
 *  connector (saveSession.js _updateItems) -- but those of the popup alone: a tag given to the item in the library
 *  meanwhile stays, one taken off there does not come back (safe140; until then every manual tag was replaced by the
 *  typed ones). An automatic tag typed becomes the user's, automatic again once taken out. */
export function wvAtTagEdit(current: ReadonlyArray<{ tag: string; type?: number }>, put: readonly WvAtTyped[], typed: readonly string[]): { tags: Array<{ tag: string; type?: number }>; put: WvAtTyped[] } {
    let tags = current.map((t) => (t.type ? { tag: t.tag, type: t.type } : { tag: t.tag }));
    for (const p of put) {
        if (typed.includes(p.tag) || p.was === "manual") continue;
        tags = p.was === "none" ? tags.filter((t) => t.tag !== p.tag) : tags.map((t) => (t.tag === p.tag ? { tag: t.tag, type: 1 } : t));
    }
    const now = put.filter((p) => typed.includes(p.tag));
    for (const tag of typed) {
        if (now.some((p) => p.tag === tag)) continue;
        const at = tags.findIndex((t) => t.tag === tag);
        now.push({ tag, was: at < 0 ? "none" : tags[at].type ? "auto" : "manual" });
        if (at < 0) tags.push({ tag }); else tags[at] = { tag };
    }
    return { tags, put: now };
}

/** The recent targets, most recent LAST (as Zotero's recentSaveTargets): `id` moved to the end,
 *  at most `max` kept, ids that are not targets dropped. */
export function wvAtRecents(list: unknown, id: string, max = 5): string[] {
    const prev = Array.isArray(list) ? list.filter((x) => typeof x === "string" && wvAtParseTargetId(x)) as string[] : [];
    const out = prev.filter((x) => x !== id);
    if (wvAtParseTargetId(id)) out.push(id);
    return out.slice(-Math.max(1, max));
}

/** A stored recents value (a JSON array in a pref) read back; [] for anything else. */
export function wvAtParseRecents(raw: unknown): string[] {
    if (typeof raw !== "string" || !raw) return [];
    try {
        const v = JSON.parse(raw);
        return Array.isArray(v) ? v.filter((x) => typeof x === "string" && wvAtParseTargetId(x)) : [];
    }
    catch (e) {
        return [];
    }
}
