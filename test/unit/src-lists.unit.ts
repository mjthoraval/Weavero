// Node-tier test of the source lists in zotero-plugin.config.ts (`wvSrcHash(...)`): a stored list, outline or match is made
// again when one of the files named there changes, so a module that decides what is stored and is not named leaves the old
// reading in place (lib/ref-late-numbers.ts, 2026-12-22 to 2026-12-26). Each list is compared with the imports themselves,
// the whole chain; a file left out on purpose is written below, with why.

import { expect } from "chai";
// @ts-ignore
import { existsSync, readFileSync } from "node:fs";
import { parseImports, resolveImport } from "../../scripts/pick-specs-lib.mjs";

/** Not in the list although imported: file -> why. */
const LEFT_OUT: Record<string, Record<string, string>> = {
    __WV_REFMATCH_SRC__: {},
    __WV_REFLIST_SRC__: {
        // It changes often, and a change of this list reads every PDF of the library again; a change of the matcher only
        // matches the kept entries again. The two functions of it that the list calls are in the fingerprint by themselves.
        "src/lib/ref-match.ts": "modules/cited-by.ts wvCbListFp takes ocrYearsRead and wvRefVolPages",
        "src/lib/same-work.ts": "reached through ref-match.ts alone, by neither of these two",
        "src/lib/ref-other-work.ts": "the same",
        "src/lib/ref-title.ts": "the same",
        "src/lib/title-differs.ts": "the same",
    },
    __WV_DL_OL_SRC__: {
        "src/lib/doc-layer-pl.ts": "the page labels: a fingerprint of their own, __WV_DL_PL_SRC__",
    },
    __WV_DL_PL_SRC__: {},
};

const read = (f: string): string => readFileSync(f, "utf8").replace(/\r\n/g, "\n");

/** `files` and every file of this repository they import, types alone left out. */
function chain(files: string[]): Set<string> {
    const seen = new Set<string>(), todo = files.slice();
    for (let f = todo.pop(); f; f = todo.pop()) {
        if (seen.has(f)) continue;
        seen.add(f);
        for (const i of parseImports(read(f))) {
            const to = resolveImport(f, i.spec, (x: string) => existsSync(x));
            if (to) todo.push(to);
        }
    }
    return seen;
}

describe("the source lists of the build's fingerprints", () => {
    const lists = new Map<string, string[]>();
    for (const m of read("zotero-plugin.config.ts").matchAll(/^\s*(__WV_\w+_SRC__): JSON\.stringify\(wvSrcHash\(([^)]*)\)\)/gm)) lists.set(m[1], Array.from(m[2].matchAll(/"([^"]+)"/g), (x) => x[1]));

    it("are the ones checked here", () => {
        expect(Array.from(lists.keys()).sort()).to.deep.equal(Object.keys(LEFT_OUT).sort());
    });

    for (const [name, files] of lists) {
        it(name + " names every file its code imports, but those left out on purpose", () => {
            const all = chain(files), out = Object.keys(LEFT_OUT[name] || {});
            expect(Array.from(all).filter((f) => !files.includes(f)).sort()).to.deep.equal(out.sort());
        });
    }

    it("what the list reader takes from ref-match.ts is what its fingerprint takes by itself", () => {
        const names = parseImports(read("src/lib/ref-list.ts")).filter((i: { spec: string }) => i.spec === "./ref-match").flatMap((i: { names: Array<{ imported: string }> }) => i.names.map((n) => n.imported)).sort();
        const fp = /function wvCbListFp\(\)[\s\S]*?\n\}/.exec(read("src/modules/cited-by.ts"));
        expect(names).to.have.length.above(0);
        for (const n of names) expect(fp && fp[0], n).to.include("String(" + n + ")");
    });

    it("the outline reads the whole reference list, so every file of the list is in its fingerprint", () => {
        const from = parseImports(read("src/lib/outline-sdt.ts")).filter((i: { spec: string }) => i.spec === "./ref-list").flatMap((i: { names: Array<{ imported: string }> }) => i.names.map((n) => n.imported));
        expect(from).to.include("wvRefList");
        const outline = lists.get("__WV_DL_OL_SRC__") || [];
        expect((lists.get("__WV_REFLIST_SRC__") || []).filter((f) => !outline.includes(f))).to.deep.equal([]);
    });
});
