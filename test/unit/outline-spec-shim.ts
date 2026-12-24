// What the outline-build tests moved from the Zotero tier need, in plain Node
// (outline6 P2, outlinefix140 A4, 2026-12-20): `assert` (chai), the plugin's
// `_wvOutlineBuild` -- in the plugin a one-line forward to the lib's
// wvOutlineBuild (reader-panels.ts `_wvOutlineBuild`, guarded by
// test/outline-build.spec.js "the plugin's _wvOutlineBuild is the lib's") --
// and `Zotero.Weavero.lib`, the two outline libs. Not a test file itself (the
// unit tier runs `*.unit.ts`). After out/outline6/tools/00-shim.mjs (seat pro2,
// 2026-12-19), which ran 53 of the 56 tests unchanged.
import { assert } from "chai";
import * as ob from "../../src/lib/outline-build";
import * as os from "../../src/lib/outline-sdt";

type Fn = (...args: any[]) => any;

const plugin: Record<string, Fn> = {
    _wvOutlineBuild(cat: any[], blocks: any[], pages: any[], meta: any, notes?: string[]) { return ob.wvOutlineBuild(cat, blocks, pages, meta || {}, notes); },
};

export const wvT = {
    plugin(): Record<string, Fn> { return plugin; },
    absent(what: string): never { throw new Error("Weavero surface absent (Node unit tier): " + what); },
    method(name: string): Fn {
        if (typeof plugin[name] !== "function") wvT.absent("plugin." + name);
        return plugin[name];
    },
};

export const Zotero = { Weavero: { plugin, lib: { ...ob, ...os } as unknown as Record<string, Fn> } };

export { assert };
