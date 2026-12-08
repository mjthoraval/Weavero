/**
 * Section timers inside init's phases (part D of the reload work, MJT 2026-12-07, "Pins with
 * bars, then shorten"): what runs between the new instance's start and the build of its chrome.
 * Each entry lands in the instance's `_wvInitTimes` beside the phases (index.ts init), read
 * by test/zz-reload-staging-probe.spec.js and logged under the hidden `weavero.debug` pref.
 */

/** Records `label` with the time since `s` (a Date.now()) in `host._wvInitTimes`, when init keeps one. */
export function wvInitMark(host: unknown, label: string, s: number): void {
    try {
        const times = (host as { _wvInitTimes?: Array<[string, number]> })._wvInitTimes;
        if (times) times.push([label, Date.now() - s]);
    }
    catch (e) {}
}

/**
 * Logs init's times, the slowest first, under the hidden `weavero.debug` pref. Out of init itself, which only
 * calls its phases (test/init-phases.spec.js: no `try` in init; the log's own try had made it red since 3f0c837f).
 */
export function wvInitLogTimes(host: unknown, times: Array<[string, number]>): void {
    try {
        const h = host as { _getDebug?: () => boolean };
        if (!h._getDebug || !h._getDebug()) return;
        const top = times.slice().sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => k + " " + v);
        Zotero.debug("[Weavero] init timing (ms, slowest first): " + top.join("; "));
    }
    catch (e) {}
}
