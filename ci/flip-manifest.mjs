// Switch a published release on: write the update manifests for the XPI
// that IS on the release, so Zotero's auto-update offers it (the 2026-11-03
// study, recommendation 6, "stage, then flip" -- Zotero's own
// build_for_deploy uploads without making a build live, a separate deploy
// step does). release.yml publishes with the manifests left alone; once the
// published XPI has been installed and checked, flip.yml runs this.
//
// usage: node ci/flip-manifest.mjs <xpi> <manifest.json of that xpi> <tag> <out dir>
// Writes <out>/update-beta.json (but see below) and <out>/update.json for a release
// (a version without "-"), in the scaffold's format (scaffold-src-*.mjs
// buildUpdateJson): one entry, the XPI's sha512, the manifest's Zotero
// range. A beta therefore never reaches update.json; a release reaches
// both, which brings beta testers back to it.
//
// Except a release LOWER than the beta already offered: a patch of an older
// line (1.2.6 while update-beta.json offers 1.3.0-beta.N) is no update for a
// beta tester, and writing its one entry would take the beta off
// update-beta.json -- beta testers on an older beta would never be offered
// the newer one (MJT 2026-12-06, the 1.2.x maintenance line). So for a
// release, CURRENT_BETA names the live update-beta.json (flip.yml downloads
// it from the rolling `release` tag); when it offers a higher version, only
// update.json is written. FORCE_BETA=true writes update-beta.json anyway:
// the rollback that withdraws a bad beta by offering the last release.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const [xpi, manifestPath, tag, out] = process.argv.slice(2);
if (!xpi || !manifestPath || !tag || !out) {
    console.error("usage: node ci/flip-manifest.mjs <xpi> <manifest.json> <tag> <out dir>");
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
const data = { addons: { [z.id || "weavero@mjthoraval"]: { updates: [entry] } } };
// Semantic-version order, pre-releases below their release ("1.3.0-beta.2" <
// "1.3.0"), numeric identifiers compared as numbers. Negative, 0, positive.
const compareVersions = (a, b) => {
    const split = (v) => { const [core, ...pre] = String(v).split("-"); return [core.split(".").map(Number), pre.length ? pre.join("-").split(".") : []]; };
    const [ca, pa] = split(a), [cb, pb] = split(b);
    for (let i = 0; i < 3; i++) if ((ca[i] || 0) !== (cb[i] || 0)) return (ca[i] || 0) - (cb[i] || 0);
    if (!pa.length || !pb.length) return pb.length - pa.length;
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        if (pa[i] === undefined) return -1;
        if (pb[i] === undefined) return 1;
        const na = /^\d+$/.test(pa[i]), nb = /^\d+$/.test(pb[i]);
        if (na && nb && Number(pa[i]) !== Number(pb[i])) return Number(pa[i]) - Number(pb[i]);
        if (na !== nb) return na ? -1 : 1;
        if (!na && pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
    }
    return 0;
};
const isRelease = !version.includes("-");
let writeBeta = true;
if (isRelease && process.env.FORCE_BETA !== "true") {
    const current = process.env.CURRENT_BETA;
    if (!current || !fs.existsSync(current)) {
        console.error("a release needs the live update-beta.json (CURRENT_BETA) to know whether it may replace it: refusing");
        process.exit(1);
    }
    const live = JSON.parse(fs.readFileSync(current, "utf8"));
    const offered = Object.values((live && live.addons) || {}).flatMap((a) => (a && a.updates) || []).map((u) => u.version).filter(Boolean);
    const highest = offered.sort(compareVersions).pop();
    if (highest && compareVersions(highest, version) > 0) {
        writeBeta = false;
        console.log("update-beta.json: kept, it offers " + highest + ", higher than " + version);
    }
}
fs.mkdirSync(out, { recursive: true });
const write = (name) => { fs.writeFileSync(path.join(out, name), JSON.stringify(data, null, 2) + "\n"); console.log(name + ": " + version + " " + hash.slice(0, 20) + "..."); };
if (writeBeta) write("update-beta.json");
if (isRelease) write("update.json");
