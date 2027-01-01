// "Report a Problem with This Reference…" (DEC-43, MJT 2026-12-10, answers Q1-Q5): the address of
// GitHub's issue form references.yml (.github/ISSUE_TEMPLATE/), its text fields filled in by id.
// Opening the form carries these fields to GitHub in its address, before any submit; nothing is public until
// the user, who reviews and can change everything there, submits it.
// Pure: no Zotero, no window (test/unit/ref-report.unit.ts).
//
// What a report may hold (Q3, "Just include sufficient data to get the paper exactly. So DOI if there is
// one, but if no DOI, the complete metadata would probably be needed"): a work is its DOI when it has
// one, else its bibliographic metadata -- title, authors, year, publication, volume, issue, pages, URL,
// arXiv id. Never notes, tags, collections, file names or paths, nor any other library data: the
// caller hands this module a WvRefReportWork, which has no field for them.

/** A work as a report names it. Every field is plain text the caller read from the item's own
 *  bibliographic fields. */
export interface WvRefReportWork {
	doi?: string;
	title?: string;
	/** "Last, First" (or a single-field name), in the item's order. */
	creators?: string[];
	year?: string;
	publication?: string;
	volume?: string;
	issue?: string;
	pages?: string;
	url?: string;
	/** "2101.00001" or "hep-th/9901001", without the "arXiv:" prefix. */
	arxiv?: string;
}

/** The form's fields Weavero fills in (references.yml ids). `reference`: the reference as Weavero (or
 *  Zotero's citation) read it in the PDF; `linked`: the work Weavero linked it to; `paper`: the citing
 *  paper; `where`: the surface and the entry, as keywords. */
export interface WvRefReportFields {
	reference: string;
	linked: string;
	paper: string;
	where: string;
	weavero: string;
	zotero: string;
	os: string;
}

/** The longest address Weavero opens. GitHub's docs give no number, only "a URL that exceeds the server
 *  limit [returns] 414 URI Too Long" (creating-an-issue.md, "Creating an issue from a URL query"); on
 *  2026-12-10 GitHub answered a logged-out new-issue address of up to 6,822 characters (302 to its
 *  sign-in page, the query kept), 500 from 6,972 and 414 from 8,272 (measured, design page
 *  report-miss 2026-12-10). 6,000 keeps a margin of 822 under the last length that worked. */
export const WV_REF_REPORT_MAX_URL = 6000;
/** Each field's own ceiling before the whole address is measured. */
const FIELD_MAX: { [k: string]: number } = { reference: 3000, linked: 1500, paper: 1500, where: 300, weavero: 60, zotero: 60, os: 30 };
/** How short a field may get while the address is too long, in the order they are cut: the reference
 *  first (the user can copy it from the PDF), then the two works' metadata. A DOI is never cut. */
const CUT_ORDER: Array<keyof WvRefReportFields> = ["reference", "linked", "paper"];
const CUT_FLOOR = 200;
const ELLIPSIS = "…";

/** `s` as text without control characters (tab, line feed and carriage return kept), trimmed. */
function clean(s: unknown): string {
	let t = typeof s === "string" ? s : typeof s === "number" ? String(s) : "";
	let out = "";
	for (let ch of t) {
		let c = ch.charCodeAt(0);
		if ((c < 32 && c !== 9 && c !== 10 && c !== 13) || c === 127) continue;
		out += ch;
	}
	return out.trim();
}
const oneLine = (s: unknown): string => clean(s).replace(/\s+/g, " ");

/** `s` cut to `n` characters, an ellipsis at the end when cut. */
export function wvRefReportCut(s: string, n: number): string {
	if (s.length <= n) return s;
	if (n <= 1) return s.slice(0, Math.max(0, n));
	return s.slice(0, n - 1).replace(/[\uD800-\uDBFF]$/, "").replace(/\s+$/, "") + ELLIPSIS;
}

/** `s` as a link a report may carry: an http or https URL with any user name, password, query (but its
 *  "id") and fragment taken out;
 *  "" for any other scheme (a file:// path, zotero://) and for what does not parse (the master's review,
 *  2026-12-16: a file path or a credential never reaches the form). */
export function wvRefReportSafeUrl(s: unknown): string {
	let t = clean(s);
	if (!t) return "";
	let u: URL;
	try { u = new URL(t); }
	catch (e) { return ""; }
	if (u.protocol !== "http:" && u.protocol !== "https:") return "";
	u.username = "";
	u.password = "";
	// A signed or proxy link carries its token in the query or the fragment: out, but for "id", which
	// names the work (openreview.net/forum?id=...). Review of 1.4.0, 2026-12-18.
	const id = u.searchParams.get("id");
	u.search = id ? "?id=" + encodeURIComponent(id) : "";
	u.hash = "";
	return u.href;
}

/** A DOI as "10.xxxx/...", whatever form it came in (doi.org link, "doi:" prefix); "" when it is not one. */
export function wvRefReportDOI(s: unknown): string {
	let t = clean(s).replace(/^https?:\/\/(dx\.)?doi\.org\//i, "").replace(/^doi:\s*/i, "");
	return /^10\.\d{4,9}\/\S+$/.test(t) ? t : "";
}

/** A work as one line: "doi:10.x/y" when it has a DOI (and nothing else: the DOI names it exactly);
 *  else "Title. Creators (Year). Publication Volume(Issue), Pages. arXiv:id. URL" with what it has.
 *  "" when it has nothing. */
export function wvRefReportWorkText(w: WvRefReportWork | null | undefined): string {
	if (!w) return "";
	const doi = wvRefReportDOI(w.doi);
	if (doi) return "doi:" + doi;
	const parts: string[] = [];
	const title = oneLine(w.title);
	if (title) parts.push(/[.?!]$/.test(title) ? title : title + ".");
	const who = (w.creators || []).map(oneLine).filter(Boolean).join("; ");
	const year = oneLine(w.year);
	if (who || year) parts.push((who + (year ? (who ? " " : "") + "(" + year + ")" : "")) + ".");
	let pub = oneLine(w.publication);
	const vol = oneLine(w.volume), iss = oneLine(w.issue), pages = oneLine(w.pages);
	if (vol) pub += (pub ? " " : "") + vol;
	if (iss) pub += "(" + iss + ")";
	if (pages) pub += (pub ? ", " : "") + pages;
	if (pub) parts.push(pub + ".");
	const ax = oneLine(w.arxiv).replace(/^arxiv:\s*/i, "");
	if (ax) parts.push("arXiv:" + ax + ".");
	const url = wvRefReportSafeUrl(oneLine(w.url));
	if (url) parts.push(url);
	return parts.join(" ");
}

/** The issue's title: "[References] " and the start of the reference (or of the citing paper). */
export function wvRefReportTitle(f: Pick<WvRefReportFields, "reference" | "paper">): string {
	const about = oneLine(f.reference) || oneLine(f.paper);
	return "[References] " + wvRefReportCut(about, 70);
}

function query(repo: string, f: WvRefReportFields): string {
	const q = new URLSearchParams();
	q.set("template", "references.yml");
	q.set("title", wvRefReportTitle(f));
	for (const k of Object.keys(f) as Array<keyof WvRefReportFields>) if (f[k]) q.set(k, f[k]);
	return "https://github.com/" + repo + "/issues/new?" + q.toString();
}

/** The address of the pre-filled form for `repo` ("owner/name"), never longer than `max` characters:
 *  each field first held to its ceiling, then, while the address is too long, the reference, then the
 *  linked work's and the citing paper's metadata cut down (an ellipsis at the end) to 200 characters,
 *  then further; a work given by its DOI is never cut. No `labels=` (it needs label permission and gives
 *  a reporter a 404: the form's own `labels:` key labels the issue, as the beta form's link does,
 *  update-channel.ts wvUpdIssueUrl). */
export function wvRefReportUrl(repo: string, fields: WvRefReportFields, max: number = WV_REF_REPORT_MAX_URL): string {
	const f: WvRefReportFields = { reference: "", linked: "", paper: "", where: "", weavero: "", zotero: "", os: "" };
	for (const k of Object.keys(f) as Array<keyof WvRefReportFields>) {
		const v = k === "reference" ? clean(fields[k]).replace(/[ \t]+/g, " ") : oneLine(fields[k]);
		f[k] = wvRefReportCut(v, FIELD_MAX[k]);
	}
	const cuttable = (k: keyof WvRefReportFields) => !(k !== "reference" && f[k].startsWith("doi:10."));
	for (const floor of [CUT_FLOOR, 0]) {
		for (const k of CUT_ORDER) {
			let url = query(repo, f);
			if (url.length <= max) return url;
			if (!cuttable(k) || f[k].length <= floor) continue;
			// An encoded character takes 1 to 9 characters of the address: cut by the measured excess,
			// then step down until it fits or the floor is reached.
			const whole = f[k], each = Math.max(1, new URLSearchParams({ k: whole }).toString().length / whole.length);
			let n = Math.max(floor, whole.length - Math.ceil((url.length - max) / each));
			f[k] = wvRefReportCut(whole, n);
			while (query(repo, f).length > max && n > floor) {
				n = Math.max(floor, n - Math.max(8, Math.ceil((query(repo, f).length - max) / Math.max(3, each))));
				f[k] = wvRefReportCut(whole, n);
			}
		}
	}
	return query(repo, f);
}
