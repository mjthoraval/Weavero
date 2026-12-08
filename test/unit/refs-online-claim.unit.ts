// Settings' References description said "nothing goes online" while Open in Browser
// (and the globe / gray ring of a reference you do not have) sends the entry's text
// to Crossref (lib/ref-web.ts wvRefWebCrossrefUrl, query.bibliographic) or opens a
// Google Scholar search (code review 2026-12-02, safety-1). In every locale, the
// message now names the lookup and no longer says, unconditionally, that nothing goes
// online. Cited by's own statement (it reads only the PDFs' local caches) is right
// and stays.
import { expect } from "chai";
// Node's own modules: tsconfig types the Zotero runner's world, without @types/node
// (as features.unit.ts).
// @ts-ignore
import { readFileSync, readdirSync } from "node:fs";
// @ts-ignore
import { join } from "node:path";
// @ts-ignore
import { fileURLToPath } from "node:url";

const LOC = join(fileURLToPath(new URL("../..", import.meta.url)), "src", "locale");

function message(loc: string, id: string): string {
    const ftl: string = readFileSync(join(LOC, loc, "weavero.ftl"), "utf8");
    const line = ftl.split(/\r?\n/).find((l) => l.startsWith(id + " = "));
    return line ? line.slice(id.length + 3) : "";
}

describe("weavero.ftl -- References says what goes online (safety-1)", () => {
    const locales: string[] = readdirSync(LOC).filter((d: string) => !d.startsWith("."));

    it("every locale's References description names the Crossref / Google Scholar lookup", () => {
        expect(locales).to.include("en-US");
        for (const loc of locales) {
            const m = message(loc, "weavero-pref-relations-references-desc");
            expect(m, loc + ": the message").to.not.equal("");
            expect(m, loc).to.contain("Crossref");
            expect(m, loc).to.match(/Google (Scholar|Académico|学术)/);
        }
    });

    it("en-US no longer says, unconditionally, that nothing goes online", () => {
        const m = message("en-US", "weavero-pref-relations-references-desc");
        expect(m).to.not.match(/nothing goes online,/);
        expect(m).to.match(/Nothing goes online unless you click Open in Browser/);
    });

    it("the lookup it names is the one the code makes", async () => {
        const { wvRefWebCrossrefUrl, wvRefWebScholarUrl } = await import("../../src/lib/ref-web");
        const entry = "[3] Rein M. 1993 Phenomena of liquid drop impact on solid surfaces. Fluid Dyn. Res. 12, 61-93.";
        expect(wvRefWebCrossrefUrl(entry)).to.match(/^https:\/\/api\.crossref\.org\/works\?query\.bibliographic=/);
        expect(wvRefWebScholarUrl(entry)).to.match(/^https:\/\/scholar\.google\.com\/scholar\?q=/);
    });
});
