// What a document's own filter of the annotations pane is made of, for its record and for the default. A date's number, unit
// and bounds say nothing while no date mode is chosen: left by a cleared "Last 3 days", they made a document
// count as filtered for good, and it no longer followed the default (2026-12-27).

type Rec = Record<string, unknown>;
const DATES = ["dateAdded", "dateMod"], PARTS = ["N", "Unit", "From", "To", "Neg"];

/** `rec` without the parts of a date that no mode uses. */
export function wvWithoutIdleDates(rec: Rec): Rec {
    const out = { ...rec };
    for (const d of DATES) if (!out[d + "Mode"]) for (const p of [...PARTS, "Mode"]) delete out[d + p];
    return out;
}

/** A stored record as it is to be read: null when only such leftovers were in it. An empty one is a choice of its own ("show
 *  everything here"), and stays. */
export function wvPaneRecordRead(rec: Rec): Rec | null {
    const out = wvWithoutIdleDates(rec);
    return Object.keys(rec).length && !Object.keys(out).length ? null : out;
}
