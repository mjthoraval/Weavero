// One large structure in memory at a time (the Cited by pass, src/modules/cited-by.ts, and the
// reader's and the item pane's lists, src/modules/refs.ts).
//
// The blocks of a structure cache of 2 MB take some 145 MB while its list is read. The pass reads one
// paper at a time; the reader and the pane read the paper the user opens, of any size, and never wait
// for the pass. So the pass gives way: it starts no large paper while another structure is held, and
// lets go of the one it reads as soon as another is asked for, to read it again afterwards.

/** The structures held outside the pass: each one's own word on whether it still is. */
const holds = new Set<() => boolean>();
/** Wakes the pass's large reading from its pause, while there is one. */
let awake: (() => void) | null = null;

/** How often the pass looks again, and for how long at most: a hold that never ended must not stop
 *  Cited by for good (a list is read and its places found in seconds). */
const LOOK_MS = 250;
const LOOKS_MOST = 1200;

/** A structure is held as long as `still` answers true. Those that are over go first: only a large paper of the pass asks. */
export function wvSdtHold(still: () => boolean): void {
    wvSdtHeld();
    holds.add(still);
    if (awake) awake();
}

/** ... as long as `p` is under way. */
export async function wvSdtWhile<T>(p: Promise<T>): Promise<T> {
    let on = true;
    wvSdtHold(() => on);
    try { return await p; }
    finally { on = false; }
}

/** Is a structure held outside the pass now? */
export function wvSdtHeld(): boolean {
    for (const still of holds) {
        let is = false;
        try { is = still(); } catch (e) {} // ignored: a hold that cannot answer is over
        if (!is) holds.delete(still);
    }
    return holds.size > 0;
}

export interface WvSdtAloneHost {
    /** The pass's own pause between two steps. */
    pace: () => Promise<void>;
    /** Ends that pause now. */
    wake: () => void;
    /** Is the pass to stop? */
    halt: () => boolean;
    sleep: (ms: number) => Promise<unknown>;
}

/** What `read` gives, read with no other structure held: it is handed the pause to await between its
 *  steps, which throws when another structure is asked for -- what it had read goes, and it starts
 *  again once that one is let go. Null when the pass is to stop meanwhile. A structure that is not
 *  `large` is read at once, whoever else reads. */
export async function wvSdtAlone<T>(large: boolean, host: WvSdtAloneHost, read: (pace: () => Promise<void>) => Promise<T>): Promise<T | null> {
    if (!large) return read(host.pace);
    const giveWay = new Error("another structure is asked for");
    for (;;) {
        for (let i = 0; i < LOOKS_MOST && wvSdtHeld(); i++) {
            if (host.halt()) return null;
            await host.sleep(LOOK_MS);
        }
        if (host.halt()) return null;
        // One that never ended: read all the same, and to its end.
        const stuck = wvSdtHeld();
        const pace = async () => {
            await host.pace();
            // Caught just below: never an error to anyone.
            if (!stuck && wvSdtHeld()) throw giveWay;
        };
        awake = host.wake;
        try { return await read(pace); }
        catch (e) { if (e !== giveWay) throw e; }
        finally { awake = null; }
    }
}
