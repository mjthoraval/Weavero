// Timers on the plugin sandbox's global clock, for work that must outlive
// any one window.
//
// A `win.setTimeout` chain dies silently when `win` closes, and a lifecycle
// flag it was due to clear sticks forever (bg-restore teardown, 2026-09-01:
// every later window open got fought; src-ts.md "timer hosts"). Per-window
// UI work should still use that window's own timer so it dies with the
// window; these are for plugin-level state, watchdogs and holds.

/** `setTimeout` on the sandbox global (same shape, so a Promise resolver
 *  or any callback goes in unchanged). */
export function wvTimeout(fn: (...args: any[]) => void, ms: number): any {
    return setTimeout(fn, ms);
}

/** `clearTimeout` for a `wvTimeout` handle; a null handle is a no-op. */
export function wvClearTimeout(t: any): void {
    try { if (t != null) clearTimeout(t); } catch (e) {}
}

/** Resolve after `ms` on the sandbox global clock. */
export function wvSleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Resolve in the main thread's next task: input and a paint that are due go first, and no timer is waited for.
 *  For work in slices: with wvSleep(0) each pause cost 4 ms or more, a list of 1,313 references 372 to 467 ms
 *  instead of 284 to 351 (medians, two computers, Zotero 10 and 11, 2026-12-27). */
export function wvNextTask(): Promise<void> {
    return new Promise((resolve) => {
        try { Services.tm.dispatchToMainThread(() => resolve()); } catch (e) { setTimeout(resolve, 0); }
    });
}

/** nsIRunnablePriority.PRIORITY_MEDIUMHIGH (Firefox 140, xpcom/threads/nsIRunnable.idl): over the ordinary tasks (4), under input (6) and a paint (7). */
const SOON = 5;

/** wvNextTask before the ordinary tasks that wait: input and a paint that are due still go first. For short work in slices that something shown
 *  waits for: behind a tab switch's other work, 81 ms of it took 352 ms (one computer, Zotero 11, 2026-12-30). */
export function wvNextTaskSoon(): Promise<void> {
    return new Promise((resolve) => {
        try { Services.tm.dispatchToMainThread(() => resolve(), SOON); } catch (e) { setTimeout(resolve, 0); }
    });
}
