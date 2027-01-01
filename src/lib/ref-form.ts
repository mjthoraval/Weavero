// A printed reference read whole: who, how many, when, the title, the journal and where in it, so that a row can say it in the words and the
// colors of a paper of the library (MJT 2026-12-27, "Why use different formattinf for papers in my library or not?"; "Only show the data that
// you are sure of"). All or nothing: every character of the entry has its place in the reading, and one place alone can part the title from the
// journal; else null, and the row keeps the printed text (modules/ref-line.ts). For what is shown only: no look-up, no "Add" and no matching
// goes by it. Pure.

import { wvRefFullNames, wvRefFullSecondUnsure } from "./ref-full-names";
import { wvRefWhere } from "./ref-line";
import type { WvRefWhere } from "./ref-line";
import { wvRefPeopleNames } from "./ref-people";
import { wvRefPrintedWhere, WV_REF_LONG } from "./ref-printed";
import { wvRefShown } from "./ref-shown";
import { wvRefWebBare } from "./ref-web";
import { WHITE_CHARS, wvTrimTrailing } from "./text";

/** `names`: the surnames, three at most, the first three times for "et al."; `year` as printed, with its
 *  letter ("2017b"). */
export interface WvRefForm { names: string[]; year: string; title: string; where: WvRefWhere }

const DASH = "\\s*[-\\u2010-\\u2015\\u2212]+\\s*", PAGE = "[A-Za-z]{0,2}\\d[\\dA-Za-z]{0,11}(?:\\.\\d{1,3})?";
const VOLUME = "(?:(?:[Vv]ol(?:ume)?\\.?|[Vv]\\.)\\s*)?(\\d{1,4}(?:[\\u2013-]\\d{1,4})?)";
const ISSUE = "(?:\\s*\\(([A-Z]?\\d{1,4}(?:\\s*[-\\u2010-\\u2014/]\\s*\\d{1,4})?)\\)|,?\\s*(?:[Nn]o|[Nn]r|[Nn](?=\\.)|[Ii]ssue|[Ii]ss)\\.?\\s*(\\d{1,4}(?:\\s*[-\\u2010-\\u2014/]\\s*\\d{1,4})?))?";
const PAGES = "(?:(?:pp?\\.|pages?|[Aa]rt(?:icle|\\.)?(?:\\s*(?:[Nn]o\\.?|ID))?|[Aa]rticle number)\\s*)?(" + PAGE + "(?:" + DASH + PAGE + ")?)";
const MONTH = "(?:\\s(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\\p{L}*\\.?(?:\\s*\\d{1,2})?)?";

/** The first words of journals' names, whole and shortened. */
const HEADS = new Set(("Abh Accounts Acc Acta ACS Adv Advances Aerosol AIAA AIChE AIP Am Amer American Anal Analyst Anat Angew Angewandte Ann Annalen Annales Annals Annu Annual Antimicrob Appl Applied Aquat Arch Archives Arthritis arXiv Astron "
    + "Astronomy Astrophys Atmos Atmospheric Aust Austral Behav Behavioral Ber Berichte Biochem Biochemical Biochemistry Biochim Bioinformatics Biol Biological Biomaterials Biomech Biometrika Biomicrofluidics Biophys Biophysical Biotechnol Blood BMC BMJ Boundary-Layer Br Brit British Build Building Bull "
    + "Bulletin Can Canadian Cancer Carbon Cell Chaos Chem Chemical Chemosphere Child Chin Chinese Circ Circulation Clim Climate Clin Clinical Coast Coastal Cogn Cognition Cognitive Cold Colloid Colloids Combust Combustion Comm Commun Communications Comp Compos Composites Comptes Comput Computational Computer Computers "
    + "B. C. Contemp Contemporary Cryst Crystal Cryosphere Curr Current Deep-Sea Dev Developmental Diabetes Dokl Earth Ecol Ecology Econ Econometrica Economic Economics Electrochim Endocr Endocrinology Energy Eng Engineering Environ Environmental Epidemiology Epilepsia Ergonomics Eur European Europhys Evolution Exp Experimental Experiments "
    + "Faraday FASEB FEBS Flow Fluid Found Front Frontiers Gastroenterology Gen Genes Genetics Genome Geochim Geochimica Geol Geological Geology Geophys Geophysical Geophysics Geotech Global Gut Health Heart Heat Hum Human Hydrol Hydrological Hypertension IBM Icarus IEEE IMA Immunity Ind Indian Indiana Industrial Inf Information Infect Infection "
    + "Inorg Int Interface Intern International Inverse Invent Inventiones Isr Israel IZA J JAMA Japan Japanese Jpn Journal Kidney Kolloid Lab Lancet Langmuir Language Lett Letters Limnol Lingua Linguistic Linguistics Lithos Macromol Macromolecular Macromolecules Mar Marine Mat Mater Materials Math Mathematical Mathematics Mathematische Matter Meas Measurement Mech Mechanics Mechanika Med "
    + "Medical Medicine Mem Mémoires Metall Meteor Meteorol Meteorological Metrologia Micro Microbiol Microchim Microelectron Microfluidics Microvasc Mol Molecular Monatsh Mon Monthly MRS N Nano Nanoscale Nanotechnology Nat Natl Nature Naturwissenschaften Neural Neuroimage NeuroImage Neurology Neuron Neurosci Neuroscience New Nonlinear Nonlinearity Notices Nouv Nucl Nuclear Nucleic Numer Numerische Nutr "
    + "Ocean Oceanogr Oecologia Opt Optical Optics Org Organic Paediatr Pain Particle Pediatr Pediatrics Personality Pharm Philos Philosophical Philosophy Phil Phys Physica Physical Physics Physik Physiol Physiological Physiology Planet Plant PLoS PLOS PloS PNAS Poggendorff Pogg Pol Polar Political Polym Polymer Population Powder Prikl Proc Proceedings "
    + "Prog Progr Progress Protein Psychiatry Psychol Psychological Psychology Psychometrika Public Publ Publications Q Quart Quarterly Quaternary Radiology Radiocarbon Rapid Remote Rend Renew Rep Reports Report Res Research Rev Review Reviews Revue Rheol Rheologica RNA Robot Royal RSC Russ Russian SIAM Scand Schizophrenia Sci Science Scientific Scr Scripta Sediment Sedimentology Semin Sensors Separation Ship Sleep "
    + "Small Smart Soc Social Sociological Soft Softw Soil Sol Solar Solid Sov Soviet Spectrochim Stat Statistical Statistics Stroke Struct Studies Stud Studia Surf Surface Surv Swiss Synth Talanta Tectonics Tectonophysics Tellus Theor Theoretical Theory Therm Thermochim Thin Tissue Trans Transactions Transp Transport Trends Tribol Turbul Ultramicroscopy Ultrason Ultrasonics Ultrasound Urban USSR Vaccine Vestn Vib Virology Vision Vistas "
    + "Water Wave Wear Weather WIREs World Z Zeitschrift Zh Zhurnal").split(" "));
/** Words that journals' names shorten: a title does not end with one, "..., Differential Geom" before "Appl. 24". */
const SHORTENED = new Set(("Abh Acad Acc Adv Am Amer Anal Anat Angew Ann Annu Antimicrob Appl Aquat Arch Astron Astrophys Atmos Aust Austral Behav Ber Biochem Biochim Biol Biomech Biophys Biotechnol Br Brit Bull Can Cem Chem Chim Chin Circ Clim Clin Cogn Combust Comm Commun Comp Compos Comput Contemp Cosmochim Cryst Curr Dev Differ Disc Discuss Dokl Dyn "
    + "Ecol Econ Educ Electrochim Electron Endocr Eng Engng Engrg Entomol Environ Eur Europhys Evol Exp Exper Expl Explor Ferroelectr Fiz Fortschr Fundam Gen Geochem Geochim Geogr Geol Geom Geomorphol Geophys Geosci Geotech Ges Helv Hist Hum Hydrol Hydraul Immunol Ind Indag Indust Inf Infect Inform Inorg Inst Instrum Int Interdiscip Intern Internat Invent Isr Jpn "
    + "Kolloidn Lett Limnol Ling Macromol Magn Mag Mar Mat Mater Math Meas Mech Med Mem Metall Meteor Meteorol Meth Microbiol Microchim Mol Monatsh Mon Nachr Nat Natl Naturforsch Neurol Neurosci Nouv Nucl Numer Nutr Oceanogr Oceanol Opt Org Ornithol Paediatr Palaeogeogr Paleontol Pediatr Petrol Petrogr Phil Philos Phys Physiol Plan Planet Pogg Pol Polym Powd Pract Prikl Probab Proc Prog Progr Propul Psychiat Psychol Publ Pure Quant Quart "
    + "Radiat Radiol Rech Reg Rend Renew Rep Res Resour Rev Rheol Roy Russ Scand Sch Sci Scr Sediment Seism Seismol Semin Ser Soc Sociol Softw Sol Sov Spectrochim Spectrosc Stat Statist Struct Stud Surf Surg Surv Symb Syst Technol Theor Therm Thermochim Tech Top Topogr Toxicol Trans Transl Transp Trav Tribol Trudy Turbul Ultrason Univ Vestn Vib Virol Vychisl Wiss Zap Zh Zool Z J R N").split(" "));
/** The small words of a journal's name; any other word of it has a capital, or this is a title. */
const SMALL = /^(?:of|the|and|in|on|for|to|de|des|du|la|le|les|et|der|die|das|und|für|del|della|di|e|y|&|d['’]\p{Lu}.*|l['’]\p{Lu}.*)$/u;
/** Not a journal: a book, its publisher or its town, a report, a thesis, a patent, a meeting. */
const NOT_JOURNAL = /(?<![\p{L}\p{M}])(?:press|publish\p{L}*|publ\.\s*(?:co|inc)|verlag|springer|elsevier|wiley|academic|mcgraw\S*|edited|eds?|editors?|editions?|éditions?|chapter|chap|book|handbook|encyclop\p{L}+|thesis|dissertation|patents?|report|tech(?:n|nical)?\.?\s+(?:rep|rept|note|memo)\p{L}*|nasa|naca|no|nr|vol|part|pt|new york|london|paris|berlin|cambridge|oxford|amsterdam|boston|moscow|chicago|preprint|submitted|accepted|working paper|lecture notes|ibid|idem|supplement\p{L}*|suppl|appendix|workshop|conference|conf|symp|symposium|congress|papers?|law|patent|pat|iso|deliverable|memo|penguin|dover|chapman|grundlehren|lncs|series|universit\p{L}+|institute|accessed|retrieved|cited|downloaded|volume|reg|chap|reply|collaboration)(?![\p{L}\p{M}])/iu;
/** The proceedings of a society are a journal; those of a meeting are not. */
const MEETING = /^(?:Proc\.|Proceedings)\s(?!(?:of\s)?(?:the\s)?(?:National|Natl|Nat|Royal|Roy|R\.|Soc|Inst|IEEE|Combust|Am\.|Amer|American|Camb|Lond|London|Phys|Jpn|Japan|Indian|Edinb|Acad|Institution|Academy|Society|Cambridge|Steklov|K\.|Kon))/u;
/** A whole word before a full stop: a sentence, or a town, ends there, no journal's name. */
const WHOLE_STOP = /(?<![\p{L}\p{M}])(?!Annu\.)(?:\p{L}{3,}[aeiouy]|Reviews?|Experiments?|Results|Erratum|Japan|Israel|Iran|Sweden|France|Spain|Kingdom|States|London|Comments?|Part|Discussion|[IVX]+)\.\s/u;
const NOT_JOURNAL_BUT = /(?<![\p{L}\p{M}])(?:Society of London|Soc\. London|Soc\. Lond|Paris, Ser)(?![\p{L}\p{M}])/gu;

const headOf = (s: string): string => (/^(?:[BC]\.|[\p{L}\p{M}-]+)/u.exec(s) || [""])[0];
const isHead = (s: string): boolean => HEADS.has(headOf(s.replace(/^The\s/u, "")));

/** A title, its full stop, and then the journal: "Rain Over Mountains. Langmuir", "Splash. J. Fluid Mech.". */
function isTwo(pub: string): boolean {
    const m = /^([^.]*\s)?(\p{L}{4,})\.\s(?=(\p{Lu}\p{L}*))/u.exec(pub);
    // One word: "Inflamm. Bowel Dis." is a journal.
    return !!m && !SHORTENED.has(m[2]) && (!!m[1] || (!HEADS.has(m[2]) && /^(?:J|Journal|Proc|Proceedings|Phys|Physics|Ann|Annals|Nature|Science|Int|Z)$/u.test(m[3])));
}
/** `s` can be a journal's name, nothing before nor after it. */
function isJournal(s: string): boolean {
    s = s.replace(/^The\s(?=\p{Lu})/u, "").replace(/^((?:J\.|Journal|Physics|Phys\.|Materials|Proceedings|Proc\.)\s[^:]*):\s(?=\p{Lu})/u, "$1 ");
    if (s.length > 110 || /["“”„«»‘;:!?°*†()[\]{}<>=\d]/.test(s) || !/^\p{Lu}/u.test(s) || NOT_JOURNAL.test(s.replace(NOT_JOURNAL_BUT, "")) || MEETING.test(s) || WHOLE_STOP.test(s) || isTwo(s)) return false;
    // A comma only before a series ("Proc. R. Soc. London, Ser. A").
    if (/,(?!\s*(?:Ser|Sect|Sec)\b|\s*\p{Lu}$)/u.test(s)) return false;
    const words = s.split(/[\s,]+/).filter(Boolean);
    return words.length <= 14 && !SMALL.test(words[words.length - 1]) && !/^(?:An?|The|In|On|For|From|Part|[IVX]+)$/u.test(words[0]) && words.every((w) => SMALL.test(w) || /^\p{Lu}/u.test(w));
}
/** Full stops that end no sentence. */
const SHORT = /(?<![\p{L}\p{M}])(?:vs|cf|spp?|St|subsp|var|ca|approx|e\.g|i\.e|U\.\s?S|U\.\s?K)\./gu;
/** The one word after a sign that ends a title, before any journal; another can be the start of the journal's name. */
const WHOLE = /^(?:Review|Part|Revisited|Reply|Comment|Overview|Perspective|Survey|[IVX]{1,4}|\d+)$/u;
/** `s` can be the whole of a title, and nothing else is in it: no author, no second sentence, no journal. `cased`: one with a capital at every
 *  word is taken too. `dated`: the authors are closed by the year, or by the quotes, so that none can be left in it. */
function isTitle(s: string, cased: boolean, dated: boolean, quoted = false): boolean {
    if (s.length > 400) return false;
    const t = s.replace(SHORT, "x"), words = t.split(/\s+/), low = (t.match(/(?<![\p{L}\p{M}’'-])\p{Ll}[\p{L}\p{M}'’-]{2,}/gu) || []).filter((w) => !SMALL.test(w) && !/^(?:from|with|by|at|as|into|its|von|van|den)$/.test(w));
    if (words.length < (dated ? 2 : 3) || !/^[\p{Lu}\d(]/u.test(t) || (!low.length && !(cased && words.length > 3 && /\p{Ll}/u.test(t))) || SHORTENED.has((/[\p{L}\p{M}]+$/u.exec(t) || [""])[0]) || !/[\p{L}\p{M}\d)\]?!’]$/u.test(t)) return false;
    if (/[|{}\uE000-\uF8FF\uFFFD]| \/\/ |\s[A-Z]?\d{1,4},\s?\w?\d+\s?[-\u2010-\u2015]\s?\w?\d+$|\.(?:\s|,|$)|\p{Ll}\.\p{Lu}|[?!]\s*\p{Lu}.*[?!]\s|https?:|\bdoi\b|\[(?:in|internet)|(?<!\p{L})(?:et al|eds?|editors?|thesis|dissertation|ibid|idem|preprint|unpublished|submitted|in press)(?!\p{L})/u.test(t)) return false;
    // Cut inside a word at the end of a line; an accent beside its letter; words run together by the PDF.
    if (/\p{Ll}-\s(?!(?:and|or|to|und|et|versus|vs)\b)|[´`¨ˆ˜ˇ¸˚]|\p{Ll}{2}\p{Lu}\p{Ll}{2}|\p{L}{26}/u.test(t)) return false;
    for (const [a, b] of ["()", "[]", "“”", "«»"]) if (t.split(a).length !== t.split(b).length) return false;
    if ((t.split('"').length & 1) === 0 || (!dated && t.includes(";")) || /^(?:in|see|also|and|jr|sr|with|by|from the)\b/u.test(t) || /^(?:See|Also|And|Jr|Sr|In:)\s/u.test(t) || (!dated && /^In\s/u.test(t)) || /(?:^|\s)(?:of|the|and|in|on|for|to|a|an|with|by|from|de|des|et|und|der)$/u.test(t)) return false;
    // An author left in it: "O. Quill, Drops", "Quill, O.", "Quill O, Bee Z", "Quill O 2008".
    if (/(?<!\p{L})\p{Lu}\.\s?\p{L}|(?:^|,\s*|\band\s+|&\s*)\p{Lu}[\p{L}'’-]+\s\p{Lu}{1,3}(?:,|\s+and\s|$)|(?:^|\s)\((?:1[6-9]|20)\d\d[a-z]?\)|&\s*\p{Lu}\p{L}+,/u.test(t)) return false;
    // "Le Bee Z 2003 Drops", "Rain Team 1963 50 years", "III 1984 Drops"; another entry before it, "Fluids 12 45-67 Bee Z 2004 Films ...".
    if ((!dated && /(?<!\d)(?:1[6-9]|20)\d\d[a-z]?\)?[\s.,:]+(?:\p{Lu}|\d+\s\p{Ll})/u.test(t)) || (!quoted && /\d[\s,(]+[A-Z]?\d+\)?[,:\s]+\w?\d+\s?[-\u2010-\u2015]\s?\d/u.test(t)) || /^(?:Jr|Sr|I{2,3}|IV)(?![\p{L}\d])/u.test(t)) return false;
    // "Olga Quill, Drops on ...", "Weather Group, Drops on ...": the first part has capitals alone.
    const parts = t.split(/,\s+/), first = parts[0].split(/\s+/);
    if (!dated && parts.length > 1 && first.length > 1 && !first.some((w) => /^\p{Ll}/u.test(w))) return false;
    // A journal, or a part of one, closes it: "..., American Journal of Physiology" before "Heart and Circulatory Physiology".
    if (!quoted && (/\s(?:Journal|Acta|Transactions|Annals|Zeitschrift|Rendus)(?=[\s,]|$)/u.test(t) || parts.slice(1).some((p) => isHead(p) && isJournal(p) && !/^\p{Lu}[^\s]*$/u.test(p)))) return false;
    return !parts.slice(1).some((p) => isHead(p) && isJournal(p) && p.split(/\s+/).length < 9 && !/^\p{Ll}/u.test(p) && /^(?:J|Journal|Proc|Proceedings|Trans|Transactions|Ann|Annals|Bull|Bulletin|Rev|Acta|Phys|Nature|Science)$/u.test(headOf(p)));
}

/** Where an address begins, and the words of the links a page puts after an entry. */
const ADDRESS = /(?:available\s+(?:at|from|online(?:\s+at)?):?\s*)?(?:https?:\/\/|www\.|\bdoi\s*:|\bdoi\s+(?=10\.)|\b10\.\d{4,9}\/)|\bPMC?ID\s*:|↑/iu;
const LINKS = /^(?:PubMed|CrossRef|Google|Scholar|PMC|Central|Medline|DOI|ISI|\||\[|\]|free|article|Full|Text|PMC?ID|accessed)$/iu;
/** `s` without its addresses, its year (`y`) at the end and the signs about them; null when more than that follows an address. */
function cutTail(s: string, year: string): string | null {
    const m = ADDRESS.exec(s), said = (w: string): string => w.replace(/^[\s,.;:()[\]]+|[\s,.;:()[\]]+$/gu, "");
    if (m) {
        // An address broken at the end of a line leaves pieces with a figure or a stroke in them.
        for (const w of s.slice(m.index + m[0].length).split(/\s+/).slice(1).map(said)) if (w && !/[\d/]/.test(w) && !LINKS.test(w)) return null;
        s = s.slice(0, m.index);
    }
    for (let was = ""; was !== s;) {
        was = s;
        s = wvTrimTrailing(s, WHITE_CHARS + ",.;:([");
        // Its last word, by its last characters alone: from each character on, a page without a space takes long.
        const w = /(?:^|[\s[\]])((?:PubMed|CrossRef|Scholar|Medline)\]?)$/iu.exec(s.slice(-12));
        if (w) s = s.slice(0, s.length - w[1].length).replace(/Google\s+$/u, "");
    }
    return wvTrimTrailing(s.replace(new RegExp("(?:\\s?\\(" + year + "[a-z]?\\)|,\\s?(?:\\p{L}{3,9}\\.?\\s)?" + year + "[a-z]?)$", "u"), ""), WHITE_CHARS + ",.;");
}

/** The end of an entry: where in the journal, and what stands before it. `spaced`: numbers with nothing between them, the Institute of Physics' way. */
function placeOf(s: string, year: string): { before: string; volume: string; issue: string; pages: string; spaced: boolean } | null {
    const Y = year + "[a-z]?", one = (re: string): RegExpExecArray | null => new RegExp("^(.{4,1200}?)(?:[\\s,]|(?<!\\d)\\.)\\s*" + re + "$", "u").exec(s);
    const got = (m: RegExpExecArray | null, spaced = false) => m && !(parseInt(m[2], 10) >= 1600) && m[5] ? { before: m[1] + (s[m[1].length] === "." ? "." : ""), volume: m[2], issue: m[3] || m[4] || "", pages: m[5], spaced } : null;
    // "Soft Matter 12.9, pp. 2557-2566": the issue after a stop. "Studia Films 12 (2008), no. 3, 45-67". "Science 12, 3 (2008), 45-67".
    return got(one(VOLUME + "\\.(\\d{1,3}(?:[\\u2013-]\\d{1,3})?)(),\\s*pp?\\.\\s*" + PAGES))
        || got(one(VOLUME + "\\s*\\(" + Y + "\\),\\s*[Nn]o\\.\\s*(\\d{1,4}(?:[\\u2013-]\\d{1,4})?)()\\s*[,:]\\s*" + PAGES))
        || got(one(VOLUME + ",\\s*(\\d{1,5})()\\s*\\(" + Y + "\\)\\s*[,:]\\s*" + PAGES))
        || got(one("\\(?" + Y + "\\)?" + MONTH + "\\s*[,;:.]?\\s*" + VOLUME + ISSUE + "\\s*[,:]\\s*" + PAGES))
        || got(one(VOLUME + ISSUE + "\\s*(?:\\(" + Y + "\\)\\s*[,:]?|,\\s*(?:\\p{L}{3,9}\\.?\\s+)?" + Y + "\\s*[,:]|[,:])\\s*" + PAGES))
        // "2013. Vol. 48. P. 300-307"
        || got(one("\\(?" + Y + "\\)?\\s*[.,]\\s*[Vv]ol\\.\\s*(\\d{1,4})()()\\s*[.,]\\s*[Pp][Pp]?\\.\\s*(" + PAGE + DASH + PAGE + ")"))
        || got(one(VOLUME + ISSUE + "\\.\\s*(" + PAGE + DASH + PAGE + ")"))
        || got(one(VOLUME + ISSUE + "\\s+" + PAGES), true);
}

type Cut = { title: string; journal: string; head: boolean; stop: boolean };
/** The start of a journal's name is left at the end of the title: "..., B" before "Am. Meteorol. Soc.", "..., Antioxid" before "Redox
 *  Signaling", "...: Jour" before "Geology"; not "..., Switzerland" before "J. Hydrol.". */
function splitsName(title: string, journal: string): boolean {
    const last = /[,.;:?!]\s+([^\s,.;:?!]+)$/u.exec(title);
    return !!last && /^\p{Lu}/u.test(last[1]) && !WHOLE.test(last[1]) && (last[1].length < 3 || !/^(?:J|Journal|Proc|Proceedings)$/u.test(headOf(journal)));
}
/** The cut is at a full stop inside the journal's name: "..., Hydrogeol" before "J.", "..., Water Resour" before "Res."; `bare`: no sign parts
 *  the title from the journal in this style, so that a stop after a capital is the name's own. */
function splitsShort(title: string, journal: string, bare: boolean): boolean {
    if (/^\S+\.$/u.test(journal)) return true;
    const last = title.split(/,\s+/).slice(1).pop();
    return (bare && /\s\p{Lu}[^\s,]*$/u.test(title)) || (/\./.test(journal) && !!last && /\s/.test(last) && last.split(/\s+/).every((w) => /^\p{Lu}/u.test(w)) && !/^(?:J|Journal|Proc|Proceedings)$/u.test(headOf(journal)));
}
/** Where the title ends: each place that leaves a title before it and a journal after it. `closed`: a sign closes
 *  the authors; `dated`: the year does. */
function cutsOf(s: string, spaced: boolean, closed: boolean, dated: boolean): Cut[] {
    const q = /^(["“”„«‘])\s*(.+)$/u.exec(s);
    const out: Cut[] = [], put = (title: string, journal: string, stop: boolean, cased = false, quoted = dated) => {
        // Asked at each comma: too long for a title, or for a journal, first.
        const j = wvTrimTrailing(journal, WHITE_CHARS + ","), t = title.trim(), head = isHead(j);
        if (t.length > 400 || j.length > 120) return;
        // After a comma, or a title in capitals: a journal known by its first word alone.
        if (isJournal(j) && !splitsName(t, j) && !splitsShort(t, j, spaced && stop) && isTitle(t, cased && (stop || head), quoted, !!q) && (stop || head || /\.\s/.test(j))) out.push({ title: t, journal: j, head, stop });
    };
    if (q) {
        const close = q[1] === "‘" ? /[,.?!]?’[,.]?\s+/gu : q[1] === "«" ? /\s*»[,.]?\s+/gu : /[,.]?["”“][,.]?\s*/gu, at = Array.from(q[2].matchAll(close));
        if (at.length !== 1) return [];
        const mark = /[?!]/.exec(at[0][0]);
        put(q[2].slice(0, at[0].index) + (mark ? mark[0] : ""), q[2].slice(at[0].index + at[0][0].length).replace(/^[Ii]n:\s+/u, ""), true, true, true);
        return out;
    }
    for (const m of s.matchAll(/(,|[?!]|\.| \/\/)\s+/gu)) if (!(spaced && /[?!]/.test(m[1]) && !/^(?:\S+\.|\S+$|Journal)/u.test(s.slice(m.index + m[0].length)))) put(s.slice(0, m.index) + (m[1] === "?" || m[1] === "!" ? m[1] : ""), s.slice(m.index + m[0].length), m[1] !== ",", closed);
    // "... in air Phys. Rev. Lett.": after a word in small letters, all that is left has capitals.
    if (spaced && !out.length) {
        const words = s.split(/\s+/);
        let k = words.length - 1;
        while (k >= 0 && !(/^\p{Ll}/u.test(words[k]) && !SMALL.test(words[k]))) k--;
        const tail = words.slice(k + 1);
        // "... approaching Earth Icarus": the last word alone is a journal, and so may be all of them.
        const two = tail.length > 1 && !/\./.test(tail.join(" ")) && !/\s(?:of|and|&|Journal|Letters|Reviews?|Reports|Matter|Physics|Science|Today|Dynamics|Research)(?:\s|$)/u.test(" " + tail.join(" "));
        if (k > 0 && !/[?!]$/.test(words[k]) && isHead(words[k + 1] || "") && !two) put(words.slice(0, k + 1).join(" "), words.slice(k + 1).join(" "), false);
    }
    return out;
}

/** An initial stands right before `at`, with no sign between them: it can be the first letter of a journal, "Quill, O. J. Phys. Chem. B 12". */
const isAfterInitial = (text: string, at: number): boolean => /[\s.,]\p{Lu}\.\s*$/u.test(text.slice(0, at));
/** A team among the authors, or after them. */
const TEAM = /^[\s,.;]*(?:et al\.?,?\s)?[^.,:;\d"“”]*\s(?:Team|Group|Collaboration|Consortium|Investigators|Committee|Network)(?:[.,:;)]|\s\(?(?:1[6-9]|20)\d\d)/u;
/** The surnames, how many being sure, and what follows them. */
function whoOf(text: string): { names: string[]; rest: string; others: boolean } | null {
    const bare = wvRefWebBare(text), full = wvRefFullNames(text);
    if (full.length) {
        // As printed before the year, which follows them at once.
        const y = /^.{5,1500}?\.?\s+(?=\(?(?:1[6-9]|20)\d\d[a-z]?\)?\.\s*\S)/u.exec(bare);
        return y && !wvRefFullSecondUnsure(text) ? { names: full.slice(0, 3), rest: bare.slice(y[0].length), others: false } : null;
    }
    const { names, rest } = wvRefPeopleNames(text);
    // "Quill, O. J. Fluid Mech. 23": whose the "J." is, is not sure.
    if (!names.length || TEAM.test(rest) || (isAfterInitial(bare, bare.length - rest.length) && /^(?=[^\d]*\p{L}{2}\.)(?:(?:\p{Lu}\p{L}*\.?|&|and|of|the),?\s){0,8}\(?\d/u.test(rest))) return null;
    const al = /^[\s,.;]*(?:and\s+)?(?:et\s+al\b\.?|and\s+others\b\.?|…|\.\.\.\s*(?=&|and))/u.exec(rest);
    return al ? { names: [names[0], names[0], names[0]], rest: rest.slice(al[0].length), others: true } : { names: names.slice(0, 3), rest, others: false };
}

const ARXIV = /^(.{8,400}?(?:[?!]|(?=[.,])))[.,]?\s+(?:arXiv(?:\s+(?:e-print|preprint))?|CoRR|arXiv\.org|ArXiv)?[\s,:.]*(?:arXiv\s?:\s?|abs\/|ArXiv\s?:\s?)((?:\d{4}\.\d{4,5}|[a-z-]+(?:\.[A-Z]{2})?\/\d{7})(?:v\d+)?)(?:\s*\[[^\]]*\])?$/u;

/** The text prints several years as one, "2003a,b": no row can say that. */
const isSeveral = (text: string, year: string): boolean => new RegExp("(?<!\\d)" + year + "[a-z](?:\\s?[,;&/\\u2013-]\\s?|\\s(?:and|et)\\s)[a-z](?![\\p{L}\\d])", "u").test(text);
/** The letter of `year` where the text prints one, "2017b"; "" when there is none, or two that differ. Not "the 1980s". */
function letterOf(text: string, year: string): string {
    const l = new Set(Array.from(text.matchAll(new RegExp("(?<![\\d/.])" + year + "([a-rt-z])(?![\\p{L}\\d])", "gu")), (m) => m[1]));
    return l.size === 1 ? [...l][0] : "";
}
/** The year that follows the authors at once, with the signs about it. */
const leadOf = (s: string, year: string): RegExpExecArray | null => (year ? new RegExp("^[\\s,.;:]*(?:[(\\[]" + year + "[a-z]?(?:,?\\s*\\p{L}+\\.?(?:\\s*\\d{1,2})?)?[)\\]]|" + year + "[a-z]?(?=[\\s,.:]))[\\s,.:;]*", "u").exec(s) : null);
/** The first name is the one shown everywhere else (`first`), and none is in capitals alone, which is not how the library writes it. */
const isNamed = (names: string[], first: string): boolean => names.every((n) => (/\p{Ll}/u.test(n) || n.length < 3) && !/\s\p{Lu}{1,3}$/u.test(n)) && names[0] === first;

/** What is sure of `text`, each on its own: null for what is not, "" for a title that is not printed (scripts and the unit cases read it). */
export interface WvRefParts { names: string[] | null; year: string; title: string | null; where: WvRefWhere | null }
export function wvRefPartsOf(text: string): WvRefParts { return partsOf(text, wvRefShown(text), whoIn(text)); }
type Shown = ReturnType<typeof wvRefShown>;
type Who = ReturnType<typeof whoOf>;
const whoIn = (text: string): Who => (text.length > 1500 ? null : whoOf(text));
function partsOf(text: string, shown: Shown, who: Who): WvRefParts {
    const year = shown.year ? String(shown.year) : "", out: WvRefParts = { names: null, year, title: null, where: null };
    if (!who) return out;
    let s = who.rest;
    const named = isNamed(who.names, year ? shown.cite.slice(0, -year.length - 1) : shown.cite);
    const lead = leadOf(s, year);
    s = lead ? s.slice(lead[0].length) : s.replace(/^[\s,.;:]+/u, "");
    const closed = !!lead || who.others || /^\s*(?:[.:]\s|\p{Lu})/u.test(who.rest);
    // Three names: "et al.", whoever follows. One or two: what follows them is the year, or a title that holds no name.
    if (named && (who.names.length > 2 || lead)) out.names = who.names;
    if (s.length > WV_REF_LONG) return out;
    const cut0 = cutTail(s.replace(/(?<![\s,.;])[\s,.;]+Epub(?:\s+ahead of print)?[\s\d/]*(?:\w{3}\s\d{1,2})?[.,]?(?=\s|$)/u, " "), year || "0000");
    if (cut0 === null) return out;
    s = cut0;
    const x = ARXIV.exec(s);
    if (x) {
        // "..., ApJ, 12, 45, arXiv:...": the journal it came out in stands before the number.
        const last = x[1].split(/,\s+/).slice(1).pop() || "";
        if (!isTitle(x[1], closed, !!lead) || /[\s,][A-Za-z]?\d+$/.test(x[1]) || /^\p{Lu}+$/u.test(last) || isJournal(last)) return out;
        return { ...out, names: named ? who.names : null, title: x[1], where: wvRefWhere({ publisher: "arXiv", number: "arXiv:" + x[2] }) };
    }
    const at = placeOf(s, year || "0000");
    if (!at) return out;
    const whereOf = (journal: string): WvRefWhere => wvRefWhere({ journal: /\./.test(journal.replace(/\.$/u, "")) || SHORTENED.has((/([\p{L}\p{M}]+)\.$/u.exec(journal) || ["", ""])[1]) ? journal : journal.replace(/\.$/u, ""), volume: at.volume, issue: at.issue, pages: at.pages, year });
    const cuts = cutsOf(at.before, at.spaced, closed, !!lead), heads = cuts.filter((c) => c.head);
    // A second place, known by nothing but its capitals ("... near Geneva, Switzerland. J. Hydrol."): only against a journal that says it is one.
    const cut = cuts.length === 1 && (cuts[0].stop || cuts[0].head) ? cuts[0] : cuts.length > 1 && heads.length === 1 && /^(?:J|Journal|Proc|Proceedings)$/u.test(headOf(heads[0].journal)) ? heads[0] : null;
    if (cut) return { ...out, names: named ? who.names : null, title: cut.title, where: whereOf(cut.journal) };
    if (!cuts.length && !(!lead && !who.others && isAfterInitial(wvRefWebBare(text), wvRefWebBare(text).length - who.rest.length)) && isJournal(at.before) && isHead(at.before) && !/^["“”„«‘]/u.test(at.before)) return { ...out, names: named ? who.names : null, title: "", where: whereOf(at.before) };
    return out;
}

/** `text`, one entry of a reference list, read whole; null when any part of it is not sure. */
export function wvRefFormOf(text: string): WvRefForm | null { const shown = wvRefShown(text); return formOf(text, shown, partsOf(text, shown, whoIn(text))); }
function formOf(text: string, shown: Shown, { names, year, title, where }: WvRefParts): WvRefForm | null {
    return names && year && title && where && shown.sure && !isSeveral(text, year) ? { names, year: year + letterOf(text, year), title, where } : null;
}

/** The printed text without its authors, and without the year that follows them at once: for a row that says who and when before it (MJT
 *  2026-12-27), `year` as that row then writes it ("2017b"). Null when it is not sure that nothing but those goes: then the row keeps the
 *  text whole. */
export function wvRefAfterNames(text: string): WvRefAfter | null { const shown = wvRefShown(text), who = whoIn(text); return afterOf(text, shown, who, partsOf(text, shown, who)); }
type WvRefAfter = { names: string[]; year: string; text: string };
/** What stands after "et al." and is no title: a team, or a year in words. */
const NOT_YET = /^[\s,.;]*(?:[;(](?!\s*(?:1[6-9]|20)\d\d)|(?:on behalf|for|and)\s(?:of\s)?(?:the\s)?\p{Lu}|n\.\s?d\.|in press|forthcoming)/u;
/** A name still at the start of it, "Santos Finch JLR: ..."; another year. */
const LEFT_IN = /^(?:\p{Lu}[\p{L}'\u2019-]+\s){1,3}\p{Lu}{2,4}[:,.]\s|^[([]?(?:1[6-9]|20)\d\d[a-z]?(?=[\s),.;:/\u2013-])/u;
function afterOf(text: string, shown: Shown, who: Who, parts: WvRefParts): WvRefAfter | null {
    const year = shown.year ? String(shown.year) : "";
    if (!who || !year || !shown.sure || !isNamed(who.names, shown.cite.slice(0, -year.length - 1))) return null;
    const lead = leadOf(who.rest, year), out = lead ? who.rest.slice(lead[0].length) : who.rest.replace(/^[\s,.;:]+/u, ""), said = lead ? lead[0].replace(/[^\p{L}\d]+/gu, "") : year;
    // "(2008, March 3)", "2003a,b": more than the year would go.
    if (isSeveral(text, year) || NOT_YET.test(who.rest) || TEAM.test(who.rest) || LEFT_IN.test(out) || !said.startsWith(year) || said.length > year.length + 1) return null;
    // Sure that no author is left in it: the year, "et al." or a quote closes them, or what follows is read as a title.
    const first = /^\s*[.:]\s/u.test(who.rest) ? /^(.{8,400}?)([?!]|\.)\s/u.exec(out) : null;
    const closed = !!lead || who.others || /^["“„«]/u.test(out) || !!(first && isTitle(first[1] + (first[2] === "." ? "" : first[2]), false, false)) || parts.title !== null;
    return closed && out.length > 7 && /^["“„«([]?[\p{L}\d]/u.test(out) && !/^[([]?(?:eds?|editors?|and|jr|sr|i{2,3}|iv)(?![\p{L}])(?!\s\p{Lu}\p{Ll}+\s\p{Ll})/iu.test(out) ? { names: who.names, year: said, text: out } : null;
}

/** What may follow a title at once: the book or the meeting, an address, a preprint, or a publisher. */
const PLACE_NEXT = /^(?:In:?\s(?!(?:Vitro|Vivo|Situ|Search)\s)(?=["“”„«]?[\p{Lu}\d])|https?:|www\.|doi\b|arXiv|CoRR|Preprint|Technical [Rr]eport|(?:Ph\.?\s?D|Doctoral|Master)|(?:\d{4}\s)?IEEE\b|ACM\b|(?:MIT|CRC)\s)/u;
const PUBLISHER = /(?<![\p{L}\p{M}])(?:Press|Publish\p{L}*|Publications|Verlag|Springer|Elsevier|Wiley|Routledge|McGraw\S*|Blackwell|Sage|SAGE|Pearson|Birkh\p{L}+|Addison\S*|Prentice|Academic|Scientific|Books|University)(?![\p{L}\p{M}])/u;
/** The title of an entry whose year follows its authors, and what is printed after it, where the rest of it is not read: the first sentence,
 *  when what follows reads as where it came out, and not as more of the title. Null when it is not sure. */
export function wvRefTitleAfterYear(text: string): { year: string; title: string; rest: string } | null { return titleAfter(text, wvRefAfterNames(text)); }
function titleAfter(text: string, after: WvRefAfter | null): { year: string; title: string; rest: string } | null {
    // The year right before it closes the authors.
    if (!after || !new RegExp("(?<!\\d)" + after.year + "\\)?[\\s.,:;]*$", "u").test(text.slice(0, Math.max(0, text.lastIndexOf(after.text))))) return null;
    const m = /^(.{8,400}?)([?!]|\.)\s*(?=\S)(.*)$/u.exec(after.text.replace(SHORT, (w) => w.replace(/\./g, "\uE001")));
    if (!m || !/^(?:\s|[?!.]\s?)/u.test(after.text.slice(m[1].length))) return null;
    const back = (s: string): string => s.replace(/\uE001/g, "."), title = back(m[1]) + (m[2] === "." ? "" : m[2]), rest = back(m[3]).replace(/^\.\s*/u, "");
    // "...: 1. Modeling of", "... schoenanthus L. Spreng": the stop is no end; "..., accepted in the Journal of": more than the title.
    if (/(?:^|[\s(])(?:\d+|\p{Lu}|[IVX]+|No|Vol|Pt|Fig|Dr|Mr|Jr|Inc|Co|Ltd)$/u.test(m[1]) || /(?<!\p{L})(?:accepted|submitted|to appear|in press|forthcoming|in preparation|unpublished)(?!\p{L})/iu.test(title) || !isTitle(title, true, true)) return null;
    // "..., 2nd edn", "..., in Proceedings of", "..., Geneva": a comma, not the stop, ends it.
    if (/[,;]\s*(?:\d+(?:st|nd|rd|th)\s|(?:second|third|fourth|fifth|revised|vol|volume|pages?|pp?|translated|trans|edited|eds?|edn|editions?|series|no|ph|etc)(?![\p{L}]))/iu.test(title + " ") || /[,;]\s*in\s\p{Lu}/u.test(title) || /U\.\s?[SK]\.\s+\p{Lu}/u.test(title) || /\((?:first|second|third|fourth|fifth|new|revised|\d+(?:st|nd|rd|th))(?:\s+(?:revised\s+)?(?:edn?\.?|edition|printing))?\)$|\s(?:second|third|fourth|fifth|new|revised|\d+(?:st|nd|rd|th))\s(?:edn?\.?|edition)$/iu.test(title)) return null;
    const end = title.split(/,\s+/), left = end.pop()!;
    if (end.length && /\p{Ll}{3}/u.test(left) && left.split(/\s+/).every((w) => SMALL.test(w) || /^\p{Lu}/u.test(w)) && /\s\p{Ll}{4}/u.test(end.join(", "))) return null;
    // A place: "In ...", an address, a journal by its first word, a publisher; words in capitals alone when the title is not so.
    const first = (/^.*?(?=[.,;:(]|\s\d|$)/u.exec(rest) || [""])[0].trim(), words = first.split(/\s+/), caps = words.every((w) => SMALL.test(w) || /^[\p{Lu}\d&]/u.test(w));
    // A journal has its numbers after its name, a publisher is in the sentence that follows: "Heat and Mass Transfer. Springer" is more of the title.
    const said = (/^.*?(?=\.\s|\.?$)/u.exec(rest) || [""])[0].slice(0, 90), journal = isHead(first) && (/^(?:J|Journal|Proc|Proceedings|Trans|Transactions|Annals|Acta)$/u.test(headOf(first)) || !/^[.,]\s+(?!(?:Vol|No|Issue|Art|Article|Nr|Suppl|Pt|Part|Iss)(?!\p{L}))\p{Lu}\p{Ll}/u.test(rest.slice(first.length))) && !(words.length > 2 && /^\.\s+\p{Lu}{2}/u.test(rest.slice(first.length)));
    if (!PLACE_NEXT.test(rest) && !(caps && (journal || PUBLISHER.test(said)) && !WHOLE_STOP.test(first + ". "))) return null;
    return { year: after.year, title, rest };
}

/** What a row says of a printed reference, whatever draws it. `names`: the surnames, as in WvRefForm, none when they are not sure; `cite`: then the first
 *  author and the year, each alone when the other is not sure (lib/ref-shown.ts); `sure`: both. `title`: known, or empty. `where`: known, of an
 *  entry that shows a title or prints none. `rest`: what is left to say as printed: the text after the title, after the authors, or whole, without
 *  its number in the list. "": the form of a paper of the library says it, which has no address, month, "Jr." or arXiv subject: those are in
 *  the printed text, the row's tooltip. */
export interface WvRefRead { names: string[]; cite: string; year: string; sure: boolean; title: string; where: WvRefWhere; rest: string }
const NOWHERE: WvRefWhere = Object.freeze({ pub: "", journal: false, nums: "" });
const readings = new Map<string, Readonly<WvRefRead>>();
/** `text` read, by the first of these that is sure: whole; its title; its authors; nothing but who and when. The same object each time, which nobody changes. */
export function wvRefRead(text: string): Readonly<WvRefRead> {
    let r = readings.get(text);
    if (!r) {
        // The rows of the lists of a library view: each is drawn again when what is known of it changes.
        if (readings.size >= 16000) readings.clear();
        r = read(text);
        readings.set(text, Object.freeze({ ...r, names: Object.freeze(r.names.slice()) as string[], where: Object.freeze(r.where) }));
        r = readings.get(text)!;
    }
    return r;
}
/** Its first number is no number in a list: "3M Company", "3D Printing". */
const OWN_NUMBER = /^\s*\d{1,3}\p{Lu}(?![\p{L}\p{M}.'\u2019-])/u;
/** Who and when, read as the names of a paper are; not what only looks like it: a journal, half of a name ("St.", "Olga O'Tavish"), a year that opens the title. */
function isWho(text: string, cite: string, year: string): boolean {
    const who = cite.slice(0, -year.length - 1), at = text.indexOf(who);
    return !OWN_NUMBER.test(text) && !/^(?:Ste?|O|D)$/u.test(who) && !(/^(?:Nature|Science|Cell|Physics|Physica|Langmuir|Icarus|Lancet|Neuron|Tellus|Desalination|Talanta|Biometrika|Biochemistry|Ecology|Genetics|Polymer|Wear|Radiology|Chest|Blood|Gut|Heart|Brain|Pain|Stroke|Chaos)$/u.test(who) && (/\p{L}{2}/u.test(text.slice(0, at)) || /^[\s,.]*(?!(?:1[6-9]|20)\d\d(?!\d))\d/u.test(text.slice(at + who.length)))) && !/^\s\p{Lu}['\u2019]\p{Lu}/u.test(text.slice(at + who.length))
        && !new RegExp("[.,)]\\s" + year + "(?::\\s\\p{Ll}|\\s(?:and|or|to|was|is|were|has|had)\\s)", "u").test(text);
}
const bareOf = (text: string): string => (OWN_NUMBER.test(text) ? text.replace(/\s+/g, " ").trim() : wvRefWebBare(text));
/** Who and when of `text`: `n` its year as printed; `said`: a name and a year stand there; `sure`: they are who wrote it and when. */
function whoWhen(text: string): { shown: Shown; n: string; said: boolean; sure: boolean } {
    const shown = wvRefShown(text), n = shown.year ? String(shown.year) : "", said = shown.sure && !!n;
    return { shown, n, said, sure: said && isWho(text, shown.cite, n) };
}
/** The year alone that wvRefRead gives, as a number, 0 when none is shown: the title, the journal and the pages are not read for it. For the
 *  choice among hundreds of rows of the few that are drawn (631 ms in one freeze after a tab switch, 2026-12-30). */
export function wvRefYearOf(text: string): number { const { shown, said, sure } = whoWhen(text); return said && !sure ? 0 : shown.year; }
function read(text: string): WvRefRead {
    const { shown, n, said, sure } = whoWhen(text);
    const at = { names: [] as string[], cite: shown.cite, year: n, sure, title: "", where: NOWHERE, rest: "" };
    if (said && !sure) return { ...at, cite: "", year: "", rest: bareOf(text) };
    const who = whoIn(text), parts = partsOf(text, shown, who), form = formOf(text, shown, parts);
    if (form) return { ...at, ...form, cite: shown.cite.replace(new RegExp(n + "$"), form.year) };
    const after = afterOf(text, shown, who, parts), title = titleAfter(text, after);
    // "..., Cell 134 (2009b)": the letter is the year's, wherever it stands.
    const year = after && after.year.length > n.length ? after.year : n && !isSeveral(text, n) ? n + letterOf(text, n) : n, names = after ? after.names : [], cite = n && shown.cite ? shown.cite.replace(new RegExp(n + "$"), year) : shown.cite;
    if (title) return { ...at, names, cite, year, title: title.title, rest: title.rest };
    const where = parts.title === "" && parts.where ? parts.where : wvRefPrintedWhere(text);
    // "Rain Over Mountains. Physics of Fluids": a title is in it.
    return { ...at, names, cite, year, rest: after ? after.text : bareOf(text), where: !shown.sure || WHOLE_STOP.test(where.pub) || isTwo(where.pub) || isAfterInitial(text, text.indexOf(where.pub || where.nums)) ? NOWHERE : where };
}
