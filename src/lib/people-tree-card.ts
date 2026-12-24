// What a card of the family tree says on which line, and how high that makes it (modules/people-lineage.ts: the tree on
// screen, its window, its exported picture, the Suggested links pictures). Pure: the caller measures the text.
//
// Every card was 96 px high, whatever it held; one with a name alone was more than half empty (treecard140; MJT
// 2026-12-22 18:35: "The cards could probably be made more compact"). Now: the name on one line or two, the institution
// and the PhD year on one line when both fit, else one each; the actions at the end of the name's first line, on no line
// of their own. A row of the tree is as high as its fullest card (lib/people-tree.ts).

/** The card's inside, px: from its edge to the text at each side (border and padding), above and below; the initials
 *  and the gap after them. */
export const WV_LT_CARD_X = 9, WV_LT_CARD_Y = 8, WV_LT_AV = 28, WV_LT_AV_GAP = 8;
/** A line of the name, of the rest; the space between the two. */
export const WV_LT_NAME_LINE = 15, WV_LT_META_LINE = 14, WV_LT_META_GAP = 1;
/** Between the institution and the PhD year on one line. */
export const WV_LT_META_SEP = " · ";
/** A text this close to the room's end counts as too long: the measure and the drawn text can differ by a fraction. */
const SLACK = 2;

export type WvLtTextKind = "name" | "meta" | "italic";
export type WvLtMeasure = (text: string, kind: WvLtTextKind) => number;

export interface WvLtCardIn {
    name: string;
    inst: string;
    /** The institution is drawn in italics (the Academic Family Tree's). */
    instTree?: boolean;
    /** The PhD year as the card words it ("PhD 1995"), "" for none. */
    year: string;
    /** The card's width. */
    w: number;
    /** Kept free at the end of the name's first line for the card's action, 0 for none. */
    act: number;
    /** Added under the text (the Suggested links' sources and buttons), 0 for none. */
    foot: number;
}

export interface WvLtCardPlan {
    /** The name's lines, one or two; joined, the name. */
    name: string[];
    /** The name is longer than its lines: the end is cut on screen. */
    cut: boolean;
    /** The institution and the year share one line. */
    one: boolean;
    /** The year as given: "" when the card has none to say. */
    year: string;
    /** Lines under the name: 0, 1 or 2. */
    meta: number;
    /** The height of its lines, the foot counted. */
    text: number;
    h: number;
    /** The name's first line keeps this free at its end (WvLtCardIn.act). */
    act: number;
}

/** The room for text on a card `w` wide. */
export const wvLtCardRoom = (w: number): number => w - 2 * WV_LT_CARD_X - WV_LT_AV - WV_LT_AV_GAP;

/** Where a name may go on to the next line: after a space; inside a first word longer than the line, after a hyphen. */
const pieces = (s: string, hyphen: boolean): string[] => (s.match(hyphen ? /[^\s‐–-]*(?:[‐–-]+|\s+|$)/g : /\S*(?:\s+|$)/g) || []).filter(Boolean);

/** The text cut to `room` with an ellipsis (a picture has no ellipsis of its own). */
export function wvLtCutTo(text: string, room: number, kind: WvLtTextKind, measure: WvLtMeasure): string {
    const s = text.trim();
    if (measure(s, kind) <= room) return s;
    const ch = Array.from(s);
    let lo = 0, hi = ch.length;
    while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (measure(ch.slice(0, mid).join("").trimEnd() + "…", kind) <= room) lo = mid; else hi = mid - 1;
    }
    return ch.slice(0, lo).join("").trimEnd() + "…";
}

export function wvLtCardPlan(c: WvLtCardIn, measure: WvLtMeasure): WvLtCardPlan {
    const room = wvLtCardRoom(c.w) - SLACK, first = room - c.act;
    const name = [c.name];
    let cut = false;
    if (measure(c.name.trim(), "name") > first) {
        let ps: string[] = [], n = 0;
        for (const hyphen of [false, true]) {
            ps = pieces(c.name, hyphen);
            while (n < ps.length && measure(ps.slice(0, n + 1).join("").trimEnd(), "name") <= first) n++;
            if (n) break;
        }
        // A first word longer than the line stands on it alone, cut.
        const at = Math.max(1, n), rest = ps.slice(at).join("");
        name[0] = ps.slice(0, at).join("");
        if (rest) name.push(rest);
        cut = !n || measure(rest.trim(), "name") > room;
    }
    const kind = c.instTree ? "italic" : "meta";
    const one = !!c.inst && !!c.year && measure(c.inst, kind) + measure(WV_LT_META_SEP + c.year, "meta") <= room;
    const meta = one ? 1 : (c.inst ? 1 : 0) + (c.year ? 1 : 0);
    const text = name.length * WV_LT_NAME_LINE + (meta ? WV_LT_META_GAP + meta * WV_LT_META_LINE : 0) + c.foot;
    return { name, cut, one, year: c.year, meta, text, h: 2 * WV_LT_CARD_Y + Math.max(WV_LT_AV, text), act: c.act };
}

/** How far under the initials' top the text starts in each row: one line for the first text of a whole row (the master
 *  2026-12-22 19:24). A row of names alone has them centred on the initials. */
export function wvLtRowStarts(cards: Iterable<{ row: number; plan: WvLtCardPlan }>): Map<number, number> {
    const most = new Map<number, number>();
    for (const c of cards) most.set(c.row, Math.max(most.get(c.row) || 0, c.plan.text));
    return new Map(Array.from(most, ([row, text]) => [row, Math.max(0, (WV_LT_AV - text) / 2)] as [number, number]));
}
