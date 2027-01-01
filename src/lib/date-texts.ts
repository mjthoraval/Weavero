// The two texts of a date on an annotation's card (reader-panels.ts _wvAnnDateMap): made once for each date. The sidebar is gone over at every
// change in it, some eight times while a PDF opens, and each time the four texts of every annotation were written anew: 203 ms before the first
// page with 40 of them (2026-12-31, a slow server).

export interface WvDateText {
    /** Short: the time alone on the day itself. */
    s: string;
    /** Whole, as Zotero's own card writes it. */
    f: string;
}

/** So many kept, then all anew: a library's worth of annotations, not every date ever seen. */
const MOST = 20000;
const kept: Map<string, WvDateText | null> = new Map();
let of = "";

/** Gives the texts of a date as the database writes it; null for none, or one that cannot be read. They are found by the date itself, so an
 *  annotation edited or synced has its new ones; all are made anew when the day changes (a short one is of today or not), the hour's offset, or
 *  `where`, the languages dates are written in. */
export function wvDateTexts(read: (sql: string) => Date | false, today: Date, where: string): (sql: string | null | undefined) => WvDateText | null {
    const day = (d: Date) => [d.getFullYear(), d.getMonth(), d.getDate()].join("-"), now = day(today), key = [now, today.getTimezoneOffset(), where].join("|");
    if (key !== of) { kept.clear(); of = key; }
    return (sql) => {
        if (!sql) return null;
        const had = kept.get(sql);
        if (had !== undefined) return had;
        const d = read(sql), time = d && d.toLocaleTimeString();
        const t = d && time ? { s: day(d) === now ? time : d.toLocaleString(), f: d.toLocaleDateString() + " " + time } : null;
        if (kept.size >= MOST) kept.clear();
        kept.set(sql, t);
        return t;
    };
}
