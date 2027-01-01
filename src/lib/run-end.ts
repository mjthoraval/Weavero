// The end of a count that runs in the background and is drawn when it is over (modules/connections-suggested.ts).

/** Waits for the run `r` of `o`, then gives its answer to `take`, which draws it. The run is over BEFORE that: who draws looks
 *  whether something moved while it was counted, and counts again only when none is under way. A newer run of `o` is left alone. */
export async function wvRunEnd<R extends { done: Promise<C | null> }, C>(o: { run: unknown }, r: R, take: (c: C) => Promise<void>): Promise<void> {
    try {
        const c = await r.done;
        if (o.run === r) o.run = null;
        if (c) await take(c);
    }
    finally { if (o.run === r) o.run = null; }
}
