// The wait after the library's reference index could not be built (idxwait355, the Weavero master 2026-12-27): ONE for every
// part that asks for it. Each asked on its own, and Cited By's pass, which goes on while a change of the library is not taken,
// started a build every 2 s for as long as it failed. Pure: the time is given (modules/refs-index-wait.ts holds the one there is).

/** The wait after so many failures in a row, in ms: none after the first, a passing trouble; then longer after each. The second as
 *  long as the library's pane waits by itself (refs-reading.ts LIBRARY_RETRY_MS); never over a minute: the References section
 *  tells the user to select the paper again "in a minute". */
export const WV_INDEX_WAITS: readonly number[] = [0, 20000, 40000, 60000];

export class WvIndexWait {
    private fails = 0;
    private at = 0;
    private over = false;
    /** When the wait was last ended by something that can make the index work; 0: never. */
    ended = 0;

    /** Has it failed since it last worked? */
    get failing(): boolean { return this.fails > 0; }
    failed(now: number): void { this.fails++; this.at = now; this.over = false; }
    built(): void { this.fails = 0; }
    /** What can make it work again: the next one to ask builds. Failed again, the wait is longer still. */
    end(now: number): void { if (this.fails) { this.over = true; this.ended = now; } }
    /** What is left of the wait, in ms. A clock put back ends it. */
    left(now: number): number {
        const gone = now - this.at;
        return this.fails && !this.over && gone >= 0 ? Math.max(0, WV_INDEX_WAITS[Math.min(this.fails, WV_INDEX_WAITS.length) - 1] - gone) : 0;
    }
}
