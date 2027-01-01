// What the Researchers list (people-table.ts) imports must not import people.ts, which imports the list: a unit file, or a build, that
// loads people-table.ts first then stops at "Cannot access 'WV_PP_CENTRE_MIN' before initialization" (2026-12-31). A whole run of the
// units loads people.ts first and does not see it. A type alone is no import: it is gone in the build.
import { expect } from "chai";
// @ts-ignore
import { existsSync, readFileSync } from "node:fs";

/** The files of src/modules that `name` imports a value from. */
const imports = (name: string): string[] => {
    const text: string = readFileSync("src/modules/" + name + ".ts", "utf8"), out: string[] = [];
    for (const m of text.matchAll(/(?:^|;[ \t]*)import\s+(?!type\b)([^;"]*?)\s*from\s*"\.\/([^"]+)"/gm)) {
        const named = /^\{([\s\S]*)\}$/.exec(m[1].trim());
        if (named && named[1].split(",").map((x) => x.trim()).filter(Boolean).every((x) => x.startsWith("type "))) continue;
        if (existsSync("src/modules/" + m[2] + ".ts")) out.push(m[2]);
    }
    return out;
};

describe("modules/people-table -- its imports", () => {
    it("none leads back to people.ts, however far", () => {
        const from = new Map<string, string>([["people-table", ""]]), todo = ["people-table"];
        for (let f = todo.pop(); f; f = todo.pop()) for (const to of imports(f)) if (!from.has(to)) { from.set(to, f); if (to !== "people") todo.push(to); }
        const way: string[] = [];
        for (let f = from.has("people") ? "people" : ""; f; f = from.get(f) || "") way.unshift(f);
        expect(from.size, "the imports are read").to.be.above(5);
        expect(way.join(" -> ")).to.equal("");
    });
});
