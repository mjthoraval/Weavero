// What a degree is, from the words an ORCID record prints for it (peoplefix357, the review of 2026-12-27, P6). ORCID has no kind of
// degree, only this text, in any language. Three answers:
//   "phd"  a research doctorate;
//   "own"  another doctor's degree (medicine, law, pharmacy...): shown under the name ORCID prints, never as a PhD;
//   ""     anything else: an honorary degree, which is no study of theirs, and whatever is not recognised. Never made a PhD.
// Pure.

/** A word alone: \b knows the letters of English only. */
const word = (s: string): string => "(?<![\\p{L}\\p{M}])(?:" + s + ")(?![\\p{L}\\p{M}])";
const re = (...parts: string[]): RegExp => new RegExp(parts.join("|"), "iu");

const HONORARY = re("honoris", "honorar", "honorific", "honorífic", "honorair", "ad honorem", "(?<!\\p{L})ehren", "doktorehren", "名誉", "名譽", "荣誉", "榮譽", "명예", "почетн", "почётн", "فخري",
    word("hon(?!\\.?\\s*mention)\\.?"), word("h\\.?\\s?c\\.?"), word("e\\.\\s?h\\."));
/** Work around a doctorate, or a study before or after one. */
const WORK = "superviso|advisor|adviser|encadr|examiner|\\bjury\\b", AROUND = re(WORK, "博士[后後](?!期)", "博士前", "박사\\s?후");
/** The supervisor or the jury OF the degree, said beside it: in brackets, after a comma or "with", before a colon; a jury's praise. What
 *  stands before must be a doctorate by itself: "Lecturer (PhD supervisor)" is none. And somebody is named, or something said: "PhD
 *  (examiner)" is a post. */
const BESIDE = [
    /(?:félicitations|éloges|congratulations|compliments)[^,;()]*\bjury\b/giu,
    new RegExp("[(\\[][^()\\[\\]]*(?:" + WORK + ")[^()\\[\\]]*[)\\]]?", "giu"),
    new RegExp("(?:[,;|]|\\s[-‐‑–—]\\s|\\s(?:with|avec|under|sous)\\s)[^,;|]*(?:" + WORK + ").*$", "giu"),
    new RegExp("(?<=\\s)(?:(?:thesis|main|principal)\\s+)?(?:co-?)?(?:supervisor|advisor|adviser|encadrant|examiner|jury)e?s?\\s*:.*$", "giu"),
];
const OF_WORK = /\p{L}*(?:superviso|advis[oe]r|encadr|examiner|jury)\p{L}*|(?<!\p{L})(?:external|internal|thes[ie]s|th[eè]ses?|main|principal|members?|membres?|president|président|and|et|of|the|du|de|la|le|by|with|avec|under|sous|doctoral|doctorants?|ph\.?d|students?)(?!\p{L})/giu;
const withoutBeside = (t: string): string => BESIDE.reduce((s, x) => s.replace(x, (m) => (/\p{L}{2}|\p{Lu}\./u.test(m.replace(OF_WORK, " ")) ? " " : m)), t).trim();
/** A research doctorate, whatever its field. */
const RESEARCH = re(word("ph\\.?\\s?d\\.?s?"), word("d\\.?\\s?phil\\.?"), "doctor of philosophy", "doct(?:or(?:ate)? of science|(?:orat|eure?) [eè]s sciences)\\b", word("dr\\.?\\s?(?:rer|phil|sc|techn)\\.?"), word("dr\\.?[\\s-]*ing\\.?"), "doktor[\\s-]*ingenieur",
    word("doctorados?"), word("doutorados?"), word("doutoramentos?"), word("dottorat[oi]"), "dottor(?:e|essa) di ricerca",
    "доктор философии", "博士(?![后後前])", "博士後期", "박사(?!\\s?후)", "دكتورا[هة]", "διδακτορικ");
/** The other doctor's degrees, and the fields that make a doctor's degree one of them. */
const OWN = re(word("m\\.?\\s?d\\.?"), word("j\\.?\\s?d\\.?"), word("d\\.?\\s?d\\.?\\s?s\\.?"), word("d\\.?\\s?m\\.?\\s?d\\.?"), word("d\\.?\\s?v\\.?\\s?m\\.?"), word("pharm\\.?\\s?d\\.?"), word("psy\\.?\\s?d\\.?"), word("dr\\.?\\s?med\\.?"), "d['’]exercice", word("juris"),
    word("ed\\.?\\s?d\\.?"), word("d\\.?\\s?b\\.?\\s?a\\.?"), word("ll\\.?\\s?d\\.?"), word("d\\.?\\s?m\\.?\\s?a\\.?"), word("dr\\.?\\s?p\\.?\\s?h\\.?"),
    "doctor(?:ate)? (?:of|in) (?:education|laws?|juridical|business|musical|music|ministry|divinity|theology|letters|humane|public health|public administration|social work)");
const FIELD = re("(?<!\\p{L})(?:medic|m[ée]dic|dental|pharma|farmac|(?:neuro|cardio|micro)?surg)", "medizin", "médec", "chirurg", "cirug", "dentist", "odontolog", "veterin", "vétérin", "tierärzt", "optometr", "osteopath", "chiropract", "podiatr", "audiolog", "physical therapy", "nursing practice");
/** The sciences and the techniques beside medicine: a doctorate in them is a research one. */
const MEDICAL = "m[ée]dic(?:al(?:es?|s)?|aux|h?[eao]s?)|v[ée]t[ée]rin(?:ary|aires?|ari[aoe]s?)|surgical|dental|pharmaceuti(?:cal|ques?)|farmac[ée]utic(?:[aoe]s?|he)",
    SCIENCE = "physi(?:cs|cists?|que|k|olog\\p{L}*)|f[ií]sica|imag\\p{L}*|engineer\\p{L}*|g[ée]nie|ing[ée]ni\\p{L}*|engenharia|ingegneria|techn\\p{L}*|tecn\\p{L}*|inform[aá]ti\\p{L}*|scien\\p{L}*|ci[eê]ncias?|(?:micro)?bio\\p{L}*|virolog\\p{L}*|parasitolog\\p{L}*|humanities|ch[ei]m\\p{L}*|qu[ií]mica|statisti\\p{L}*|robot\\p{L}*|genetic\\p{L}*|histor\\p{L}*|histoire|anthropolog\\p{L}*|sociolog\\p{L}*|ethics|éthique|data|devices?|materials?";
const BESIDE_MEDICINE = [/(?<!\p{L})bio[\s-]?m[eé]di[czk]?\p{L}*|(?<!\p{L})bio[\s-]?médec\p{L}*/giu, /(?<!\p{L})(?:ph|f)arma[ck]o\p{L}+/giu, /(?<!\p{L})médicinale?s?|(?<!\p{L})medicinal\p{L}*/giu,
    /medizin(?:technik|informatik|physik|ethik|geschichte|ische[nrs]?\s+(?:physik|informatik|biologie|chemie|technik|wissenschaft|biometrie)\p{L}*)/giu,
    new RegExp("(?<!\\p{L})(?:" + MEDICAL + ")\\s+(?:\\p{L}+\\s+)?(?:" + SCIENCE + ")", "giu"), new RegExp("(?<!\\p{L})(?:" + SCIENCE + ")\\s+(?:" + MEDICAL + ")(?!\\p{L})", "giu"),
    /(?:history|histoire|geschichte|philosophy|philosophie|ethics|éthique)\s+(?:of|de(?:\s+la)?|der)\s+(?:medicine|médecine|medizin)/giu];
const without = (t: string, parts: readonly RegExp[]): string => parts.reduce((s, x) => s.replace(x, " "), t).trim();
/** A doctor's degree, by a word that needs its field. "Dottore" alone is Italy's first degree. "Promotion" is one in German; in
 *  English it is a step in a post. */
const DOCTOR = re("(?<!(?:post|pr[eé])[\\s\\-‐‑–]*)" + word("doctor|doctora|doctorat|doctoraat|doctorate|doctoral|docteure?|doctorant[es]?|doutora?|doktor|doktorat|doktorgrad|doktorand(?:in)?|doktorsexamen|doktorsgrad|doktora"), "^\\s*promotion(?:\\s+(?:in|zum|zur|an)\\s.*)?$"), PROMOTION = /^\s*Promotion\s+(?!To\b|Committee)\p{Lu}\p{Ll}+(?:ik|(?:log|em|soph|graph|graf|nom|erap|rmaz)ie|nschaft(?:en)?|kunde|ichte)\b/u;
const THESIS = re(word("th[eè]se")), LOWER = re("master", "ma[iî]trise", "bachelor", "licen[cs]e", "habilitation");

/** What says the field: before the first comma or bracket when a field stands there, what follows is the place ("Doctorate in physics, Silt Medical Centre"). */
const fieldOf = (t: string): string => (/^[^,;(]*?\p{L}\s+(?:in|of|en|de|des|der|di|em|zum)\s+\p{L}[^,;(]*/iu.exec(t) || [t])[0];
const said = (role: unknown): string => (typeof role === "string" ? role.normalize("NFC").trim() : "");

export function wvDegreeOf(role: unknown): "phd" | "own" | "" {
    const t = withoutBeside(said(role));
    if (!t || HONORARY.test(said(role)) || AROUND.test(t)) return "";
    if (RESEARCH.test(t.replace(/(?:post|pr[eé])[\s\-‐‑–]*ph\.?\s?d\.?/giu, ""))) return "phd";
    if (OWN.test(t)) return "own";
    if (DOCTOR.test(t) || PROMOTION.test(t) || (THESIS.test(t) && !LOWER.test(t))) return FIELD.test(without(fieldOf(t), BESIDE_MEDICINE)) ? "own" : "phd";
    return "";
}

/** Surely no research doctorate, by the whole of the text: an honorary degree by its name; a physician's, a dentist's, a pharmacist's, a
 *  veterinary's or a lawyer's by its plain name or letters; a supervisor's or a jury's work; a master's thesis. */
const END = "\\s*(?:[,;(\\[].*)?$", MEDICINE = "(?:medicine|m[ée]decine|medicina|medizin|zahnmedizin|tiermedizin|surgery|chirurgie|chirurgia|dentistry|dental surgery|dental medicine|pharmacy|pharmacie|farmacia|pharmazie|physical therapy|optometry|chiropractic|osteopathy|osteopathic medicine|podiatric medicine)";
const NOT = [
    re("honoris", "ad honorem", "honorific", "honorífic", "honorair", "honorary\\s+(?:doct|ph\\.?\\s?d|d\\.|degree|ll|md)", "[,(]\\s*(?:honorary|hon\\.?)\\s*\\)?$", "ehren(?:doktor|promotion|würde)", "doktorehren", "名誉", "名譽", "荣誉", "榮譽", "명예", "почетн", "почётн", "فخري", "[\\s,(]h\\.?\\s?c\\.?\\s*\\)?$", "^dr\\.?\\s+(?:h\\.?\\s?c|e\\.\\s?h)\\."),
    re("^(?:m\\.?\\s?d|j\\.?\\s?d|d\\.?\\s?d\\.?\\s?s|d\\.?\\s?m\\.?\\s?d|d\\.?\\s?v\\.?\\s?m|pharm\\.?\\s?d|dr\\.?\\s?med(?:\\.?\\s(?:dent|vet))?|ed\\.?\\s?d|d\\.?\\s?b\\.?\\s?a|ll\\.?\\s?d|psy\\.?\\s?d|dr\\.?\\s?p\\.?\\s?h)\\.?" + END, "^juris doctor(?:ate)?" + END, "^th[eè]se d['’]exercice",
        "^(?:doctor (?:of|in)|docteure? (?:en|de)|doctorat (?:en|de|d['’][ée]tat en)|doktor der|dottor(?:e|essa) in) (?:general |veterinary |human )?" + MEDICINE + "(?:\\s+(?:and|et|e|und)\\s+" + MEDICINE + "|\\s+(?:générale|vétérinaire|dentaire|veterinaria))?" + END,
        "^doctor of (?:education|laws?|business administration|musical arts|public health|ministry|divinity)" + END),
    re("^(?:ph\\.?\\s?d\\.?|doctoral|doctorate|doctorat)\\s+(?:thesis\\s+)?(?:superviso|advis[oe]r|examiner|jury)\\p{L}*$", "^(?:superviso|advis[oe]r|examiner|encadr|jury|membre du jury)\\p{L}*(?:\\s+(?:of|for|de|du|des)\\s[^;:,.]*)?$", "^th[eè]se\\s+de\\s+(?:master|ma[iî]trise|licence|bachelor)(?!\\p{L})"),
];
/** The only ones for which what was saved as a PhD is taken away. In doubt it stays. */
export const wvDegreeNot = (role: unknown): boolean => wvDegreeOf(role) !== "phd" && NOT.some((x) => x.test(said(role)));

const BEFORE = /(?<!(?<!\p{L})(?:post|pr[eé])[\s\-‐‑–]*)\b(ph\.?\s?d|d\.?\s?phil|doctor|doctorat|doctorate|doctoral|dr\.?\s?rer|th[eè]se)\b/iu;
/** Until 1.4.0-beta.3 this was read as a PhD: what a record saved then may have to give back (people-asked.ts). */
export const wvDegreeBefore = (role: unknown): boolean => BEFORE.test(typeof role === "string" ? role : "");
