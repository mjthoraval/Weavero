// What a paper of the Library Overview lacks: what the index did not find (WvLoIndex.flag), as far as an item of its type should have it. A paper
// complete for its kind lacks nothing: nobody asks a book for its DOI, or a talk for its PDF (MJT 2026-12-30, of the number beside Incomplete). Pure.

import { WV_LO_FLAG, WV_LO_TODO } from "./libover-types";
import type { WvLoIndex, WvLoTodo } from "./libover-types";

const FLAG: Record<WvLoTodo, number> = { pdf: WV_LO_FLAG.noPdf, doi: WV_LO_FLAG.noDoi, year: WV_LO_FLAG.noYear, author: WV_LO_FLAG.noAuthor, journal: WV_LO_FLAG.noJournal };
/** What is read as a PDF. */
const FILES: ReadonlySet<string> = new Set(["journalArticle", "conferencePaper", "preprint", "bookSection", "thesis", "report"]);
/** What often has neither a date nor a name. */
const BARE: ReadonlySet<string> = new Set(["webpage", "computerProgram"]);
/** The flags that count for an item type. A DOI and a journal are asked of journal articles alone: by the index itself (libover-index.ts). */
const asked = (type: string): number => FLAG.doi | FLAG.journal | (FILES.has(type) ? FLAG.pdf : 0) | (BARE.has(type) ? 0 : FLAG.year | FLAG.author);

const masks: WeakMap<WvLoIndex, Uint8Array> = new WeakMap();
/** The flags of `WvLoIndex.flag` that say what paper `p` lacks; 0: nothing. */
export function wvLoLacks(ix: WvLoIndex, p: number): number {
    let m = masks.get(ix);
    if (!m) masks.set(ix, m = Uint8Array.from(ix.types, asked));
    return ix.flag[p] & m[ix.type[p]];
}
/** ... each by its place in WV_LO_TODO. */
export const WV_LO_LACK_FLAGS: readonly number[] = WV_LO_TODO.map((k) => FLAG[k]);
/** ... by name, in that order. */
export const wvLoLackKeys = (ix: WvLoIndex, p: number): WvLoTodo[] => { const l = wvLoLacks(ix, p); return WV_LO_TODO.filter((k) => l & FLAG[k]); };
