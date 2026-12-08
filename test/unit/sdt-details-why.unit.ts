// The Details window's list lines (sdt-build.ts _wvSbDetailsLine): the separator
// between a PDF's title and why it is not built is the translation's own message,
// never " — " written in the code (src-ts-windows.md Fluent: one message per
// sentence; code review of trial1202, 2026-12-04: zh-CN writes ——).
import { expect } from "chai";
// Node's own modules: tsconfig types the Zotero runner's world, without @types/node
// (as features.unit.ts).
// @ts-ignore
import { readFileSync } from "node:fs";
// @ts-ignore
import { join } from "node:path";
// @ts-ignore
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const LOCALES = ["en-US", "de", "es-ES", "fr-FR", "it-IT", "zh-CN"];

describe("modules/sdt-build -- Details: the reason's separator is translated (review 2026-12-04)", () => {
    it("every locale has weavero-sdt-det-why-after with $why", () => {
        for (const loc of LOCALES) {
            const ftl = readFileSync(join(ROOT, "src", "locale", loc, "weavero.ftl"), "utf8");
            const m = ftl.match(/^weavero-sdt-det-why-after = (.*)$/m);
            expect(m, loc).to.not.equal(null);
            expect((m as RegExpMatchArray)[1], loc).to.contain("{ $why }");
        }
    });

    it("the code puts no separator of its own before the reason", () => {
        const src = readFileSync(join(ROOT, "src", "modules", "sdt-build.ts"), "utf8");
        const at = src.indexOf("_wvSbDetailsLine(doc");
        const body = src.slice(at, src.indexOf("\n    }\n", at));
        expect(body).to.contain("weavero-sdt-det-why-after");
        expect(body).to.not.match(/" — "/);
    });
});
