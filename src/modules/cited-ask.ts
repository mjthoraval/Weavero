// One paper of a list asked of OpenAlex, for whoever goes through many (set-lists.ts, suggested-view.ts), on Citing Papers' own path
// (cited-by.ts _wvCbOnlineLoad). That path refuses at once a paper already being asked for elsewhere (its own section, in view):
// its answer is then waited for, where the paper used to be counted done and passed over without a word (online357, 2026-12-27).
import { wvSleep } from "../lib/timers";

interface Asker { _wvDestroyed?: boolean; _wvCbOnlineLoad(item: Zotero.Item): Promise<boolean>; _wvCbOnlineState(id: number): object | undefined }

/** Resolves once no request for `item` is under way, or `stopped`. */
export async function wvCbAskOne(P: Asker, item: Zotero.Item, stopped: () => boolean): Promise<void> {
    const busy = (): boolean => { const st = P._wvCbOnlineState(item.id) as { state?: string } | undefined; return !!st && st.state === "busy"; };
    if (!busy()) await P._wvCbOnlineLoad(item);
    // Each of its requests has its own time limit.
    while (busy() && !stopped() && !P._wvDestroyed) await wvSleep(200);
}
