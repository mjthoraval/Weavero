// Switch a published release on: write the update manifests for the XPI
// that IS on the release, so Zotero's auto-update offers it (the 2026-11-03
// study, recommendation 6, "stage, then flip" -- Zotero's own
// build_for_deploy uploads without making a build live, a separate deploy
// step does). release.yml publishes with the manifests left alone; once the
// published XPI has been installed and checked, flip.yml runs this.
//
// usage: node ci/flip-manifest.mjs <xpi> <manifest.json of that xpi> <tag> <out dir> [current update-beta.json] [current update.json]
// Writes <out>/update-beta.json always and <out>/update.json for a release
// (a version without "-"), in the scaffold's format (scaffold-src-*.mjs
// buildUpdateJson): the XPI's sha512, the manifest's Zotero range. A beta
// never reaches update.json. update-beta.json keeps the newest beta above the
// release AND the release (ci/flip-lib.mjs, the beta channel, MJT 2026-12-09):
// the other half comes from the current file on the `release` tag, so a stable
// patch flipped during a beta line no longer hides the beta. DROP_BETA=true
// (flip.yml's `drop_beta`) leaves the betas out, to stop a bad beta line.
// Both files also keep the last release for an older Zotero (1.3.x for Zotero 9
// beside 1.4.0, MJT 2026-12-23). NEWER_RELEASE=keep|remove (`newer_release`):
// needed only for a flip on that older line, see ci/flip-lib.mjs.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { wvFlipManifests } from "./flip-lib.mjs";

const [xpi, manifestPath, tag, out, currentBetaPath, currentReleasePath] = process.argv.slice(2);
if (!xpi || !manifestPath || !tag || !out) {
    console.error("usage: node ci/flip-manifest.mjs <xpi> <manifest.json> <tag> <out dir> [current update-beta.json] [current update.json]");
    process.exit(2);
}
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const version = manifest.version;
if ("v" + version !== tag) {
    console.error("the XPI is " + version + ", the tag " + tag + ": refusing");
    process.exit(1);
}
const z = { ...((manifest.applications && manifest.applications.zotero) || {}) };
// MAX_VERSION (flip.yml's optional `max_version`): Zotero's way to declare a
// released version compatible with the next major once it is feature-frozen
// -- "If no changes are required, you can simply update strict_max_version in
// your plugin's update manifest without releasing a new version"
// (https://www.zotero.org/support/dev/zotero_11_for_developers, 2026-11-27).
// Only a raise, only the forms Zotero accepts ("N.*", which its developer page
// recommends since 2026-11-28, or "N.0.*"): anything else is refused rather
// than written.
const maxOverride = (process.env.MAX_VERSION || "").trim();
if (maxOverride) {
    const major = (v) => parseInt(String(v || "0"), 10);
    if (!/^\d+(\.0)?\.\*$/.test(maxOverride)) {
        console.error("max_version must read N.* or N.0.* (e.g. 11.*): " + maxOverride);
        process.exit(1);
    }
    if (z.strict_max_version && major(maxOverride) < major(z.strict_max_version)) {
        console.error("max_version " + maxOverride + " is lower than the XPI's " + z.strict_max_version + ": refusing");
        process.exit(1);
    }
    console.log("strict_max_version: " + (z.strict_max_version || "(none)") + " -> " + maxOverride + " (max_version)");
    z.strict_max_version = maxOverride;
}
const hash = "sha512:" + crypto.createHash("sha512").update(fs.readFileSync(xpi)).digest("hex");
const repo = process.env.GITHUB_REPOSITORY || "mjthoraval/Weavero";
const entry = {
    version,
    update_link: "https://github.com/" + repo + "/releases/download/" + tag + "/" + path.basename(xpi),
    update_hash: hash,
    applications: { zotero: { ...(z.strict_min_version && { strict_min_version: z.strict_min_version }), ...(z.strict_max_version && { strict_max_version: z.strict_max_version }) } },
};
const id = z.id || "weavero@mjthoraval";
// The files on the release tag now; missing or unreadable = none (the first
// flip, or a tag that never had one). With neither, this entry stands alone.
const readCurrent = (file, name) => {
    if (!file || !fs.existsSync(file)) return null;
    try {
        return JSON.parse(fs.readFileSync(file, "utf8"));
    }
    catch (e) {
        console.log("current " + name + " unreadable, starting from none: " + e.message);
        return null;
    }
};
const currentBeta = readCurrent(currentBetaPath, "update-beta.json");
const currentRelease = readCurrent(currentReleasePath, "update.json");
const dropBeta = /^(1|true|yes)$/i.test((process.env.DROP_BETA || "").trim());
if (dropBeta && version.includes("-")) {
    console.error("drop_beta removes the betas: run it on a release tag, not on " + tag);
    process.exit(1);
}
const newer = (process.env.NEWER_RELEASE || "").trim() || undefined;
if (newer && newer !== "keep" && newer !== "remove") {
    console.error("newer_release must be keep or remove: " + newer);
    process.exit(1);
}
let files;
try {
    files = wvFlipManifests({ id, entry, currentBeta, currentRelease, dropBeta, newer });
}
catch (e) {
    console.error(e.message + " (flip.yml: newer_release). Nothing written.");
    process.exit(1);
}
fs.mkdirSync(out, { recursive: true });
const write = (name, data) => {
    fs.writeFileSync(path.join(out, name), JSON.stringify(data, null, 2) + "\n");
    console.log(name + ": " + data.addons[id].updates.map((e) => e.version).join(", ") + " (" + version + " " + hash.slice(0, 20) + "...)");
};
write("update-beta.json", files.beta);
if (files.release) write("update.json", files.release);
