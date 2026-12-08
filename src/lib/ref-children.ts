// The reference menu's rows of the cited item's own attachments (refs.ts
// _wvRefsMenu, _wvRefsChildren): their order and how many show before a
// "Show N More" entry. Pure, so the Node tier tests it (test/unit/ref-children.unit.ts).

/** What the order reads of one attachment: its id, whether it is a linked URL
 *  (never Zotero's best), where Zotero's SQL puts its content type against
 *  `application/pdf` and its URL against the item's (wvRefSqlEqRank), when it
 *  was added. */
export interface WvRefAttKey {
    id: number;
    linkedUrl: boolean;
    pdfRank: number;
    urlRank: number;
    dateAdded: string;
}

/** Where SQLite's `ORDER BY value=? DESC` puts `value` against `wanted`: 0 equal,
 *  1 another value, 2 none -- the comparison with NULL is NULL, and SQLite sorts
 *  NULL last in DESC. Zotero stores no empty value: an empty field has no
 *  itemData row, an empty content type is written NULL (item.js _saveData), so
 *  an empty `value` here is that NULL. Read live 2026-12-02: `ORDER BY v=? DESC`
 *  over (NULL, 'https://b', 'https://a') with ? = 'https://a' gives [a, b, NULL]:
 *  an attachment with another URL ranks ABOVE one with none. */
export function wvRefSqlEqRank(value: string | null | undefined, wanted: string | null | undefined): number {
    const v = value == null ? "" : String(value);
    if (!v) return 2;
    return v === String(wanted == null ? "" : wanted) ? 0 : 1;
}

/** Zotero's best attachment among `atts`, synchronously: item.js
 *  getBestAttachments' order -- not a linked URL, then its SQL's `ORDER BY
 *  contentType='application/pdf' DESC, value=? DESC, dateAdded ASC` (each
 *  equality three ways, wvRefSqlEqRank: a PDF, another type, none; the item's
 *  URL, another URL, none), then the oldest; the id settles a tie the SQL
 *  leaves open. Null when every attachment is a linked URL. */
export function wvRefBestAttachment(atts: WvRefAttKey[]): number | null {
    let best: WvRefAttKey | null = null;
    const key = (a: WvRefAttKey): Array<number | string> => [a.pdfRank, a.urlRank, String(a.dateAdded || ""), a.id];
    for (const a of atts) {
        if (a.linkedUrl) continue;
        if (!best) { best = a; continue; }
        const x = key(a), y = key(best);
        for (let i = 0; i < x.length; i++) {
            if (x[i] < y[i]) { best = a; break; }
            if (x[i] > y[i]) break;
        }
    }
    return best ? best.id : null;
}

/** The rows' order, as Zotero's Attachments section lists them
 *  (attachmentsBox.js _updateAttachmentIDs: getBestAttachment() first, then the
 *  others in `atts`' own order, getAttachments'). `first`: the best when it is
 *  not Zotero's heuristic one (Weavero's getBestAttachment returns the user's
 *  default FILE, attachments.ts). `hoist`: then moved to the front, after that
 *  order -- the section's layer for a default of any kind while "default first"
 *  is on (attachments.ts _wvDefPaneHoist), so the best stays right behind it.
 *  An id that is not among them changes nothing. */
export function wvRefAttachmentOrder(atts: WvRefAttKey[], first?: number | null, hoist?: number | null): number[] {
    const ids = atts.map((a) => a.id);
    const lead = first != null && ids.indexOf(first) >= 0 ? first : wvRefBestAttachment(atts);
    const order = lead == null ? ids : [lead].concat(ids.filter((id) => id !== lead));
    if (hoist == null || order.indexOf(hoist) <= 0) return order;
    return [hoist].concat(order.filter((id) => id !== hoist));
}

/** Rows a section of the menu shows before "Show N More": all of them up to
 *  WV_REF_ROWS_CAP; past it, one fewer than the cap and the entry for the rest,
 *  so the entry always stands for at least two rows (one hidden row would take
 *  the room of its own entry). */
export const WV_REF_ROWS_CAP = 8;
export function wvRefRowsCap(n: number, cap: number = WV_REF_ROWS_CAP): { shown: number; more: number } {
    const c = Math.max(2, Math.floor(cap));
    if (!(n > c)) return { shown: Math.max(0, Math.floor(n) || 0), more: 0 };
    return { shown: c - 1, more: n - (c - 1) };
}
