// Module: what the facts of the Library Overview ask of the database beside the index (lib/libover-facts.ts): the pages of the PDFs, the annotations,
// the notes, the retracted papers. SELECT alone, one query each, and only once the page is there; the window is free between them.

import { wvLoFactIds, wvLoReadOf } from "../lib/libover-facts";
import type { WvLoRead } from "../lib/libover-facts";
import { wvLoFactSql } from "../lib/libover-rows";
import type { WvLoBase, WvLoIndex } from "../lib/libover-types";

type Row = { getResultByIndex(i: number): string | number | null };
/** Its rows as numbers, `n` columns. Of a collection the text is another each time: no statement of it is kept. */
async function numbers(sql: string, n: number): Promise<number[][]> {
    const out: number[][] = [];
    await Zotero.DB.queryAsync(sql, [], { noCache: true, onRow: (row: unknown) => { out.push(Array.from({ length: n }, (_, i) => Number((row as Row).getResultByIndex(i)) || 0)); } } as Parameters<typeof Zotero.DB.queryAsync>[2]);
    return out;
}

/** null: `me` was stopped. */
export async function wvLoReadFacts(ix: WvLoIndex, b: WvLoBase, me: { stop: boolean }, idle: () => Promise<void>): Promise<WvLoRead | null> {
    const sql = wvLoFactSql(ix.libs, wvLoFactIds(ix, b)), got: Record<"pdf" | "marks" | "notes" | "gone", number[][]> = { pdf: [], marks: [], notes: [], gone: [] };
    for (const k of ["pdf", "marks", "notes", "gone"] as const) {
        // Turned off in Zotero, nothing is retracted there.
        if (k === "gone" && !Zotero.Prefs.get("retractions.enabled")) continue;
        got[k] = await numbers(sql[k], k === "pdf" ? 3 : 2);
        if (me.stop) return null;
        await idle();
        if (me.stop) return null;
    }
    const pairs = (l: number[][]): Array<[number, number]> => l.map((r): [number, number] => [r[0], r[1]]), [files = 0, known = 0, pages = 0] = got.pdf[0] || [];
    return wvLoReadOf(ix, b, { pdf: [files, known, pages], marks: pairs(got.marks), notes: pairs(got.notes), gone: pairs(got.gone) });
}
