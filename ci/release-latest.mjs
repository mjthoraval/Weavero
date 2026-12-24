// Does the release being published become GitHub's "Latest"? Run by release.yml's `latest` job; the rule is
// ci/flip-lib.mjs wvTakesLatest.
//
// usage: node ci/release-latest.mjs <version> < tags        prints true or false
// The tags, one per line, are those of the releases published now, without drafts and without what GitHub marks as a
// pre-release: a release withdrawn that way (release skill, section 8) no longer counts.
import fs from "node:fs";
import { wvTakesLatest } from "./flip-lib.mjs";

const version = process.argv[2];
if (!version) {
    console.error("usage: node ci/release-latest.mjs <version> < tags");
    process.exit(2);
}
console.log(String(wvTakesLatest(version, fs.readFileSync(0, "utf8").split("\n"))));
