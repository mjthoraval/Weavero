import { expect } from "chai";
import { wvArRead, wvAuthorRefs } from "../../src/lib/author-refs";

const REFS = [
    "Lostrel, D., 2008. Films of oil in jars. J. Jars 62, 549.",
    "Orvan, K., Lostrel, D., Tamfin, M., 2007. Drops in jars. J. Jars 70, 21.",
    "Lostrel, E.D., 1959. Tests of jars. Oslo.",
    "Lostrel, 2004. Notes on jars. Oslo.",
    "Tamfin, M., et al., 2011. Many jars. J. Jars 8, 1.",
    "Dana Lostrel and Kim Orvan. 2012. Small jars. J. Jars 9, 2.",
    "Tamfin, M., Orvan, K., 2013. Rims, after Lostrel, D. J. Jars 10, 3.",
];
const by = (last: string, first: string, texts = REFS) => { const r = wvAuthorRefs(wvArRead(texts), { last, first }), t = (h: { ref: number; from: number; to: number }) => [h.ref, texts[h.ref].slice(h.from, h.to)]; return { hits: r.hits.map(t), maybe: r.maybe.map(t), cut: r.cut }; };

describe("author-refs: the paper's references by one name (authorcard361)", function () {
    it("co-author places too, initials or the first name in full; other initials are another person; a title's name is none", function () {
        expect(by("Lostrel", "Dana")).to.deep.equal({ hits: [[0, "Lostrel, D."], [1, "Lostrel, D."], [5, "Dana Lostrel"]], maybe: [[3, "Lostrel"]], cut: 1 });
    });
    it("the name nowhere: only what is cut is counted", function () {
        expect(by("Quenoe", "Ada")).to.deep.equal({ hits: [], maybe: [], cut: 1 });
        expect(by("Quenoe", "Ada", [])).to.deep.equal({ hits: [], maybe: [], cut: 0 });
    });
    it("a name found before \"et al.\" is not counted as hidden", function () {
        expect(by("Tamfin", "Mira")).to.deep.equal({ hits: [[1, "Tamfin, M."], [4, "Tamfin, M."], [6, "Tamfin, M."]], maybe: [], cut: 0 });
    });
    it("two authors of one last name in one reference: the one that fits", function () {
        expect(by("Lostrel", "Dana", ["Lostrel, B., Lostrel, D., 2010. Twins of jars. J. Jars 1, 2."]).hits).to.deep.equal([[0, "Lostrel, D."]]);
    });
});

describe("lib/author-refs -- an accent the text sets apart from its letter", () => {
    it("the names behind it are read, each at its place in the text as printed", () => {
        const t = "Lostrel, D., C\u030c ufar, K., O \u0308zurt, M., Quenoe, F., 2015. Drops in jars. J. Test 1.";
        const r = wvAuthorRefs(wvArRead([t]), { last: "Quenoe", first: "Fanny" });
        expect(r.hits.map((h) => t.slice(h.from, h.to))).to.deep.equal(["Quenoe, F."]);
        const c = wvAuthorRefs(wvArRead([t]), { last: "Čufar", first: "Kaja" });
        expect(c.hits.map((h) => t.slice(h.from, h.to))).to.deep.equal(["C\u030c ufar, K."]);
        const z = "Lostrel, D., C\u02c7 ufar, K., Quenoe \u00c9 and Berk, M., 2015. Drops.";
        expect(wvAuthorRefs(wvArRead([z]), { last: "Čufar", first: "Kaja" }).hits.map((h) => z.slice(h.from, h.to)), "a sign of its own").to.deep.equal(["C\u02c7 ufar, K."]);
    });
});

describe("lib/author-refs -- a name printed where no author was read is counted, never listed", () => {
    const other = (last: string, first: string, texts: string[]) => { const r = wvAuthorRefs(wvArRead(texts), { last, first }, texts); return [r.hits.length + r.maybe.length, r.unread]; };
    it("the reading stopped before it, or took it for another name", () => {
        expect(other("Goodrel", "John W.", ["John W. Goodrel, \u201cHigh jars of glass,\u201d J. Jars 12, 3 (1994)."])).to.deep.equal([0, 1]);
        expect(other("Tamfin", "Mira", ["Lostrel, D. (1958/ Orig. 1923) Jars; in Tamfin, M. (ed.) Films. Oslo."])).to.deep.equal([0, 1]);
        expect(other("van der Berk", "Mira", ["Jars and films, by M. van der Berk and others, Oslo 1999."])).to.deep.equal([0, 1]);
        expect(other("Lostrel", "Dana", ["Jars of glass, Dana Lostrel, Oslo 1999.", "Slow jars. Lostrel DM, Oslo 1999."])).to.deep.equal([0, 2]);
    });
    it("not the last name alone, a thing called by it, other initials, or a name in small letters", () => {
        for (const t of ["Orvan, K., 2001. The Lostrel cone in jars. J. Jars 1, 2.", "Orvan, K., 2001. Jars after B. D. Lostrel. J. Jars 1, 2.", "Orvan, K., 2001. Lostrel Drops in jars. J. Jars 1, 2.", "Orvan, K., 2001. The jars of Lostrel, a study. J. Jars 1, 2.", "Orvan, K., 2001. On d. lostrel jars. J. Jars 1, 2."])
            expect(other("Lostrel", "Dana", [t]), t).to.deep.equal([0, 0]);
        expect(other("Lostrel", "F.", ["Orvan, K., 2001. From Lostrel jars to films. J. Jars 1, 2."]), "initials in the library: a word is no first name").to.deep.equal([0, 0]);
    });
    it("a reference listed, or counted for its \"et al.\", is not counted again", () => {
        expect(other("Lostrel", "Dana", ["Lostrel, D., 2001. The jars of D. Lostrel. J. Jars 1, 2."])).to.deep.equal([1, 0]);
        const t = ["Orvan, K., et al., 2001. The jars of D. Lostrel. J. Jars 1, 2."], r = wvAuthorRefs(wvArRead(t), { last: "Lostrel", first: "Dana" }, t);
        expect([r.cut, r.unread]).to.deep.equal([1, 0]);
    });
    it("tied initials, a name with its \"'s\", a first name that begins with an initial", () => {
        expect(other("Tamfin", "Jean-Paul", ["Orvan, K., 2001. Jars. In: J.-P. Tamfin (Ed.), Films. Oslo."])).to.deep.equal([0, 1]);
        expect(other("Tamfin", "Y. X.", ["Jars of glass, by several: Tamfin, Y.-P., Oslo 2001."]), "Y.-P. is not Y. X.").to.deep.equal([0, 0]);
        expect(other("Lostrel", "Dana", ["Orvan, K., 2001. D. Lostrel\u2019s jars. J. Jars 1, 2."])).to.deep.equal([0, 1]);
        expect(other("Lostrel", "G. Ian", ["Orvan, K., 2001. Growing Lostrel bubbles. J. Jars 1, 2."])).to.deep.equal([0, 0]);
        expect(other("Lostrel", "G. Ian", ["Orvan, K., 2001. Jars after G. I. Lostrel. J. Jars 1, 2."])).to.deep.equal([0, 1]);
    });
    it("a Chinese name", () => {
        expect(other("\u674e", "\u660e\u534e", ["\u6db2\u6ef4\u7684\u7814\u7a76\uff1a\u7eaa\u5ff5\u674e\u660e\u534e\u6559\u6388. \u5317\u4eac, 2001."])).to.deep.equal([0, 1]);
    });
});
