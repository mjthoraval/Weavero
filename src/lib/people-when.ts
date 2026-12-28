// Whether a post on ORCID runs today (peoplefix357, the review of 2026-12-27, P8). ORCID lets its owner write an end still to come (a
// fixed term) and a start still to come (a post accepted): the day decides, not the presence of an end. Pure.

/** "now": it runs; "past": it is over; "ahead": it has not begun. */
export type WvPostState = "now" | "past" | "ahead";
interface OrcidDate { year?: { value?: unknown } | null; month?: { value?: unknown } | null; day?: { value?: unknown } | null }

/** The first (or the last) day an ORCID date can be, "YYYY-MM-DD": it often has the year alone. "" without a year. */
function dayOf(d: unknown, last: boolean): string {
    const at = (d || {}) as OrcidDate, part = (x: { value?: unknown } | null | undefined) => { const n = Number(x && x.value); return Number.isInteger(n) && n > 0 ? n : 0; };
    const y = part(at.year), m = part(at.month), two = (n: number) => String(n).padStart(2, "0");
    return y ? String(y).padStart(4, "0") + "-" + two(m || (last ? 12 : 1)) + "-" + two((m && part(at.day)) || (last ? 31 : 1)) : "";
}

/** `e`: an employment as ORCID writes it; `today`: "YYYY-MM-DD". An end without a year is an end all the same. */
export function wvPostState(e: { "start-date"?: unknown; "end-date"?: unknown }, today: string): WvPostState {
    if (e["end-date"] && dayOf(e["end-date"], true) < today) return "past";
    return dayOf(e["start-date"], false) > today ? "ahead" : "now";
}
