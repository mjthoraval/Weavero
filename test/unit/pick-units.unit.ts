// Node-tier tests for scripts/pick-units-lib.mjs: which unit tests a change can affect. A made-up repository in memory.
import { expect } from "chai";
import { inputLines, pickUnits, readsOf, unitInputs, withoutVersion } from "../../scripts/pick-units-lib.mjs";

const REPO: Record<string, string> = {
    "package.json": "{\n  \"name\": \"x\",\n  \"version\": \"1.0.0\",\n  \"scripts\": {}\n}\n",
    "package-lock.json": "{}",
    "src/lib/low.ts": "export const low = 1;\n",
    "src/lib/mid.ts": "import { low } from \"./low\";\nexport const mid = () => low;\n",
    "src/lib/types.ts": "export interface T { a: number }\n",
    "src/lib/alone.ts": "export * from \"./low\";\n",
    "src/modules/big.ts": "// its \"module\" and w.require(NAME) are Zotero's: nothing is read in Node\nconst w: any = 0; export const f = () => w.require(NAME);\n",
    "src/locale/en/a.ftl": "a = A\n",
    "src/locale/fr/a.ftl": "a = B\n",
    "docs/x.md": "words",
    "scripts/tool.mjs": "import { readFileSync } from \"node:fs\";\nexport const t = () => readFileSync(\"docs/x.md\", \"utf8\");\n",
    "test/a.spec.js": "it('in Zotero');",
    "test/unit/help.ts": "import { mid } from \"../../src/lib/mid\";\nexport const h = mid;\n",
    "test/unit/direct.unit.ts": "import {\n    low, // why\n} from \"../../src/lib/low\";\n",
    "test/unit/far.unit.ts": "import { h } from \"./help\";\n",
    "test/unit/typed.unit.ts": "import type { T } from \"../../src/lib/types\";\nconst m = await import(\"../../src/lib/alone\");\n",
    "test/unit/big.unit.ts": "import { f } from \"../../src/modules/big\";\n",
    "test/unit/words.unit.ts": "import { readFileSync } from \"node:fs\";\nfor (const l of [\"en\", \"fr\"]) readFileSync(`${root}src/locale/${l}/a.ftl`);\n",
    "test/unit/tool.unit.ts": "import { t } from \"../../scripts/tool.mjs\";\n",
    "test/unit/blind.unit.ts": "import { readdirSync } from \"node:fs\";\nreaddirSync(where());\n",
    "test/unit/made.unit.ts": "const m = await import(\"../../src/lib/low\" + \".ts?again\");\n",
    "test/unit/alone.unit.ts": "expect(1).to.equal(1);\n",
};
const paths = new Set(Object.keys(REPO));
const inputs = unitInputs({ paths, textOf: (p: string) => REPO[p] });
const picked = (...changed: string[]) => [...pickUnits(inputs, changed).keys()].map((u: string) => u.slice(10, -8));
/** The tests that read what they do not name: picked whatever changes. */
const ALWAYS = ["blind", "made"];

describe("pick-units -- which unit tests a change can affect", () => {
    it("a file is followed up through every import: named, over several lines, through a helper, `export from`, `import()`", () => {
        expect(picked("src/lib/low.ts")).to.deep.equal([...ALWAYS, "direct", "far", "typed"].sort());
        expect(picked("src/lib/mid.ts")).to.deep.equal([...ALWAYS, "far"].sort());
        expect(pickUnits(inputs, ["src/lib/low.ts"]).get("test/unit/far.unit.ts")).to.equal("uses src/lib/low.ts (through src/lib/mid.ts)");
    });
    it("a type counts too, and a test that has itself changed", () => {
        expect(picked("src/lib/types.ts")).to.include("typed");
        expect(picked("test/unit/alone.unit.ts")).to.include("alone");
    });
    it("a file that is read: named whole, by its folder when a part of its name is worked out, or by a script the test uses", () => {
        expect(picked("src/locale/fr/a.ftl")).to.deep.equal([...ALWAYS, "words"].sort());
        expect(picked("docs/x.md")).to.deep.equal([...ALWAYS, "tool"].sort());
        expect(picked("src/locale/de/new.ftl"), "a new file of the folder").to.include("words");
    });
    it("a test that reads what it does not name is picked for any change; the code of src/ reads nothing in Node", () => {
        expect(picked("test/a.spec.js")).to.deep.equal(ALWAYS);
        expect(inputs.get("test/unit/big.unit.ts")!.all).to.equal(false);
        expect(readsOf("test/x.ts", "import x from \"./gone\";", paths, new Set()).all, "an import that leads nowhere").to.equal(true);
    });
    it("the packages change every test, but not the add-on's version alone", () => {
        expect(picked("package-lock.json")).to.have.length(inputs.size);
        const now = REPO["package.json"].replace("1.0.0", "1.0.1");
        expect(withoutVersion("package.json", now)).to.equal(withoutVersion("package.json", REPO["package.json"]));
        expect(withoutVersion("package.json", now.replace("{}", "{ \"a\": 1 }"))).to.not.equal(withoutVersion("package.json", now));
        // The lock file: the add-on's two, never a package's.
        const lock = (own: string, dep: string) => `{\n  "version": "${own}",\n  "packages": {\n    "": {\n      "version": "${own}"\n    },\n    "node_modules/x": {\n      "version": "${dep}"\n    }\n  }\n}`;
        expect(withoutVersion("package-lock.json", lock("1", "7"))).to.equal(withoutVersion("package-lock.json", lock("2", "7")));
        expect(withoutVersion("package-lock.json", lock("1", "7"))).to.not.equal(withoutVersion("package-lock.json", lock("1", "8")));
        expect([...pickUnits(inputs, ["package.json"], new Set(["package.json"])).keys()].map((u: string) => u.slice(10, -8))).to.deep.equal(ALWAYS);
    });
    it("what a green run is remembered by: every input's content, and nothing else's", () => {
        const lines = (u: string, over: Record<string, string> = {}) => inputLines(inputs.get(`test/unit/${u}.unit.ts`)!, paths, (p: string) => over[p] ?? REPO[p]).join("\n");
        expect(lines("far")).to.equal(lines("far", { "docs/x.md": "other", "src/lib/types.ts": "other" }));
        for (const p of ["src/lib/low.ts", "src/lib/mid.ts", "test/unit/help.ts", "test/unit/far.unit.ts", "package-lock.json"]) expect(lines("far"), p).to.not.equal(lines("far", { [p]: "other" }));
        expect(lines("blind"), "it depends on every file").to.not.equal(lines("blind", { "docs/x.md": "other" }));
    });
    it("the picker and the record say the same of every file of the repository", () => {
        for (const p of paths) for (const [unit, input] of inputs) {
            const line = inputLines(input, paths, String).some((l: string) => l.startsWith(p + " "));
            expect(pickUnits(inputs, [p]).has(unit), `${unit}, ${p} changed`).to.equal(line);
        }
    });
});
