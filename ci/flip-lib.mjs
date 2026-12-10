// What a flip writes on the rolling `release` tag (ci/flip-manifest.mjs; MJT 2026-12-09, the beta channel).
// - update.json: Zotero's own updater, every XPI's update_url (scripts/update-url.mjs). The newest release
//   only; a beta flip leaves it alone.
// - update-beta.json: read by Weavero itself when "Get beta versions" is on (modules/updates.ts), and by the
//   1.3.0-beta.1..3 XPIs, which still carry it as their update_url. What a beta tester should have: the newest
//   beta ABOVE the newest release, and the newest release. Before this, a stable flip overwrote it with the
//   lower stable version and hid the beta (1.2.6, flipped on 6 Dec between 1.3.0-beta.2 and beta.3).
// Several entries per manifest are fine: Zotero takes the newest above the installed version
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

/**
 * @param {object} o
 * @param {string} o.id                    the add-on id
 * @param {WvFlipEntry} o.entry            the flipped XPI's entry (version, update_link, update_hash, applications)
 * @param {WvFlipFile | null} o.currentBeta the update-beta.json on the release tag now (null when missing or unreadable)
 * @param {boolean} [o.dropBeta]           a release flip that also removes every beta (stopping a bad beta line)
 * @returns {{ beta: WvFlipFile, release: WvFlipFile | null }} the files to write; release null = leave update.json alone
 */
export function wvFlipManifests(o) {
    const { id, entry } = o;
    const current = entriesOf(o.currentBeta, id);
    let rel = isRelease(entry.version) ? entry : null;
    let beta = isBeta(entry.version) ? entry : null;
    // The other half comes from the current file: its newest release / beta.
    const newest = (pred) => current.filter((e) => pred(e.version)).sort((x, y) => wvFlipCompare(y.version, x.version))[0] || null;
    if (!rel) rel = newest(isRelease);
    if (!beta && !o.dropBeta) beta = newest(isBeta);
    // A beta stays only while it is above the release (the release of its line drops it).
    if (beta && rel && wvFlipCompare(beta.version, rel.version) <= 0) beta = null;
    const file = (list) => ({ addons: { [id]: { updates: list } } });
    return {
        beta: file([beta, rel].filter(Boolean)),
        release: isRelease(entry.version) ? file([entry]) : null,
    };
}
