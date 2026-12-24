// The Settings page, src/prefs.html, is well formed.
//
//   npm run check:prefs-html   (node scripts/check-prefs-html.mjs [file]; prebuild runs it)
//
// Zotero refuses the whole page for one tag too many, and neither the typecheck nor the bundler reads it. What is looked
// at: check-prefs-html-lib.mjs. test/unit/prefs-html.unit.ts runs the same check in CI. No baseline.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { xmlFault } from "./check-prefs-html-lib.mjs";

const file = process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), "..", "src", "prefs.html");
const fault = xmlFault(readFileSync(file, "utf8"));
if (fault) {
    console.error(`check:prefs-html: src/prefs.html:${fault.line}  ${fault.what}\nThe page is not well formed: Zotero would not show Weavero's Settings.`);
    process.exit(1);
}
console.log("check:prefs-html: src/prefs.html is well formed.");
