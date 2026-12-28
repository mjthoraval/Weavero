// What a degree is, from the words an ORCID record prints for it (peoplefix357, the review of 2026-12-27, P6). ORCID has no kind of
// degree, only this text, in any language. Three answers:
//   "phd"  a research doctorate;
//   "own"  another doctor's degree (medicine, law, pharmacy...): shown under the name ORCID prints, never as a PhD;
//   ""     anything else: an honorary degree, which is no study of theirs, and whatever is not recognised. Never made a PhD.
// Pure.

/** A word alone: \b knows the letters of English only. */
const word = (s: string): string => "(?<![\\p{L}\\p{M}])(?:" + s + ")(?![\\p{L}\\p{M}])";
const re = (...parts: string[]): RegExp => new RegExp(parts.join("|"), "iu");

const HONORARY = re("honoris", "honorar", "honorific", "honorífic", "honorair", "ad honorem", "ehren", "名誉", "名譽", "荣誉", "榮譽", "명예", "почетн", "почётн", "فخري",
    word("hon\\.?"), word("h\\.?\\s?c\\.?"), word("e\\.\\s?h\\."));
/** Work around a doctorate, or a study before or after one. */
const AROUND = re("superviso", "advisor", "adviser", "encadr", "examiner", "\\bjury\\b", "博士[后後](?!期)", "博士前", "박사\\s?후");
/** A research doctorate, whatever its field. */
const RESEARCH = re(word("ph\\.?\\s?d\\.?s?"), word("d\\.?\\s?phil\\.?"), "doctor of philosophy", word("dr\\.?\\s?(?:rer|phil|sc|techn)\\.?"), word("dr\\.?[\\s-]*ing\\.?"), "doktor[\\s-]*ingenieur",
    word("doctorados?"), word("doutorados?"), word("doutoramentos?"), word("dottorat[oi]"), "dottor(?:e|essa) di ricerca",
    "доктор философии", "博士(?![后後前])", "博士後期", "박사(?!\\s?후)", "دكتورا[هة]", "διδακτορικ");
/** The other doctor's degrees, and the fields that make a doctor's degree one of them. */
const OWN = re(word("m\\.?\\s?d\\.?"), word("j\\.?\\s?d\\.?"), word("d\\.?\\s?d\\.?\\s?s\\.?"), word("d\\.?\\s?m\\.?\\s?d\\.?"), word("d\\.?\\s?v\\.?\\s?m\\.?"), word("pharm\\.?\\s?d\\.?"), word("psy\\.?\\s?d\\.?"), word("dr\\.?\\s?med\\.?"), "d['’]exercice", word("juris"),
    word("ed\\.?\\s?d\\.?"), word("d\\.?\\s?b\\.?\\s?a\\.?"), word("ll\\.?\\s?d\\.?"), word("d\\.?\\s?m\\.?\\s?a\\.?"), word("dr\\.?\\s?p\\.?\\s?h\\.?"),
    "doctor(?:ate)? (?:of|in) (?:education|laws?|juridical|business|musical|music|ministry|divinity|theology|letters|humane|public health|public administration|social work)");
const FIELD = re("medic", "medizin", "médec", "médic", "surg", "chirurg", "cirug", "dental", "dentist", "odontolog", "pharma", "farmac", "veterin", "vétérin", "tierärzt", "optometr", "osteopath", "chiropract", "podiatr", "audiolog", "physical therapy", "nursing practice");
/** A doctor's degree, by a word that needs its field. "Dottore" alone is Italy's first degree. "Promotion" is one in German; in
 *  English it is a step in a post. */
const DOCTOR = re("(?<!(?:post|pr[eé])[\\s\\-‐‑–]*)" + word("doctor|doctora|doctorat|doctoraat|doctorate|doctoral|docteure?|doctorant[es]?|doutora?|doktor|doktorat|doktorgrad|doktorand(?:in)?|doktorsexamen|doktorsgrad|doktora"), "^\\s*promotion(?:\\s+(?:in|zum|zur|an)\\s.*)?$");
const THESIS = re(word("th[eè]se")), LOWER = re("master", "ma[iî]trise", "bachelor", "licen[cs]e", "habilitation");

export function wvDegreeOf(role: unknown): "phd" | "own" | "" {
    const t = typeof role === "string" ? role.normalize("NFC").trim() : "";
    if (!t || HONORARY.test(t) || AROUND.test(t)) return "";
    if (RESEARCH.test(t.replace(/(?:post|pr[eé])[\s\-‐‑–]*ph\.?\s?d\.?/giu, ""))) return "phd";
    if (OWN.test(t)) return "own";
    if (DOCTOR.test(t) || (THESIS.test(t) && !LOWER.test(t))) return FIELD.test(t) ? "own" : "phd";
    return "";
}

const BEFORE = /(?<!(?<!\p{L})(?:post|pr[eé])[\s\-‐‑–]*)\b(ph\.?\s?d|d\.?\s?phil|doctor|doctorat|doctorate|doctoral|dr\.?\s?rer|th[eè]se)\b/iu;
/** Until 1.4.0-beta.3 this was read as a PhD: what a record saved then may have to give back (people-asked.ts). */
export const wvDegreeBefore = (role: unknown): boolean => BEFORE.test(typeof role === "string" ? role : "");
