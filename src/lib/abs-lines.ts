// The lines an abstract takes, and what its section in the item pane shows of them (modules/abstract-lines.ts). Pure.

/** "": Zotero's own, nothing of ours. "cut": the first lines, then More. "whole": all of it, then Less. */
export type WvAbsFold = "" | "cut" | "whole";

/** The lines in a text `textPx` high whose lines are `linePx` high; 0 when it is not laid out. Rounded: a box on whole
 *  pixels is up to one pixel off its lines' sum. */
export function wvAbsLines(textPx: number, linePx: number): number {
    return textPx > 0 && linePx > 0 ? Math.round(textPx / linePx) : 0;
}

export function wvAbsFold(lines: number, open: boolean, max: number): WvAbsFold {
    if (lines <= max) return "";
    return open ? "whole" : "cut";
}

/** A line of the widest item pane there is holds fewer letters than this. */
const LINE_LETTERS = 200;
/** Does `text` surely take more than `max` lines, whatever the pane's width? By its length and its own line breaks, nothing measured. */
export function wvAbsSurelyOver(text: string, max: number): boolean {
    return text.length > max * LINE_LETTERS || text.split("\n", max + 1).length > max;
}
