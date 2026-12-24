// A message that sends the user to Settings names a group that is there, in each language (cec6f65d9: "Settings →
// Weavero → Extras" stayed in six languages after that tab was gone), and Default Attachment's guide link opens its page.
import { expect } from "chai";
// Node's own modules: tsconfig types the Zotero runner's world, without @types/node (as features.unit.ts).
// @ts-ignore
import { existsSync, readFileSync, readdirSync } from "node:fs";
// @ts-ignore
import { join } from "node:path";
// @ts-ignore
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const read = (...p: string[]): string => readFileSync(join(ROOT, ...p), "utf8");
const LOCALES: string[] = readdirSync(join(ROOT, "src", "locale")).filter((l: string) => existsSync(join(ROOT, "src", "locale", l, "weavero.ftl")));

/** The names of Settings' groups and sub-groups in one language: the messages weavero-pref-g5-* and -g11-*, value or label,
 *  and the titles of the two parts without a group box, Backups and Updates. */
function groups(ftl: string): string[] {
    const out: string[] = [];
    for (const m of ftl.matchAll(/^weavero-pref-(?:g(?:5|11)-[\w-]+|(?:backups|updates)-title) =[ \t]*(.*)((?:\n[ \t]+.*)*)/gm)) {
        const label = /^[ \t]+\.label = (.+)$/m.exec(m[2]);
        for (const t of [m[1], label && label[1]]) if (t && t.trim()) out.push(t.trim());
    }
    return out;
}

describe("Settings named in a message", () => {
    for (const loc of LOCALES) {
        it(loc + ": every group after \"Weavero →\" is one of Settings'", () => {
            const ftl = read("src", "locale", loc, "weavero.ftl"), names = groups(ftl), wrong: string[] = [];
            expect(names.length, "fixture: the groups' names").to.be.above(10);
            let n = 0;
            for (const line of ftl.split(/\r?\n/)) {
                if (line.startsWith("#")) continue;
                for (const m of line.matchAll(/Weavero → ([^→]+)(?: → ([^→]+))?/g)) {
                    n++;
                    // The last name runs on into its sentence: it starts with a group's name.
                    for (const part of [m[1], m[2]]) if (part && !names.some((g) => part.trim().startsWith(g))) wrong.push(line.slice(0, 40) + "… → " + part.trim().slice(0, 40));
                }
            }
            expect(n, "fixture: messages that name one").to.be.above(1);
            expect(wrong).to.deep.equal([]);
        });
    }

    it("Default Attachment's \"More in the guide\" opens its feature page", () => {
        const html = read("src", "prefs.html"), at = html.indexOf('<panel id="wv-info-defatt"');
        expect(at, "its info popup").to.be.above(0);
        const href = /class="wv-info-more" href="https:\/\/mjthoraval\.github\.io\/Weavero\/([^"#]+)[#"]/.exec(html.slice(at, html.indexOf("</panel>", at)));
        expect(href && href[1]).to.equal("features/default-attachment");
        expect(existsSync(join(ROOT, "docs", href![1] + ".md")), "the page is in docs/").to.equal(true);
    });
});
