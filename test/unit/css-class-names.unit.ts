// One class name, one thing. The style texts of several modules meet in one window (the item pane's, a tab's, a map's), so a
// rule for a bare class (".wv-x { ... }", with nothing before it that says where) reaches every element of that name there.
// 2026-12-27: ".wv-conn-note" was the item pane's "so far" and the line at a map's top; once Suggested had been opened, the
// map's rule (position: absolute) laid the first over the count beside it.
//
// This reads the sources: a bare class that two files both style must be in SHARED below, with why that is right.

import { expect } from "chai";
// @ts-ignore
import { readdirSync, readFileSync } from "node:fs";

/** The reader's page is a document of its own: its sheets (reader.ts, reader-panels.ts) and the main window's never meet. */
const READER = "the reader's page and the main window, two documents";
/** Two files style these on purpose. */
const SHARED: Record<string, string> = {
    "wv-conn": "the item pane's section, and the root of the Connections window: two windows",
    "wv-pp-ip": "People's item pane: its place, then its form's own",
    "wv-sg-mapbox": "Suggested's map: its place, then its legend's measures",
    "wv-pp-wkaxis": "the chart of works by year: the chart's own, then its color in the People tab",
    "wv-bm-search-input": READER, "wv-bm-search-clear": READER, "wv-btn-relations": READER, "wv-btn-ref": READER,
    "wv-url-span": READER, "wv-link": READER, "wv-md-bold": READER, "wv-md-italic": READER, "wv-md-strike": READER,
};

/** The selectors of a bare class in a style text: `:is(...)` and a selector with anything before the class do not count. */
export function bareClasses(text: string): string[] {
    const out: string[] = [];
    // What a name in the code stands for (an id, a scope) is a word like any other; an attribute's value says nothing here.
    text = text.replace(/=\\?"[^"\\]*\\?"/g, "").replace(/\$\{[^{}]*\}/g, "X").replace(/"\s*\+\s*[\w.]+\s*\+\s*"/g, "X");
    // A rule: what stands before a "{" that a declaration follows, back to the end of what came before it (tried from there only: quick).
    for (const m of text.matchAll(/(?<![^{}`"\n;])([^{}`"\n;]*)\{\s*(?:--)?[a-z-]+\s*:/g)) {
        let depth = 0, one = "";
        for (const c of m[1] + ",") {
            if (c === "(" || c === "[") depth++;
            else if (c === ")" || c === "]") depth--;
            if (c !== "," || depth > 0) { one += c; continue; }
            const at = /^\.(wv-[\w-]+)$/.exec(one.trim());
            if (at) out.push(at[1]);
            one = "";
        }
    }
    return out;
}

describe("the style texts: one class name, one thing", () => {
    it("a bare class is found; one inside :is(), or under another element, is not", () => {
        expect(bareClasses(".wv-a { color: red; }\n.wv-b, .wv-c:hover { top: 0; }")).to.deep.equal(["wv-a", "wv-b"]);
        expect(bareClasses(".wv-x :is(.wv-a, .wv-b, .wv-c) { color: red; }")).to.deep.equal([]);
        expect(bareClasses(".wv-x > .wv-a { color: red; }\n.wv-y[data-k] { --wv-h: 1px; }")).to.deep.equal([]);
        expect(bareClasses('${SCOPE} .wv-a { color: red; }\n"#" + ID + " .wv-b{color:red;}",\n.wv-x[data-k="1"] :is(.wv-c, .wv-d) { top: 0; }')).to.deep.equal([]);
    });

    it("no two modules style the same bare class, but for those meant to", () => {
        const by: Map<string, Set<string>> = new Map();
        for (const dir of ["src/lib", "src/modules"]) {
            for (const f of readdirSync(dir).filter((x: string) => x.endsWith(".ts"))) {
                const text = (readFileSync(dir + "/" + f, "utf8") as string).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
                for (const c of bareClasses(text)) by.set(c, (by.get(c) || new Set()).add(f));
            }
        }
        expect(by.size, "the rules are found").to.be.greaterThan(500);
        const twice = [...by].filter(([, fs]) => fs.size > 1).map(([c, fs]) => c + ": " + [...fs].sort().join(", "));
        expect(twice.filter((x) => !(x.split(":")[0] in SHARED)), "give one of the two another name").to.deep.equal([]);
        expect(Object.keys(SHARED).filter((c) => (by.get(c)?.size || 0) < 2), "no longer shared: out of the list").to.deep.equal([]);
    });
});
