// What a double-click (or Enter) on a paper's row opens, and the words that say it: ONE rule for every list of papers
// Weavero draws (citehead140, 1.4.0) -- References, Citing Papers, the Publications table, Latest publications and the
// researcher's Citing Papers. A paper you have: its file, as Zotero's items list opens one (ZoteroPane.viewItems);
// a paper you lack: its web page. Moved from people-wtable.ts, where the Publications table alone used it.

import { wvStr } from "./l10n";

/** What the tooltip reads of an item and its attachments. */
interface OhItem {
    deleted?: boolean;
    dateAdded?: string;
    attachmentLinkMode?: number;
    isRegularItem(): boolean;
    isAttachment(): boolean;
    getField(f: string, unformatted?: boolean, includeBaseMapped?: boolean): string;
    getAttachments(includeTrashed?: boolean): number[];
    isPDFAttachment?(): boolean;
    isEPUBAttachment?(): boolean;
    isSnapshotAttachment?(): boolean;
    attachmentReaderType?: string;
}
declare const Zotero: {
    Items: { get(id: number): OhItem | false | null | undefined };
    Attachments: { LINK_MODE_LINKED_URL: number };
    Utilities: { cleanDOI(s: string): string | false | null };
};

/** What a double-click (or Enter) on a row opens, for its tooltip (weavero-people-wtable-open-tip's $how), the way
 *  people.ts _wvPeopleWorkOpen opens it: a work in your libraries through Zotero's ZoteroPane.viewItems, which opens
 *  the item's best attachment (Item.getBestAttachments, xpcom/data/item.js: not a linked URL, not in the trash, a PDF
 *  first, then the one whose URL is the item's, then the oldest) -- "pdf", "epub", "snapshot", "file" for another --,
 *  else its URL, else its DOI's page, else a linked URL's ("online"); a work you lack, its doi.org page ("doi") or its
 *  OpenAlex page ("openalex"). "" when a double-click opens nothing (no tooltip then). */
export function wvOpenHow(r: { ids: number[] | null; url: string; pdf?: boolean }): string {
    if (!r.ids || !r.ids.length) {
        if (!r.url) return "";
        return /^https?:\/\/(dx\.)?doi\.org\//i.test(r.url) ? "doi" : /^https?:\/\/openalex\.org\//i.test(r.url) ? "openalex" : "online";
    }
    try {
        const item = Zotero.Items.get(r.ids[0]);
        // A group's item not loaded yet: what the caller knows of it.
        if (!item) return typeof r.pdf === "boolean" ? (r.pdf ? "file" : "online") : "";
        // An HTML file added from the disk is no isSnapshotAttachment(), and the reader opens it as one (2026-12-28).
        const typeOf = (a: OhItem): string => a.attachmentReaderType || (a.isPDFAttachment && a.isPDFAttachment() ? "pdf"
            : a.isSnapshotAttachment && a.isSnapshotAttachment() ? "snapshot"
                : a.isEPUBAttachment && a.isEPUBAttachment() ? "epub" : "file");
        let linked = 3;
        try { if (typeof Zotero.Attachments.LINK_MODE_LINKED_URL === "number") linked = Zotero.Attachments.LINK_MODE_LINKED_URL; } catch (e) {}
        if (!item.isRegularItem()) return item.isAttachment() ? (item.attachmentLinkMode === linked ? "online" : typeOf(item)) : "";
        const atts: OhItem[] = [];
        const urlAtts: OhItem[] = [];
        for (const id of item.getAttachments(false) || []) {
            const a = Zotero.Items.get(id);
            if (!a || a.deleted) continue;
            (a.attachmentLinkMode === linked ? urlAtts : atts).push(a);
        }
        if (atts.length) {
            const url = String(item.getField("url") || "");
            const best = atts.slice().sort((a, b) => {
                const pa = typeOf(a) === "pdf" ? 0 : 1, pb = typeOf(b) === "pdf" ? 0 : 1;
                if (pa !== pb) return pa - pb;
                const ua = url && a.getField("url") === url ? 0 : 1, ub = url && b.getField("url") === url ? 0 : 1;
                if (ua !== ub) return ua - ub;
                return String(a.dateAdded || "").localeCompare(String(b.dateAdded || ""));
            })[0];
            return typeOf(best);
        }
        if (item.getField("url")) return "online";
        const doi = item.getField("DOI");
        if (doi && Zotero.Utilities.cleanDOI(doi)) return "online";
        if (urlAtts.length && urlAtts[0].getField("url")) return "online";
    }
    catch (e) {}
    return "";
}

/** The tooltip line of `how` (wvOpenHow's answer, or "lookup": a reference you lack that names no page of its own, which
 *  the double-click looks up, as its globe does); "" for none. */
export function wvOpenTip(how: string): string {
    return how ? wvStr("weavero-people-wtable-open-tip", { how }, null) : "";
}
