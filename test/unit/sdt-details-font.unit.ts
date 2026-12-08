// The Details window's text is 13 px, as the Settings pane's (MJT's decision 1 of the
// sdtui plan): `font: message-box` alone resets the size to the system's message
// font (about 12 px on Windows at 100 %), so a font-size must follow it (code
// review of trial1202, 2026-12-04).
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

describe("modules/sdt-build -- the Details window's text is 13 px (review 2026-12-04)", () => {
    it(".wv-sbd sets font-size: 13px after font: message-box", () => {
        const src = readFileSync(join(ROOT, "src", "modules", "sdt-build.ts"), "utf8");
        const m = src.match(/"\.wv-sbd \{[^"]*\}"/);
        expect(m, "the .wv-sbd rule").to.not.equal(null);
        const rule = (m as RegExpMatchArray)[0];
        const font = rule.indexOf("font: message-box"), size = rule.indexOf("font-size: 13px");
        expect(font, "font: message-box").to.be.above(-1);
        expect(size, "font-size: 13px after the shorthand").to.be.above(font);
    });
});
