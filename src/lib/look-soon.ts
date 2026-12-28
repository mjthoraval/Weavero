// One look, repeated for a while after something happened. Asked again meanwhile, the search that runs goes on for longer:
// there is never a second one. Thirty tabs restored at a start are thirty asks and one timer (2026-12-27).

/** The timer it uses: the plugin's own, or a test's. */
export interface WvLookClock { every(fn: () => void, ms: number): unknown; clear(timer: unknown): void }

const wvLookClock: WvLookClock = { every: (fn, ms) => setInterval(fn, ms), clear: (t) => clearInterval(t as number) };

export class WvLookSoon {
    private timer: unknown = null;
    private left = 0;
    private over = false;

    /** `look` is called every `step` ms, until `span` ms after the last ask. In turns, not by the clock, which can be set back;
     *  counted before the look, which can throw. */
    constructor(private look: () => void, private step: number, private span: number, private clock: WvLookClock = wvLookClock) {}

    get running(): boolean { return this.timer !== null; }

    /** Look at once, and again until `span` from now. */
    ask(): void {
        if (this.over) return;
        this.left = Math.ceil(this.span / this.step);
        if (this.timer === null) this.timer = this.clock.every(() => {
            if (--this.left <= 0) this.rest();
            this.look();
        }, this.step);
        this.look();
    }

    /** For good: no timer is left, and a later ask does nothing (Weavero turned off or reloaded). */
    stop(): void { this.over = true; this.rest(); }

    private rest(): void {
        if (this.timer !== null) this.clock.clear(this.timer);
        this.timer = null;
    }
}
