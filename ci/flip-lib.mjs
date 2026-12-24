// What a flip writes on the rolling `release` tag (ci/flip-manifest.mjs; MJT 2026-12-09, the beta channel).
// - update.json: Zotero's own updater, every XPI's update_url (scripts/update-url.mjs). The releases: the newest,
//   and the last one for an older Zotero the newest no longer runs on (1.4.0 needs Zotero 10.0.10, 1.3.x runs
//   on 9 and on 10.0.0 to 10.0.9 too; MJT 2026-12-23). A beta flip leaves it alone.
// - update-beta.json: read by Weavero itself when "Get beta versions" is on (modules/updates.ts), and by the
//   1.3.0-beta.1..3 XPIs, which still carry it as their update_url. What a beta tester should have: the newest
//   beta ABOVE the newest release, and the same releases. Before this, a stable flip overwrote it with the
//   lower stable version and hid the beta (1.2.6, flipped on 6 Dec between 1.3.0-beta.2 and beta.3).
// Several entries per manifest are fine: Zotero takes the newest above the installed version that fits it
// (AddonUpdateChecker.sys.mjs getNewestCompatibleUpdate, esr153 :552-578). Tests: test/unit/flip-manifest.unit.ts.

/** Mozilla's version order, the subset the flip needs (numbers, and a suffix sorting below no suffix). The full
 *  comparator is src/lib/update-channel.ts wvUpdCompare; this file stays plain JS for the workflow. */
export function wvFlipCompare(a, b) {
    const part = (p) => {
        if (p === undefined || p === "") return [0, null, 0, null];
        const m = /^(\d*)([^0-9]*)(\d*)(.*)$/.exec(p);
        return [m[1] ? +m[1] : 0, m[2] || null, m[3] ? +m[3] : 0, m[4] || null];
    };
    const s = (x, y) => (x === y ? 0 : x === null ? 1 : y === null ? -1 : x < y ? -1 : 1);
    const pa = String(a).split("."), pb = String(b).split(".");
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const x = part(pa[i]), y = part(pb[i]);
        if (x[0] !== y[0]) return x[0] < y[0] ? -1 : 1;
        let r = s(x[1], y[1]); if (r) return r;
        if (x[2] !== y[2]) return x[2] < y[2] ? -1 : 1;
        r = s(x[3], y[3]); if (r) return r;
    }
    return 0;
}

const isRelease = (v) => /^\d+(\.\d+)*$/.test(String(v));
const isBeta = (v) => /^\d+(\.\d+)*-beta\.\d+$/.test(String(v));

function entriesOf(file, id) {
    const list = file && file.addons && file.addons[id] && file.addons[id].updates;
    return Array.isArray(list) ? list.filter((e) => e && typeof e.version === "string") : [];
}

/**
 * @typedef {{ version: string, update_link: string, update_hash?: string, applications?: object }} WvFlipEntry
 * @typedef {{ addons: Record<string, { updates: WvFlipEntry[] }> }} WvFlipFile
 */

/** The lowest Zotero an entry runs on; without one, the 7.0 of Zotero's own reader (parseJSONManifest). */
const minZotero = (e) => (e.applications && e.applications.zotero && e.applications.zotero.strict_min_version) || "7.0";

/** The releases worth offering, newest first: one stays only when it runs on a Zotero below every newer one's. */
function keepReleases(list) {
    const kept = [];
    for (const e of [...list].sort((x, y) => wvFlipCompare(y.version, x.version))) {
        if (kept.every((n) => wvFlipCompare(minZotero(e), minZotero(n)) < 0)) kept.push(e);
    }
    return kept;
}

/**
 * A flip on a release OLDER than one the files hold means one of two things. When the newer one runs on the same
 * Zotero versions (1.4.0 over 1.4.1), it is being stopped: it goes. When it needs a newer Zotero (1.3.12 or 1.3.11
 * under 1.4.0), it may be a patch for the older Zotero, or a stop of 1.4.0: `newer` says which, and without it the
 * flip refuses -- a wrong guess would withdraw a good release, or go on spreading a bad one.
 * @param {object} o
 * @param {string} o.id                    the add-on id
 * @param {WvFlipEntry} o.entry            the flipped XPI's entry (version, update_link, update_hash, applications)
 * @param {WvFlipFile | null} o.currentBeta the update-beta.json on the release tag now (null when missing or unreadable)
 * @param {WvFlipFile | null} [o.currentRelease] the update.json there now (the same)
 * @param {"keep" | "remove"} [o.newer]    a newer release that needs a newer Zotero: keep it, or stop offering it
 * @param {boolean} [o.dropBeta]           a release flip that also removes every beta (stopping a bad beta line)
 * @returns {{ beta: WvFlipFile, release: WvFlipFile | null }} the files to write; release null = leave update.json alone
 */
export function wvFlipManifests(o) {
    const { id, entry } = o;
    const current = entriesOf(o.currentBeta, id);
    // The releases as published: update.json first, the beta file for what it lacks.
    let releases = entriesOf(o.currentRelease, id).filter((e) => isRelease(e.version));
    for (const e of current) if (isRelease(e.version) && !releases.some((r) => r.version === e.version)) releases.push(e);
    if (isRelease(entry.version)) {
        releases = releases.filter((e) => e.version !== entry.version);
        const newer = releases.filter((e) => wvFlipCompare(e.version, entry.version) > 0);
        const above = newer.filter((e) => wvFlipCompare(minZotero(e), minZotero(entry)) > 0);
        if (above.length && o.newer !== "keep" && o.newer !== "remove") {
            throw new Error(entry.version + " is older than " + above.map((e) => e.version).join(", ") + ", which the manifests offer to a newer Zotero. "
                + "Say which: keep (a patch for the older Zotero) or remove (stop offering the newer release)");
        }
        const drop = o.newer === "remove" ? newer : newer.filter((e) => !above.includes(e));
        releases = [entry, ...releases.filter((e) => !drop.includes(e))];
    }
    releases = keepReleases(releases);
    // The other half of a release flip: the newest beta of the current file.
    let beta = isBeta(entry.version) ? entry : null;
    if (!beta && !o.dropBeta) beta = current.filter((e) => isBeta(e.version)).sort((x, y) => wvFlipCompare(y.version, x.version))[0] || null;
    // A beta stays only while it is above the newest release (the release of its line drops it).
    if (beta && releases.length && wvFlipCompare(beta.version, releases[0].version) <= 0) beta = null;
    const file = (list) => ({ addons: { [id]: { updates: list } } });
    return {
        beta: file([beta, ...releases].filter(Boolean)),
        release: isRelease(entry.version) ? file(releases) : null,
    };
}

/**
 * Whether a release being published becomes GitHub's "Latest" (release.yml's `latest` job, ci/release-latest.mjs;
 * 2026-12-23): only when its version is above every published release's. The README's and the site's download links
 * lead to "Latest": a 1.3.12 for Zotero 9, published after 1.4.0, would have taken them over.
 * Tests: test/unit/release-latest.unit.ts.
 * @param {string} version  the version being published, without the "v"
 * @param {string[]} tags   the published releases' tags; one that names no release version ("release") is ignored
 */
export function wvTakesLatest(version, tags) {
    if (!isRelease(version)) return false;
    return tags.map((t) => t.trim().replace(/^v/, "")).filter(isRelease).every((t) => wvFlipCompare(version, t) > 0);
}
