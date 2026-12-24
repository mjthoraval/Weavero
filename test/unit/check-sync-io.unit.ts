// Node-tier tests for the sync main-thread I/O ratchet's patterns (scripts/check-sync-io-lib.mjs,
// `npm run check:sync-io`; no Zotero): which calls count, and that their async twins, comments and
// strings do not.
import { expect } from "chai";
import { countSyncIO } from "../../scripts/check-sync-io-lib.mjs";

describe("check:sync-io patterns", () => {
    const cases: Array<[string, Record<string, number>]> = [
        ["Zotero.File.getContents(f)", { "File.getContents": 1 }],
        ["await Zotero.File.getContentsAsync(f)", {}],
        ["Zotero.File.getContentsFromURL(u)", { "getContentsFromURL": 1 }],
        ["await Zotero.File.getContentsFromURLAsync(u)", {}],
        ["Zotero.File.getResource(u); await Zotero.File.getResourceAsync(u)", { "File.getResource": 1 }],
        ["xhr.open(\"GET\", url, false)", { "sync XHR": 1 }],
        ["xhr.open(\"GET\", url, true); xhr.open(\"GET\", url)", {}],
        ["ring.open(); s.open()", {}],
        ["Services.scriptloader.loadSubScript(u, w); Services.scriptloader.loadSubScriptWithOptions(u, {})", { "loadSubScript": 2 }],
        ["// Zotero.File.getContents(f)\n/* getContentsFromURL(u) */", {}],
        ["const s = \"Zotero.File.getContents(f)\";", {}],
    ];
    for (const [src, want] of cases) {
        it(JSON.stringify(src) + " -> " + JSON.stringify(want), () => {
            expect(countSyncIO(src)).to.deep.equal(want);
        });
    }
});
