// schema-ready.ts -- Zotero's start-up update waited for, but not for ever.
//
// `Zotero.Schema.schemaUpdatePromise` ends when Zotero has put its bundled translators and styles in and asked its
// server for newer ones (xpcom/schema.js, after `updateSchema`): long after the database can be read. When that
// fails it is refused, and only once the error window is closed; with a server that does not answer it comes late.
// The indexes of references and of backlinks waited for it alone: no mark, no card and no list until the next start
// (seen 2026-12-26, a new profile whose styles could not be put in; G42).
// Guards: test/unit/schema-ready.unit.ts, test/schema-never-ready.spec.js.
import { wvTimeout, wvClearTimeout } from "./timers";

/** How long the indexes wait for it: it orders the work of a start, nothing they read depends on it. */
export const WV_SCHEMA_WAIT_MS = 20000;

/** Resolves when `update` has ended, well or not, or after `limit` ms. True: it ended well. Never refused. */
export function wvSchemaReady(update: PromiseLike<unknown> | null | undefined, limit = WV_SCHEMA_WAIT_MS): Promise<boolean> {
    return new Promise((resolve) => {
        const t = wvTimeout(() => resolve(false), limit);
        const end = (ok: boolean) => { wvClearTimeout(t); resolve(ok); };
        Promise.resolve(update).then(() => end(true), () => end(false));
    });
}
