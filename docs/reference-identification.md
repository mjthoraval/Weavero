# Reference identification: where Weavero fills in for Zotero

Zotero 11 reads a PDF's structure: its in-text citations and its reference list. With that,
it shows a reference's text when you rest the pointer on a citation. On some PDFs it finds
neither, and Weavero then reads the reference list itself so its References features still
work there.

This page records those cases publicly, with the papers they come from, so that anyone, Zotero's
developers included, can check them and reuse whatever is useful. Each case says what Zotero
finds, what Weavero does instead, and when Weavero's rule can retire.

## How the cases are checked

- **The papers are real published articles** (DOIs below), from the maintainer's library.
- **At every new Zotero beta or release**, each case is checked again with that version: the
  reference entries Zotero's structure data marks as references, and the in-text citations the
  reader finds on the pages. The result goes in the case's log.
- **When Zotero handles a case itself,** Weavero's rule for it is reviewed. It retires if it
  no longer adds anything, or it is narrowed to what Zotero still misses.

## Cases

| Case | What Zotero misses | Weavero's rule | Status |
|---|---|---|---|
| [R1](#r1-a-numbered-reference-list-that-zotero-does-not-mark) | a numbered reference list | reads the list itself | in development (1.2.1) |
| [R2](#r2-no-in-text-citations-a-picture-of-the-page-instead-of-the-reference) | the in-text citations, so a picture of the page is shown | the reference's text from its own list | in development (1.2.1) |
| [R3](#r3-in-text-citations-and-figure-references-zotero-misses-or-misreads) | some in-text citations, false ones in mathematics, and figure / equation / section references | finds them in the page text and adds them to the page | in development (1.3.0) |

### R1: a numbered reference list that Zotero does not mark

**What Zotero finds.** In these papers' structure data, no entry of the reference list is marked as
a reference (Zotero 11.0-beta.4, PDF processor version 15, Windows; checked 2026-11-20).

| Paper | DOI | Weavero reads |
|---|---|---|
| Baggaley, Laurie & Barenghi 2012, "Vortex-Density Fluctuations, Energy Spectra, and Vortical Regions in Superfluid Turbulence", *Physical Review Letters* 109, 205304 | [10.1103/PhysRevLett.109.205304](https://doi.org/10.1103/PhysRevLett.109.205304) | 29 entries |
| Tsai, Hendrix, Dijkstra, Shui et al. 2011, "Microscopic structure influencing macroscopic splash at high Weber number", *Soft Matter* 7, 11325 | [10.1039/c1sm05801k](https://doi.org/10.1039/c1sm05801k) | 26 entries |
| Backhaus, Turitsyn & Ecke 2011, "Convective Instability and Mass Transport of Diffusion Layers in a Hele-Shaw Geometry", *Physical Review Letters* 106, 104501 | [10.1103/PhysRevLett.106.104501](https://doi.org/10.1103/PhysRevLett.106.104501) | 21 entries |

**Weavero's rule.** When Zotero marks no reference, Weavero looks in the same structure data for a
numbered list, labelled "[1]", "1.", "(1)" or with superscript numbers, after the paper's own
title, and reads its entries with their positions on the page
([src/lib/ref-list.ts](../src/lib/ref-list.ts), `wvRefList`). A paper with no list that cites in
footnotes has them read from its page footers.

**Retire when.** Zotero marks these reference lists itself, and Weavero's own reading finds
nothing more on the other cases.

**Log.**
- 2026-11-20, Zotero 11.0-beta.4 (PDF processor v15): 0 references marked by Zotero in each of the
  three papers; Weavero reads 29, 26 and 21 entries.

### R2: no in-text citations, a picture of the page instead of the reference

**What Zotero finds.** In Baggaley et al. 2012 and Backhaus et al. 2011, Zotero 11 recognises no
in-text citation (11.0-beta.4, PDF processor v15, Windows; checked 2026-11-20). Each citation
number there is the PDF's own link to the reference list, with a link of Zotero's text matcher
over the same number. Resting the pointer on it shows Zotero's link preview, a picture of the
reference-list page, where Zotero shows the reference's text for the citations it recognises. In
Tsai et al. 2011 the citations are superscript numbers with no link at all: the reader shows
nothing on them, and this case does not cover them. Zotero 10.0.8 recognises the citations of
the two Physical Review Letters papers itself.

**Weavero's rule.** When the reader is about to show the preview of a PDF link that none of
Zotero's citations covers, Weavero looks at where the link goes. If it lands on an entry of the
list Weavero reads (R1), the reader shows that entry's text in its own citation popup instead of
the picture. In a numbered list the entry is the one carrying the link's number, among the
entries just below the destination. A link that is not a number in a numbered list (a footnote
mark, "Fig. 1", "1(d)"), or whose destination is not close to an entry, keeps its picture. A
link that is one number of a citation group lists the whole group, as Zotero's own popup does:
Backhaus et al. 2011 links the "4" and the "9" of "[4–9]" separately, and either one shows
entries 4 to 9. A number beside the link joins the group only when a link of the page covers
it too. A click on the link still goes where the PDF's link goes. The rule acts link by link, only where
Zotero has nothing, so it steps aside on its own once Zotero recognises the citations
([src/modules/refs-cards.ts](../src/modules/refs-cards.ts), `wvRefsCardEntryFor`,
`_wvRefsCardSwap`; the destination rules are shared with R3 in
[src/lib/ref-dest.ts](../src/lib/ref-dest.ts)).

Since R3, a citation Weavero finds in the page text is a citation of the page itself, and a PDF
link inside it is dropped from the page, as one inside Zotero's own citations is: R2 then has
nothing to act on there. R2 still acts on the links R3 does not cover (a number R3 cannot tie to
an entry, a page whose structure data has not arrived yet, Zotero 10).

**How it is checked.** On each paper, every link whose text is a number is hovered: the popup
must show the entry with that number, never another, and links that are not citations keep their
picture. In the test suite: [test/refs-cards.spec.js](../test/refs-cards.spec.js), a PDF built
for the test whose numbered citations are plain links, on Zotero 11 beta and 10.0.8.

**Retire when.** Zotero shows its own reference text for these papers' citations.

**Log.**
- 2026-11-20, Zotero 11.0-beta.4 (PDF processor v15): no citation found by the reader on the first
  pages of the three papers. The citation links of Baggaley et al. and Backhaus et al. show the
  page picture; Tsai et al.'s citations carry no link.
- 2026-11-20, Zotero 11.0-beta.4, Weavero 1.2.1-refscard.5 (counted per link, the PDF's links and
  Zotero's text-matcher links over the same numbers): Baggaley et al. 2012, 98 of the 114 links
  whose text is a number show the entry with that number and none shows another; the other 16 go
  to figures and equations and keep their picture. Backhaus et al. 2011, 66 of 79, none wrong; the
  other 13 go to figures. No card on any of the 56 other links (footnote marks, "Fig. 1", "1(d)").
- 2026-11-20, Zotero 11.0-beta.4, Weavero 1.2.1-dev.51 (groups): Backhaus et al. 2011, pages 1 to
  3, every link of "[4–9]" lists entries 4 to 9, of "[12,13]" entries 12 and 13, of "[15,16]"
  entries 15 and 16; the single citations list their one entry.
  Tsai et al. 2011: no link under its citations, nothing to act on. Zotero 10.0.8 has its own
  citations in both papers, and the rule does not act there.

### R3: in-text citations and figure references Zotero misses or misreads

**What Zotero finds.** On the pages below, Zotero 11 (11.0-beta.7; checked 2026-12-04 on open
readers) recognises some in-text citations and not others, takes characters of a formula for
numbered citations, and gives figure, equation and section references at most the PDF's own link
on their number.

| Paper | What Zotero misses or misreads |
|---|---|
| Billingham & King 2005, *J. Fluid Mech.* 533, 193-221 (author-year, no links) | page 2: no citation; "Keller & / Miksis (1983)" (a line break after "&"), the long run "Lawrie (1990), Lawrie & King (1991), ...", "(Duchemin, Eggers & Josserand 2003)" |
| Billingham 2005, *SIAM J. Appl. Math.* 66(2), 510-532 (numbered "[n]") | page 1: three citations, all false -- "2/" (the exponent of t^{2/3}), "t1", "/2" -- and every real "[1]" to "[8]" missed |
| Beilharz et al. 2015, *J. Fluid Mech.* 779, 87-115 (links on the years) | page 1: "(Thoroddsen, Etoh & Takehara 2003; Liow & Cole 2007)" |
| Bartolo, Josserand & Bonn 2006, *Phys. Rev. Lett.* 96, 124501 (numbered) | page 1: "[1]", "[2]", "[3]" |
| Jian, Deng & Thoraval 2020, *J. Fluid Mech.* 899, A7 (links on the years) | page 2: the four citations whose names are not linked, two across a line break |
| Zhang, Thoraval, Thoroddsen & Taborek 2015, *J. Fluid Mech.* 782, 209-239 | page 210: "(Williams 1973)", "Yarin 2006)", "(deMello 2006)", "(Thoroddsen, Etoh & Takehara 2008)", "(Hopper 1993;"; page 215: "Figure 4(a)", "figures 2 and 4b", "Figure 3(b)", "§5.2" with only the number linked |
| Thoraval, Takehara, Etoh & Thoroddsen 2013, *J. Fluid Mech.* 724, 234-258 | page 234: 7 of 11 citations, the years blue but not links |

**Weavero's rule.** On a page that has Zotero's structure data, with References on, Weavero reads
the page's text against the paper's reference list (the list Zotero marks, or the one Weavero
reads, R1) and adds to the page what Zotero misses
([src/lib/cite-find.ts](../src/lib/cite-find.ts), `wvCfMatchPage`;
[src/modules/cite-zones.ts](../src/modules/cite-zones.ts), `_wvCzBuild`):

- a numbered citation ("[2]", "[3, 5-7]", a superscript number in the body text) whose numbers
  are entries of the list, never a number inside a formula, an exponent or an index;
- an author-year citation whose authors and year are an entry's, across a line break too;
- the same in the text beside the body -- a figure's caption, a table and its notes -- read by itself,
  and only where no link of Zotero's stands: a raised number there only after a word, a name or a year
  (`asideReadings`; [test/unit/cite-aside.unit.ts](../test/unit/cite-aside.unit.ts),
  [test/cite-caption.spec.js](../test/cite-caption.spec.js));
- a citation of Zotero's that is not one (an exponent, a variable's index) is hidden from the page;
- a candidate that crosses one of Zotero's citations is left out, and Zotero's is kept;
- except where Zotero links the year alone and to a work the names before it are plainly not
  ("Orbel et al. 2015" sent to another author's work of 2015, or to Orbel's own thesis): Weavero's
  link takes its place, on the names and the year. In doubt Zotero's stays
  ([src/lib/cite-year.ts](../src/lib/cite-year.ts), [test/unit/cite-year.unit.ts](../test/unit/cite-year.unit.ts));
- "Figure 4(a)", "Eq. (2)", "§5.2" with the PDF's link on the number only: the link is stretched
  over the whole reference; with no link at all, Weavero points the reference at what it finds
  in the paper: a caption starting a line ("Figure 3.", "FIG. 3.", "Table 1"), an equation's
  number at a line's end, a numbered section of the reader's outline -- exactly one, or nothing.

What Weavero adds has Zotero's own shape: the hover shows Zotero's citation popup with the
entry's text, and a click goes to the entry, as with Zotero's citations. Each area covers the
whole citation, one per line, as Zotero's do; a PDF link inside it is dropped (R2 above).

**How it is checked.** In the test suite: [test/unit/cite-find.unit.ts](../test/unit/cite-find.unit.ts)
(the matcher, on character streams with the cases' own strings) and
[test/cite-find.spec.js](../test/cite-find.spec.js) (the reader's page data, the popup, the
click, the timing of the additions), on Zotero 11 beta. On each paper above, the missed citations
are hovered and clicked: each shows its entry and goes to it, and no area is added on a formula.

**Retire when.** Zotero finds these citations and references itself, and its false ones in
formulas are gone: each kind of addition is then reviewed on the papers above.

**Log.**
- 2026-12-04, Zotero 11.0-beta.7: the misses and false citations listed above, read on the open
  readers.
