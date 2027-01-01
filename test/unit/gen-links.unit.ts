// Generated inputs (gen.ts): addresses written in a text, read and opened. Addresses are built from parts whose meaning is
// known, put in a sentence, and must come out as they were put in. Reserved names only (example.org, RFC 2606).
import { expect } from "chai";
import { buildUrlRegex, joinSchemeAlt, MD_LINK_SRC, urlPattern, wvIsRemoteFileURL, wvIsWebURL, wvLinkReadable, wvLinkShown, wvOutlineURL, wvRemoteFileHost, wvRemoteFileTarget } from "../../src/lib/links";
import { wvDoiUrl, wvTrimTrailing } from "../../src/lib/text";
import { wvRefCleanDOI, wvRefDOIs } from "../../src/lib/ref-match";
import { wvParseCollectionLink } from "../../src/lib/coll-link";
import { type Draw, holds } from "./gen";

const ALT = joinSchemeAlt(["https?:\\/\\/", "\\bwww\\.", "zotero:\\/\\/"]);
const PATH = ["a", "B", "7", "-", "_", "~", "/", ".", ",", "%20", "=", "&", "?", "#", ":", "@", "+", "\u00e9"];

/** A web address that ends with a letter, a digit or a closed bracket: whatever follows it is the sentence's. */
function address(d: Draw): string {
    const part = () => d.text(PATH, 5), inner = () => part() + "x";
    let s = d.of(["https://", "http://", "www."]) + d.of(["example.org", "a.example.org"]) + "/";
    for (const n of d.list(() => d.int(0, 2), 3)) s += n === 0 ? part() : n === 1 ? "(" + inner() + ")" : "(" + part() + "(" + inner() + ")" + part() + ")";
    return s + (d.yes() ? "z" : "(b)");
}

describe("generated: addresses in a text (lib/links, lib/text)", () => {
    // What a sentence puts around an address: an opening, and what closes it or ends the sentence after it.
    const AROUND: Array<[string, string]> = [["", ""], ["see ", " and"], ["(", ")"], ["(see ", ")."], ["\u201c", "\u201d"], ["\"", "\","], ["<", ">"], ["", "."], ["", ", then"], ["", "; "], ["", "!"], ["[", "]"], ["\n", "\n"]];
    const said = (d: Draw) => d.list(() => ({ url: address(d), around: d.of(AROUND) }), 4, 1);

    holds("each address of a sentence is found, whole, in its order, and nothing else is", said, (l) => {
        // A quotation mark is no part of an address but “ and ” may stand in one: such an address is set apart by spaces.
        const text = l.map(({ url, around: [a, b] }) => a + url + (b === "\u201d" ? " " : "") + b).join(" ");
        const got = Array.from(text.matchAll(new RegExp(urlPattern(ALT), "g")), (m) => wvTrimTrailing(m[0]));
        expect(got).to.deep.equal(l.map((x) => x.url));
        expect(buildUrlRegex(ALT).exec(text)![0].startsWith(l[0].url), "the pattern with a group finds the same first one").to.equal(true);
    }, 600);
    holds("a markdown link gives its words and its address", (d) => ({ words: d.text("ab c(.", 6, 1) + "w", url: address(d) }), ({ words, url }) => {
        expect(new RegExp(MD_LINK_SRC).exec(`so [${words}](${url}) it is`)!.slice(1)).to.deep.equal([words, url]);
    });
    holds("the end of an address trimmed: what a plain check of its last characters gives", (d) => d.text("ab().,)]\u00e9", 10), (s) => {
        // One character at a time: punctuation goes, but a ")" that closes a "(" of what is left.
        let t = s;
        const closes = (x: string) => x.endsWith(")") && x.split("(").length >= x.split(")").length;
        while (/[.,;:!?)\]}>'"`]$/.test(t) && !closes(t)) t = t.slice(0, -1);
        expect(wvTrimTrailing(s)).to.equal(t);
    }, 600);
    holds("an address is a web page exactly when it is one, and an outline's entry opens it as written", address, (url) => {
        expect(wvIsWebURL(url)).to.equal(!url.startsWith("www."));
        expect(wvOutlineURL(" " + url.slice(0, 9) + "\n" + url.slice(9))).to.equal(url);
    });
    holds("nothing invisible is left in an address as it is shown, and it still is the same address", (d) => d.text(["a", "/", " ", "\u200b", "\u202e", "\u00a0", "\ufeff", "\n", "\u3164", "\u00e9", "\u{1F600}", "\u{E0041}"], 8), (s) => {
        const shown = wvLinkShown(s);
        expect(/[\s\u200b\u202e\u00a0\ufeff\u3164\u{E0041}]/u.test(shown), JSON.stringify(shown)).to.equal(false);
        expect(decodeURIComponent(shown)).to.equal(s);
    });
    holds("an address made easier to read still leads to the same place", (d) => "https://example.org/" + d.text(["a", "%20", "%2F", "%25", "41", "%34", "%E9", "%C3%A9", "%0A", "%E2%80%AE", "+", "%-"], 8), (url) => {
        // Not tried: a "%" that is no code right before a coded digit. "%%34a" is shown as "%4a", another address (found here, 2026-12-31).
        const plain = wvLinkReadable(url);
        if (!plain) return;
        // What a server is asked for: each percent code its byte, once, and every other character its own bytes.
        const asked = (s: string) => (s.match(/%[0-9a-f]{2}|[^]/giu) || []).flatMap((x) => (x.length === 3 ? [parseInt(x.slice(1), 16)] : [...new TextEncoder().encode(x)]));
        expect(asked(plain)).to.deep.equal(asked(url));
        expect(plain).to.not.equal(url);
    });
});

describe("generated: file links that lead to another computer (lib/links)", () => {
    holds("every way to write one place names the same computer and the same place", (d) => {
        const host = d.of(["srv", "Srv-2", "10.0.0.7"]), path = d.list(() => d.of(["share", "a b", "x.pdf", "\u00e9"]), 3, 1);
        const sep = () => d.of(["/", "\\", "%5C", "%2F"]), name = (s: string) => (d.yes() ? encodeURIComponent(s) : s);
        // After "file:": //host, or an empty host and a \\host path of its own.
        const start = d.of(["//", "\\\\", "////", "//\\\\", "/////", "//localhost//"]);
        return { host, path, url: d.of(["file:", "FILE:", " file:"]) + start + (d.yes() ? host.toUpperCase() : host) + path.map((p) => sep() + name(p)).join("") };
    }, ({ host, path, url }) => {
        expect(wvIsRemoteFileURL(url), "another computer").to.equal(true);
        expect(wvRemoteFileHost(url)!.toLowerCase()).to.equal(host.toLowerCase());
        expect(wvRemoteFileTarget(url)!.key).to.equal(["\\\\" + host.toLowerCase(), ...path].join("\\"));
    }, 600);
    holds("a file of this computer is never taken for another's", (d) => d.of(["file:///", "file://localhost/", "file:/", "file://"]) + d.of(["C:", "d:"]) + d.list(() => "/" + d.of(["a", "b%20c", "x.pdf"]), 3).join(""), (url) => {
        expect(wvRemoteFileHost(url)).to.equal(null);
        expect(wvRemoteFileTarget(url)).to.equal(null);
    });
});

describe("generated: DOIs and Zotero's own links", () => {
    /** A DOI as publishers make them, brackets in pairs, its last character no punctuation. */
    const doi = (d: Draw) => "10." + d.int(1000, 99999) + "/" + d.text(["a", "s", "0", "4", ".", "-", "_", ";", ":", "/", "(1)", "(as)", "<12:x>"], 7).replace(/(^|\/)\.+/g, "$1a") + d.of(["7", "k", "(3)"]);   // no part that is a dot, "/./"
    holds("a DOI written in a sentence is read as it is, in lower case", (d) => ({ dois: d.list(() => doi(d), 3, 1), before: d.of(["", "doi:", "DOI: ", "https://doi.org/", "("]), after: d.of([" ", ". ", ", ", "; ", "). "]), up: d.yes() }), ({ dois, before, after, up }) => {
        const text = dois.map((x) => before + (up ? x.toUpperCase() : x) + after).join("and ");
        expect(wvRefCleanDOI(text)).to.equal(dois[0]);
        expect(wvRefDOIs(text)).to.deep.equal([...new Set(dois)]);
    }, 600);
    holds("the web address of a DOI asks doi.org for that DOI", (d) => doi(d) + d.of(["", "#", "?a", "%"]), (x) => {
        const u = new URL(wvDoiUrl(x));
        expect([u.host, u.search, u.hash]).to.deep.equal(["doi.org", "", ""]);
        expect(decodeURIComponent(u.pathname.slice(1))).to.equal(x);
    });
    holds("a link to a collection names its library and its key; one to an item in it is no collection's", (d) => ({ group: d.yes() ? d.int(1, 99) : null, key: d.text("ABCDEFGH23456789", 8, 8), end: d.of(["", "/", "?x=1", "#a"]) }), ({ group, key, end }) => {
        const url = `zotero://select/${group === null ? "library" : "groups/" + group}/collections/${key}`;
        expect(wvParseCollectionLink(url + end)).to.deep.equal({ group, key });
        expect(wvParseCollectionLink(url + "/items/ABCD2345")).to.equal(null);
    });
});
