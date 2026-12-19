// The update_url baked into each XPI by zotero-plugin.config.ts (MJT 2026-12-09, beta channel, Q1 and Q6;
// plan work/beta-optin-plan-2026-12-09.md section 1b). The scaffold's default gives every version with a "-"
// update-beta.json (scaffold-src-*.mjs templateData.updateJson), so a -dev or branch build followed betas and
// any flip could replace it through Zotero's daily check.
// - a release or a beta (`-beta.N`): the stable update.json. The beta channel is a Weavero setting
//   (modules/updates.ts reads update-beta.json itself), not a URL: a tester who reaches a release is not
//   dropped, one who turns betas off is not kept.
// - any other suffix (-dev.N, a branch's -name.N): update-dev.json, a file nobody publishes. Zotero's daily
//   check then fails quietly and never replaces the build; Weavero shows "Weavero X is out" instead (Q6).
// Zotero requires an update_url in every plugin manifest (fetch_xulrunner :251-253), so "none" is no option.
// Same kind rule as src/lib/update-channel.ts wvUpdKind. Tests: test/unit/update-url.unit.ts.

/** "release" | "beta" | "test" */
export function wvBuildKind(version) {
    const v = String(version || "");
    if (/^\d+(\.\d+)*$/.test(v)) return "release";
    if (/^\d+(\.\d+)*-beta\.\d+$/.test(v)) return "beta";
    return "test";
}

export function wvUpdateUrl(version, repo = "mjthoraval/Weavero") {
    // A release candidate (-rc.N) follows update.json, so Zotero updates it to the release by itself
    // (MJT 2026-12-18); its kind stays "test".
    const rc = /^\d+(\.\d+)*-rc\.\d+$/.test(String(version || ""));
    const file = wvBuildKind(version) === "test" && !rc ? "update-dev.json" : "update.json";
    return "https://github.com/" + repo + "/releases/download/release/" + file;
}
