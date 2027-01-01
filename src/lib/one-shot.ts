// What a one-shot mode that waits for a gesture in the document ("Select Text", "Pin a Spot": reader-panels.ts _wvArmBegin) holds of each
// half of a split: its listeners there, its marker. The mode waits in both halves. A half closed meanwhile is let go of, else its whole
// page stayed in memory until the next such command (2026-12-31); the mode goes on in the half that is left, and ends when it waited in
// the closed one only.

export class WvWaiting {
    private everywhere: Array<() => void> = [];
    private halves = new Map<unknown, Array<() => void>>();

    /** `undo` takes away what the mode has put in the half shown by `view`; without one, what belongs to no half. */
    add(undo: () => void, view?: unknown): void {
        if (view === undefined) { this.everywhere.push(undo); return; }
        const own = this.halves.get(view);
        if (own) own.push(undo); else this.halves.set(view, [undo]);
    }

    /** Hears `type` on `target` before the page does, until it is taken away. */
    on(target: EventTarget, type: string, fn: EventListener, view?: unknown): void {
        target.addEventListener(type, fn, true);
        this.add(() => target.removeEventListener(type, fn, true), view);
    }

    /** All of it taken away. */
    end(): void {
        for (const own of [...this.halves.values(), this.everywhere]) run(own);
        this.halves.clear();
    }

    /** The halves shown now are `views`: what is held of any other is let go of. False when none is left to wait in. */
    keep(views: unknown[]): boolean {
        for (const [view, own] of this.halves) {   // one taken out on the way is no matter to a Map
            if (views.includes(view)) continue;
            this.halves.delete(view);
            run(own);
        }
        return this.halves.size > 0;
    }
}

function run(undos: Array<() => void>): void {
    for (const undo of undos.splice(0)) try { undo(); } catch (_) {}   // ignored: its page is gone, and what was in it
}
