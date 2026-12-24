// Writes the site's home page (docs/index.md) from README.md, so the two never drift: the README is the
// one source (MJT 2026-12-10, "Same as the README"). Run at each release, before the site is published:
//   node scripts/readme-to-site.mjs          writes docs/index.md
//   node scripts/readme-to-site.mjs --check  exits 1 when docs/index.md is not what the README gives
// Keeps docs/index.md's Jekyll front matter; drops the README's <h1> (the site's header shows the title);
// rewrites the paths that differ from the site's point of view (docs/... and the repo's own files); draws
// pictures side by side as the site's rows (div.shots, docs/assets/css/site.css).
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = "https://github.com/mjthoraval/Weavero/blob/main/";
const readme = readFileSync(join(root, "README.md"), "utf8");
const indexPath = join(root, "docs", "index.md");
const current = readFileSync(indexPath, "utf8");

const fm = current.match(/^---\n[\s\S]*?\n---\n/);
if (!fm) {
    console.error("docs/index.md has no front matter: refusing to write it");
    process.exit(2);
}

let body = readme.replace(/^<h1>[\s\S]*?<\/h1>\n+/, "");
body = body.replace(/(src|srcset|href)="docs\//g, '$1="');   // srcset: a <picture>'s dark twin
// docs/... links become the site's own paths; links to the repository's other files point to GitHub
body = body.replace(/\]\((?!https?:|#|mailto:)([^)]+)\)/g, (m, p) => "](" + (p.startsWith("docs/") ? p.slice(5) : REPO + p) + ")");
// The README's pictures side by side: several on one line, or paragraphs of one picture each that fit together in
// the site's text column (their widths, at most SHOTS_WIDTH). On the site one row each, a figure per picture; the
// README's align="top" is the row's own there. A picture alone stays as it is.
const SHOTS_WIDTH = 1000;
const PICTURE = /<picture>(?:(?!<\/picture>)[\s\S])*<\/picture>/g;
const picturesOf = (block) => (block.replace(PICTURE, "").trim() === "" && block.match(PICTURE)) || null;
const widthOf = (pictures) => pictures.reduce((sum, p) => sum + Number((p.match(/<img[^>]* width="(\d+)"/) || [])[1] || SHOTS_WIDTH), 0);
const rows = [];
for (const block of body.split("\n\n")) {
    const pictures = picturesOf(block), last = rows[rows.length - 1];
    if (pictures && last && last.pictures && widthOf(last.pictures.concat(pictures)) <= SHOTS_WIDTH) last.pictures.push(...pictures);
    else rows.push({ block, pictures });
}
const shots = (pictures) => '<div class="shots">' + pictures.map((p) => '<figure class="shot">' + p.replace('<img align="top" ', "<img ") + "</figure>").join("") + "</div>";
body = rows.map(({ block, pictures }) => (pictures && pictures.length > 1 ? shots(pictures) : block)).join("\n\n");
const out = fm[0] + "\n" + body;

if (process.argv.includes("--check")) {
    if (out !== current) {
        console.error("docs/index.md differs from what README.md gives: run node scripts/readme-to-site.mjs");
        process.exit(1);
    }
    console.log("docs/index.md matches README.md");
}
else {
    writeFileSync(indexPath, out);
    console.log("wrote docs/index.md from README.md");
}
