// Module: the names written on the round map (connections-round.ts) as places of their own: a paper's name answers the pointer and a click as its
// dot does. The dots go before them: a name is asked for where there is no dot.

import { wvSvgEl } from "../lib/svg";
import type { WvCvBox } from "../lib/conn-view";

const n1 = (n: number): string => String(Math.round(n * 10) / 10);

export interface WvConnNameAt { key: string; b: WvCvBox }

export class WvConnNamed {
    /** Every name written, with its place. */
    all: WvConnNameAt[] = [];
    /** That of the paper pointed at: its box says it, and takes it away from beside the dot. */
    private mine: WvConnNameAt | null = null;
    /** The one the pointer is on; null: on none, or on a dot. */
    private on: WvConnNameAt | null = null;

    /** The map is drawn anew: they are written again. */
    clear(): void { this.all = []; }
    /** The pointer is on a dot, or on nothing. */
    off(): void { this.on = null; }
    /** `key` is pointed at from now on. */
    point(key: string): void { this.mine = this.all.find((n) => n.key === key) || null; }

    /** Whose name is at a point, "" for none. `now`: the paper pointed at; `inside`: the papers that answer, null: all. */
    at(x: number, y: number, now: string, inside: Set<string> | null): string {
        const hit = ({ b }: WvConnNameAt): boolean => x >= b.x - 2 && x <= b.x + b.w + 2 && y >= b.y && y <= b.y + b.h;
        // The place of the name that went is its own still, or box and name would take turns under a pointer at rest.
        this.on = (this.mine && this.mine.key === now && hit(this.mine) ? this.mine : this.all.find((n) => hit(n) && (!inside || n.key === "hub" || inside.has(n.key)))) || null;
        return this.on ? this.on.key : "";
    }
    /** Would a box there lie over the name of `key` that the pointer is on? */
    under(key: string, x: number, y: number, w: number, h: number): boolean {
        const b = this.on && this.on.key === key ? this.on.b : null;
        return !!b && b.x < x + w && b.x + b.w > x && b.y < y + h && b.y + b.h > y;
    }
}

/** A name that had to go farther off than `most` from its dot: a line from the dot, `from` off its middle, says whose it is. */
export function wvConnLead(b: WvCvBox, dot: { x: number; y: number }, from: number, most: number, into: Element): void {
    const x = Math.max(b.x, Math.min(b.x + b.w, dot.x)), y = Math.max(b.y, Math.min(b.y + b.h, dot.y)), off = Math.hypot(x - dot.x, y - dot.y);
    if (off > most) wvSvgEl(into.ownerDocument, "path", { class: "wv-conn-lead", d: `M${n1(dot.x + (x - dot.x) * from / off)},${n1(dot.y + (y - dot.y) * from / off)}L${n1(x)},${n1(y)}` }, into);
}
