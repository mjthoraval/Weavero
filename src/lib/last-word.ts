// Which of two gestures on the same thing came last.
//
// A gesture that takes effect at once and one that must first wait for a save can end in the
// other order than they were made. Each takes a number when it is MADE (`say`), and the one
// that had to wait asks, before it takes effect, whether something newer was said (`after`).
// Nothing waits for anything. First use: the Collections and Libraries Manager, where a
// collection dropped on a row and hidden before Zotero had saved the move came back.

/** One gesture: its number, and what each of its keys had before it. */
export interface WvSaid { n: number; was: Map<string, number> }

export class WvLastWord {
    private n = 0;
    private by = new Map<string, number>();

    /** A gesture on `keys`, made now. */
    say(keys: Iterable<string>): WvSaid {
        const n = ++this.n, was = new Map<string, number>();
        for (const k of keys) {
            if (was.has(k)) continue;
            was.set(k, this.by.get(k) || 0);
            this.by.set(k, n);
        }
        return { n, was };
    }

    /** The gesture came to nothing (a refused drop): what was said before it counts again,
     *  except where something newer was said since. */
    takeBack(said: WvSaid): void {
        for (const [k, before] of said.was) {
            if (this.by.get(k) !== said.n) continue;
            if (before) this.by.set(k, before); else this.by.delete(k);
        }
    }

    /** Whether anything newer than `said` was said on one of `keys`. */
    after(said: WvSaid, keys: Iterable<string>): boolean {
        for (const k of keys) if ((this.by.get(k) || 0) > said.n) return true;
        return false;
    }
}
