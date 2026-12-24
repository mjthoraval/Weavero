// Zotero 10.0.10 is the minimum from 1.4.0 (Zotero 10: MJT 2026-12-10; 10.0.10: MJT 2026-12-22): the manifest says so, and the Zotero 9 code paths
// retired on branch z9retire stay retired -- a merge that brings one back fails here, not in a Zotero run.
import { expect } from "chai";
// Node's own modules: tsconfig types the Zotero runner's world, without @types/node
// (as check-atlas.unit.ts).
// @ts-ignore
import { readFileSync, readdirSync, statSync } from "node:fs";
// @ts-ignore
import { join, relative } from "node:path";
// @ts-ignore
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));

function srcFiles(dir: string): string[] {
    const out: string[] = [];
    for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) out.push(...srcFiles(p));
        else if (/\.(ts|js|mjs)$/.test(name)) out.push(p);
    }
    return out;
}

// Markers of the retired paths. A bare "v9" is not one: SVG path data contains "V9".
const RETIRED = [
    "V9-COMPAT",
    "isV9",
    "v9safe",
    "_patchV9RefreshReapply",
    "_armObserverRefreshSkip",
    "_wvFilterPatchV9Props",
    "_wvOrigRefreshV9",
    "WV-TEMP-132342",
    'compare(Zotero.version, "10.0.0")',
];

describe("Zotero 10 minimum", () => {
    it("the manifest asks for Zotero 10.0.10 or later", () => {
        const m = JSON.parse(readFileSync(join(ROOT, "src/manifest.json"), "utf8"));
        expect(m.applications.zotero.strict_min_version).to.equal("10.0.10");
    });
    it("no retired Zotero 9 code path is back in src/", () => {
        const hits: string[] = [];
        for (const f of srcFiles(join(ROOT, "src"))) {
            const text = readFileSync(f, "utf8");
            for (const marker of RETIRED) if (text.includes(marker)) hits.push(relative(ROOT, f) + ": " + marker);
        }
        expect(hits).to.deep.equal([]);
    });
});
