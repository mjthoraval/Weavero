// The opt-in beta channel, its pure part (MJT 2026-12-09: "an opt-in beta model, so that users can choose to
// be in the beta manually from the settings, and always get the latest version immediately"; plan
// work/beta-optin-plan-2026-12-09.md, decisions Q1-Q6). No Zotero here: modules/updates.ts does the fetching,
// the timers and the install; test/unit/update-channel.unit.ts covers this file in Node.
//
// Every XPI points Zotero's own updater at the stable update.json (scripts/update-url.mjs); a -dev or branch
// build at update-dev.json, which is never published. The beta choice is a Weavero setting: when it is on,
// Weavero reads update-beta.json itself and installs the newest entry above the installed version, as
// Zotero's updater would (toolkit AddonUpdateChecker.sys.mjs getNewestCompatibleUpdate, esr153 :552-578).

export type WvUpdKind = "release" | "beta" | "test";

export interface WvUpdEntry {
	version: string;
	update_link: string;
	update_hash?: string;
	applications?: { zotero?: { strict_min_version?: string; strict_max_version?: string } };
}

interface WvVerPart { a: number; b: string | null; c: number; d: string | null }

/** One dot-separated part, as toolkit's nsVersionComparator parses it: a number, a string, a number, the rest.
 *  "*" is above every number; "N+" reads as "(N+1)pre". */
function wvUpdPart(p: string | undefined): WvVerPart {
	if (p === undefined || p === "") return { a: 0, b: null, c: 0, d: null };
	if (p === "*") return { a: Infinity, b: null, c: 0, d: null };
	let m = /^(\d*)(.*)$/.exec(p)!;
	let a = m[1] ? parseInt(m[1], 10) : 0;
	let rest = m[2];
	if (rest.startsWith("+")) return { a: a + 1, b: "pre", c: 0, d: null };
	let m2 = /^([^0-9]*)(\d*)(.*)$/.exec(rest)!;
	return { a, b: m2[1] || null, c: m2[2] ? parseInt(m2[2], 10) : 0, d: m2[3] || null };
}

/** A missing string part sorts ABOVE any string ("1.0a" < "1.0"): that is why "1.4.0-beta.2" < "1.4.0". */
function wvUpdStrCmp(x: string | null, y: string | null): number {
	if (x === y) return 0;
	if (x === null) return 1;
	if (y === null) return -1;
	return x < y ? -1 : 1;
}

/** Mozilla's version order (Services.vc.compare), for Node and for code that must not depend on Gecko:
 *  negative when a < b, 0 when equal, positive when a > b. test/update-version-order.spec.js checks it
 *  against Gecko's own. */
export function wvUpdCompare(a: string, b: string): number {
	let pa = String(a || "").split("."), pb = String(b || "").split(".");
	let n = Math.max(pa.length, pb.length);
	for (let i = 0; i < n; i++) {
		let x = wvUpdPart(pa[i]), y = wvUpdPart(pb[i]);
		if (x.a !== y.a) return x.a < y.a ? -1 : 1;
		let s = wvUpdStrCmp(x.b, y.b);
		if (s) return s;
		if (x.c !== y.c) return x.c < y.c ? -1 : 1;
		s = wvUpdStrCmp(x.d, y.d);
		if (s) return s;
	}
	return 0;
}

/** release: no suffix; beta: exactly `-beta.N`; test: anything else (-dev.N, a branch's -name.N). Same rule as
 *  scripts/update-url.mjs wvBuildKind (the build's update_url). */
export function wvUpdKind(version: string): WvUpdKind {
	let v = String(version || "");
	if (/^\d+(\.\d+)*$/.test(v)) return "release";
	if (/^\d+(\.\d+)*-beta\.\d+$/.test(v)) return "beta";
	return "test";
}

/** Does the entry's Zotero range hold this Zotero version? */
export function wvUpdFits(e: WvUpdEntry, app: string): boolean {
	let z = (e.applications && e.applications.zotero) || {};
	if (z.strict_min_version && wvUpdCompare(app, z.strict_min_version) < 0) return false;
	if (z.strict_max_version && wvUpdCompare(app, z.strict_max_version) > 0) return false;
	return true;
}

/** The add-on's entries in a manifest (update.json format); malformed entries dropped. */
export function wvUpdEntries(manifest: unknown, id: string): WvUpdEntry[] {
	try {
		let m = manifest as { addons?: Record<string, { updates?: unknown[] }> };
		let list = (m && m.addons && m.addons[id] && m.addons[id].updates) || [];
		return (Array.isArray(list) ? list : []).filter((e): e is WvUpdEntry => !!e && typeof e === "object"
			&& typeof (e as WvUpdEntry).version === "string" && typeof (e as WvUpdEntry).update_link === "string");
	}
	catch (e) {
		return [];
	}
}

/** An entry Weavero installs: the XPI of that very version on `repo`'s own release page, over https, with its
 *  hash -- what ci/flip-manifest.mjs writes (`.../releases/download/v<version>/<name>.xpi`, `sha512:<hex>`). */
export function wvUpdEntryOk(e: WvUpdEntry | null | undefined, repo: string): boolean {
	if (!e || !/^[0-9A-Za-z.-]+$/.test(e.version)) return false;
	let base = "https://github.com/" + repo + "/releases/download/v" + e.version + "/";
	let link = String(e.update_link || "");
	return link.startsWith(base) && /^[A-Za-z0-9][A-Za-z0-9._-]*\.xpi$/.test(link.slice(base.length))
		&& /^(sha256:[0-9a-f]{64}|sha512:[0-9a-f]{128})$/i.test(String(e.update_hash || ""));
}

/** The newest entry above `installed` that fits this Zotero, or null. */
export function wvUpdNewest(entries: WvUpdEntry[], installed: string, app: string): WvUpdEntry | null {
	let best: WvUpdEntry | null = null;
	for (let e of entries) {
		if (wvUpdCompare(e.version, installed) <= 0 || !wvUpdFits(e, app)) continue;
		if (!best || wvUpdCompare(e.version, best.version) > 0) best = e;
	}
	return best;
}

export interface WvUpdChoice {
	action: "none" | "install" | "offer";
	entry: WvUpdEntry | null;
	/** off: betas off; latest: nothing newer; test-build: a test build (never replaced, MJT Q6); beta: the beta
	 *  channel; release: Check Now with betas off */
	reason: "off" | "latest" | "test-build" | "beta" | "release";
}

/** What one check does (MJT 2026-12-09):
 *  - a test build is never replaced; a newer release is offered (Q6);
 *  - betas off: nothing on the hourly check (Zotero's own updater follows update.json, which never offers a lower
 *    version: no downgrade); on Check Now (`manual`) the newest release above the installed one, as the Plugins
 *    window's Check for Updates would;
 *  - betas on: the newest entry of update-beta.json above the installed version, installed when Zotero updates
 *    Weavero by itself, offered when the user turned automatic updates off for it (Q5). */
export function wvUpdChoose(o: { installed: string; beta: boolean; manual?: boolean; app: string;
	betaEntries: WvUpdEntry[]; releaseEntries: WvUpdEntry[]; autoUpdate: boolean }): WvUpdChoice {
	let releases = o.releaseEntries.filter(e => wvUpdKind(e.version) === "release");
	if (wvUpdKind(o.installed) === "test") {
		let rel = wvUpdNewest(releases, o.installed, o.app);
		return { action: rel ? "offer" : "none", entry: rel, reason: "test-build" };
	}
	let act: "install" | "offer" = o.autoUpdate ? "install" : "offer";
	if (!o.beta) {
		if (!o.manual) return { action: "none", entry: null, reason: "off" };
		let rel = wvUpdNewest(releases, o.installed, o.app);
		return rel ? { action: act, entry: rel, reason: "release" } : { action: "none", entry: null, reason: "latest" };
	}
	let e = wvUpdNewest(o.betaEntries.filter(x => wvUpdKind(x.version) !== "test"), o.installed, o.app);
	if (!e) return { action: "none", entry: null, reason: "latest" };
	return { action: act, entry: e, reason: "beta" };
}

/** The "Report a Beta Problem on GitHub" link (MJT 2026-12-09, Q3): the Beta report issue form
 *  (.github/ISSUE_TEMPLATE/beta.yml), the title prefixed "[Beta x]" -- the mention that stays even if the form
 *  is not there -- and its fields filled by id (GitHub prefills an issue form's text field from the query by
 *  its id). No `labels=`: that parameter needs label permission and gives a tester a 404; the label comes from
 *  the form's own `labels:` key. */
export function wvUpdIssueUrl(repo: string, weavero: string, zotero: string, os: string): string {
	let q = new URLSearchParams({ template: "beta.yml", title: "[Beta " + weavero + "] ", weavero, zotero, os });
	return "https://github.com/" + repo + "/issues/new?" + q.toString();
}
