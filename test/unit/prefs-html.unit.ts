// The Settings page is an XML fragment: one tag too many and Zotero shows none of it. The check is the build's own
// (scripts/check-prefs-html-lib.mjs, prebuild); here it runs in CI too, and on small pages with one fault each.
// @ts-ignore (tsconfig has no @types/node, as features.unit.ts)
import { readFileSync } from "node:fs";
import { expect } from "chai";
import { xmlFault } from "../../scripts/check-prefs-html-lib.mjs";
import { WV_PREFS, prefsTableMethods } from "../../src/modules/prefs-table";

const PAGE = readFileSync("src/prefs.html", "utf8");

describe("src/prefs.html is well formed", () => {
    it("the page as it is", () => { expect(xmlFault(PAGE)).to.equal(null); });

    it("one closing tag more, one less, a named entity: refused, with the line", () => {
        const lines = PAGE.split("\n"), i = lines.findIndex((l, n) => n > 100 && /^\s*<\/vbox>$/.test(l));
        const more = [...lines.slice(0, i + 1), "  </vbox>", ...lines.slice(i + 1)].join("\n"), less = [...lines.slice(0, i), ...lines.slice(i + 1)].join("\n");
        const named = [...lines.slice(0, i + 1), "&nbsp;", ...lines.slice(i + 1)].join("\n");
        for (const [what, page] of Object.entries({ more, less, named })) expect(xmlFault(page), what).to.not.equal(null);
        expect(xmlFault(named)!.line).to.equal(i + 2);
        expect(xmlFault("<vbox>\n</vbox>\n</vbox>\n<vbox/>")).to.deep.equal({ line: 3, what: "</vbox> closes nothing" });
        expect(xmlFault("<vbox>\n<label>\n</vbox>")).to.deep.equal({ line: 3, what: "</vbox> where <label> of line 2 is open" });
    });

    const good = ["", "<a/><b></b >", "<!-- a - b <c> & -->", "<html:p class=\"x\" data-a='\"'>a &amp; b &#160;&#xA0;</html:p>", "a > b"];
    for (const s of good) it("well formed: " + JSON.stringify(s), () => { expect(xmlFault(s)).to.equal(null); });
    const bad = ["<a>", "</a>", "<a></b>", "<A></a>", "a & b", "&nbsp;", "&#0;", "<a b=\"1\" b=\"2\"/>", "<a b=\"1\"c=\"2\"/>", "<a b/>", "<a b=1/>", "<a b=\"<\"/>", "<a b=\"&\"/>",
        "<!-- a -- b -->", "<!-- a", "<a", "< a/>", "<svg:a/>", "<a x:b=\"1\"/>", "]]>", "\u0001", "<?x ?>", "<!DOCTYPE a>"];
    for (const s of bad) it("refused: " + JSON.stringify(s), () => { expect(xmlFault(s)).to.not.equal(null); });
});

// A group's box is half ticked when some of its switches are off. A switch on trial (devOnly) is on in a development build and off
// in a release: counted, it half ticks the box of everybody who installs the release, and nobody unticked anything.
describe("the group boxes of Settings count no switch on trial", () => {
    const groups = [...PAGE.matchAll(/data-l10n-id="weavero-pref-g5-(\w+)"\s+data-wv-switches="([^"]*)"/g)].map((m) => ({ id: m[1], keys: m[2].split(/\s+/).filter(Boolean) }));
    const def = (key: string, version: string): boolean => prefsTableMethods._wvPrefDefault.value.call({}, key, version);

    it("the five groups, each with its switches, all in the table", () => {
        expect(groups.map((g) => g.id)).to.deep.equal(["reading", "linksfiles", "literature", "library", "tabswin"]);
        expect((PAGE.match(/data-wv-switches=/g) || []).length).to.equal(5);
        for (const g of groups) for (const k of g.keys) expect(k in WV_PREFS, g.id + ": " + k).to.equal(true);
    });

    for (const g of groups) {
        it(g.id + ": the same switches on in a release as in a development build", () => {
            expect(g.keys.filter((k) => WV_PREFS[k].devOnly), "on trial").to.deep.equal([]);
            for (const v of ["1.4.0", "1.4.0-beta.1"]) expect(g.keys.filter((k) => !def(k, v)), v).to.deep.equal(g.keys.filter((k) => !def(k, "1.4.0-dev.1")));
        });
    }
});
