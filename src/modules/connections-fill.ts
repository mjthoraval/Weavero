// The lists of the Connections section (connections.ts) while it is locked in the item pane (pane-lock.ts): they fill its height
// (MJT 2026-12-27 14:14, "Adjust so that it takes the full height when locked"), more rows of each under its usual ones, by the
// rows' own heights (lib/conn-fill.ts). In the task that drew them, or that heard of a new height, so none is seen to come.

import { wvConnFill } from "../lib/conn-fill";
import { WV_PL_LOCKED } from "./pane-lock";

/** The most rows a list is asked for: more than the highest pane holds. */
export const WV_CONN_FILL_MOST = 120;

/** A list drawn with its usual rows. */
export interface WvConnFillOf {
    kind: string;
    /** Its rows there now, the first `base` of them its usual ones; `total`: how many it can show. */
    list: HTMLElement; els: Element[]; base: number; total: number;
    /** Row `i`, drawn at the end of `list`. */
    draw: (i: number) => Element | null;
    /** Its "Show All"; `stays`: also with `n` rows shown. */
    all: HTMLElement | null; stays: (n: number) => boolean;
    /** `n` rows are shown now: what is said of them. */
    say?: (n: number) => void;
    /** The rows it is to take from now on; those there are the same. */
    take?: (rows: unknown[]) => void;
    /** There is room for more than its `total`: asked again and again, it draws the section anew once more are ready. */
    more?: () => void;
    /** Heights measured, while `list` was `wide`; `tail`: of `all`. */
    hs?: number[]; wide?: number; tail?: number;
}

/** The rows of a list whose words are read by pages (Suggested's) that a locked section may have room for: of two lines at least, by
 *  tens, so that they are read once for many steps of its divider. 0: not locked. */
export function wvConnFillWant(body: Element): number { return wvConnLocked(body) ? Math.ceil(body.clientHeight / 300) * 10 : 0; }

/** The section of `body` is locked in its pane: it scrolls by itself. */
export function wvConnLocked(body: Element): boolean { return !!body.closest("." + WV_PL_LOCKED); }

const top = (el: Element): number => el.getBoundingClientRect().top, bottom = (el: Element): number => el.getBoundingClientRect().bottom;
/** From the top of `el` to what comes after it in `list`. */
const tall = (list: Element, el: Element): number => { const next = el.nextElementSibling; return (next && next.getClientRects().length ? top(next) : bottom(list)) - top(el); };
/** The next row of the list, drawn at its end; false: there is none. */
const another = (l: WvConnFillOf): boolean => {
    const el = l.draw(l.els.length);
    if (!el) return false;
    if (l.all) l.list.insertBefore(el, l.all);
    l.els.push(el);
    return true;
};
const show = (l: WvConnFillOf, n: number): void => {
    for (const el of l.els.splice(n)) el.remove();
    if (l.all) l.all.hidden = !l.stays(n);
    if (l.say) l.say(n);
};

/** The `lists` of `body` show the rows its height has room for; not locked, their usual ones. `host`: what is in it. */
export function wvConnFillTo(body: HTMLElement, host: Element, lists: WvConnFillOf[]): void {
    const last = host.lastElementChild, win = body.ownerDocument.defaultView;
    if (!last || !win || !lists.length) return;
    const locked = wvConnLocked(body);
    // Not laid out (folded, a tab in the background): as it is, until it is.
    if (locked && !(body.clientHeight > 0 && last.getClientRects().length)) return;
    const ae = body.ownerDocument.activeElement, at = lists.find((l) => l.els.some((el, i) => i >= l.base && el.contains(ae)));
    let n = lists.map((l) => Math.min(l.base, l.els.length));
    if (locked) {
        let back = 0;
        for (const l of lists) {
            const wide = l.list.clientWidth, hs = l.hs && l.wide === wide ? l.hs : [];
            l.els.forEach((el, i) => { hs[i] = tall(l.list, el); });
            if (l.all && !l.all.hidden) l.tail = tall(l.list, l.all);
            l.hs = hs;
            l.wide = wide;
            for (let i = l.base; i < l.els.length; i++) back += hs[i];
            if (l.all && l.all.hidden && l.stays(l.base)) back -= l.tail || 0;
        }
        const end = parseFloat(win.getComputedStyle(body).paddingBottom) || 0, used = bottom(last) - top(body) - body.clientTop + body.scrollTop;
        // A px less: heights are fractions, the height of what scrolls a whole number.
        const room = body.clientHeight - end - used + back - 1, was = body.style.overflowY;
        // The row that is measured and does not fit brings no scrollbar, which would make all the others narrower.
        body.style.overflowY = "hidden";
        try {
            n = wvConnFill(room, lists.map((l) => ({
                base: l.base, total: Math.max(l.base, l.total), used: l.hs!.slice(0, l.base).reduce((a, b) => a + b, 0), tail: l.all && !l.stays(l.total) ? l.tail || 0 : 0,
                height: (i) => {
                    if (l.hs![i] === undefined) {
                        // Those before it that went, their heights known, come first: `els` holds the rows in their order, none left out.
                        while (l.els.length <= i && another(l));
                        const el = l.els[i];
                        l.hs![i] = el ? tall(l.list, el) : 0;
                    }
                    return l.hs![i];
                },
            })));
        }
        finally { body.style.overflowY = was; }
    }
    lists.forEach((l, i) => {
        // Those whose height was known and that are not there.
        while (l.els.length < n[i] && another(l));
        show(l, n[i]);
        if (locked && l.more && n[i] >= l.total && l.stays(n[i])) l.more();
    });
    // The keyboard was on a row that went.
    if (at && !at.list.contains(ae)) ((at.all && !at.all.hidden ? at.all : at.els.length ? at.els[at.els.length - 1].querySelector("[tabindex]") : null) as HTMLElement | null)?.focus({ preventScroll: true });
}

/** The same, once the section was found to show what it is to show: the rows still to come are those of `now`. */
export function wvConnFillAgain(body: HTMLElement, host: Element, lists: WvConnFillOf[], now: Array<{ kind: string; pool: unknown[] }>): void {
    for (const l of now) lists.find((x) => x.kind === l.kind)?.take?.(l.pool);
    wvConnFillTo(body, host, lists);
}
