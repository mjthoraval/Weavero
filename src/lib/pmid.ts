// The PubMed number an item says: Zotero's own field, where its PubMed translator writes it, or a "PMID:" line of Extra, where it stood
// before Zotero had the field and where a type without it keeps it. Pure (test/unit/pmid.unit.ts).

const bare = (s: string): string => s.replace(/^0+(?=\d)/, "");

/** The PubMed numbers of an item, by its field PMID and its Extra; [] for none. */
export function wvPmidsOf(field: string | null | undefined, extra: string | null | undefined): string[] {
    const own = /^\s*(?:PMID:?\s*)?(\d{1,9})\s*$/i.exec(field || ""), out = own ? [bare(own[1])] : [];
    for (const l of (extra || "").split("\n")) { const m = /^\s*PMID:\s*(\d{1,9})\s*$/i.exec(l), n = m ? bare(m[1]) : ""; if (n && !out.includes(n)) out.push(n); }
    return out;
}
