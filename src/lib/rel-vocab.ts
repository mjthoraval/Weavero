// Typed relations, phase 0: the VOCABULARY -- the fixed list of relation types
// (plan: the private work/typed-relations-plan-phase01-2026-12-08.md §5.1,
// approved for phase 0 by MJT 2026-12-08). Pure: no Zotero, no DOM
// (test/unit/rel-vocab.unit.ts).
//
// One entry per type, stored in its CANONICAL direction only ("partOf"); the
// inverse ("hasPart") is a view, derived when read, never stored. A symmetric
// type is its own inverse. Fixed, not user-defined (research §6.2: a user
// vocabulary would need a synced home). Adding a type is adding a row here: no
// code path names a type except the readers of the Researchers' link.* facts
// (lib/rel-people.ts) and the inference (lib/rel-infer.ts).
//
// Kinds of ends, the store's `kind` (lib/rel-store.ts): "item" (a Zotero item,
// library + key), "person" (people.json's "p…" id), "org" and "work" (reserved
// for the knowledge graph the store grows into, MJT's Q1, 2026-12-08).

export type WvTrKind = "item" | "person" | "org" | "work";
export const WV_TR_KINDS: readonly WvTrKind[] = ["item", "person", "org", "work"];

/** The outside vocabularies a type is read from or written to later (import,
 *  export): the term of the CANONICAL direction, then the inverse's. */
export type WvTrMapKey = "dcterms" | "datacite" | "crossref" | "wikidata" | "biblatex" | "schema" | "ror" | "openreview";

export interface WvTrType {
    /** Canonical, the one stored: "partOf". */
    key: string;
    /** The derived view's key: "hasPart"; the key itself for a symmetric type. */
    inverse: string;
    symmetric: boolean;
    /** Drawn as a tree (book > chapters, advisor > students); a new record is
     *  refused when it would close a cycle (lib/rel-graph.ts). */
    hierarchical: boolean;
    transitive: boolean;
    /** The kinds the `from` end and the `to` end may be. */
    domain: readonly WvTrKind[];
    range: readonly WvTrKind[];
    /** Both ends must be of the same kind ("related": an item to an item, a
     *  person to a person). */
    sameKind?: boolean;
    /** The relation may carry years ("2010–2014", people-record.ts format). */
    years: boolean;
    /** Roles a record may carry ("co": a co-advisor). */
    roles?: readonly string[];
    /** weavero.ftl ids of the label read from the `from` end, and from the `to`
     *  end. Phase 1 adds the messages (plan §6.5); phase 0 ships no string. */
    l10n: string;
    l10nInverse: string;
    /** Outside terms: [canonical, inverse] (one term for a symmetric type). */
    map: Partial<Record<WvTrMapKey, readonly string[]>>;
}

const ITEM: readonly WvTrKind[] = ["item"];
const PERSON: readonly WvTrKind[] = ["person"];

// Terms from the research's crosswalk (research §5, sources in
// work/typed-relations-2026-12-08/standards.md).
export const WV_TR_TYPES: readonly WvTrType[] = [
    {
        key: "partOf", inverse: "hasPart", symmetric: false, hierarchical: true, transitive: true,
        domain: ITEM, range: ITEM, years: false,
        l10n: "weavero-tr-part-of", l10nInverse: "weavero-tr-contains",
        map: {
            dcterms: ["isPartOf", "hasPart"], datacite: ["IsPartOf", "HasPart"], crossref: ["isPartOf", "hasPart"],
            wikidata: ["P1433", "P7087"], schema: ["isPartOf", "hasPart"],
        },
    },
    {
        // Zotero's Related (dc:relation), and the Researchers' link.linked.
        key: "related", inverse: "related", symmetric: true, hierarchical: false, transitive: false,
        domain: WV_TR_KINDS, range: WV_TR_KINDS, sameKind: true, years: false,
        l10n: "weavero-tr-related", l10nInverse: "weavero-tr-related",
        map: { dcterms: ["relation"], crossref: ["relation"], biblatex: ["related"], ror: ["related"] },
    },
    {
        // link.advisor, link.coadvisor (role "co"), link.student.
        key: "advisorOf", inverse: "advisedBy", symmetric: false, hierarchical: true, transitive: false,
        domain: PERSON, range: PERSON, years: true, roles: ["co"],
        l10n: "weavero-tr-advisor-of", l10nInverse: "weavero-tr-advised-by",
        // OpenReview's "PhD Advisor" has an inverse whose exact name the research
        // did not read: left out until it is checked.
        map: { wikidata: ["P185", "P184"] },
    },
    {
        // link.postdoc.
        key: "hostOf", inverse: "postdocWith", symmetric: false, hierarchical: true, transitive: false,
        domain: PERSON, range: PERSON, years: true,
        l10n: "weavero-tr-host-of", l10nInverse: "weavero-tr-postdoc-with",
        // Wikidata P1066 and OpenReview's "Postdoc Advisor" are INFERRED or
        // one-sided in the research (§5): none mapped until checked.
        map: {},
    },
    {
        // link.lab.
        key: "colleague", inverse: "colleague", symmetric: true, hierarchical: false, transitive: false,
        domain: PERSON, range: PERSON, years: true,
        l10n: "weavero-tr-colleague", l10nInverse: "weavero-tr-colleague",
        map: { schema: ["colleague"], openreview: ["Coworker"] },
    },
];

const BY_KEY = new Map<string, WvTrType>(WV_TR_TYPES.map((t) => [t.key, t]));
const BY_INVERSE = new Map<string, WvTrType>(WV_TR_TYPES.filter((t) => !t.symmetric).map((t) => [t.inverse, t]));

/** Every key a view may carry: the canonical keys, then the inverses of the
 *  types that are not symmetric. */
export const WV_TR_ALL_KEYS: readonly string[] = [
    ...WV_TR_TYPES.map((t) => t.key),
    ...WV_TR_TYPES.filter((t) => !t.symmetric).map((t) => t.inverse),
];

/** The type stored under this canonical key, or null. */
export function wvTrType(key: string): WvTrType | null {
    return BY_KEY.get(key) || null;
}

/** A key read in either direction: the type, and whether `key` names its
 *  inverse (the ends are then swapped to store it). Null for an unknown key. */
export function wvTrResolve(key: string): { type: WvTrType; inverse: boolean } | null {
    const t = BY_KEY.get(key);
    if (t) return { type: t, inverse: false };
    const i = BY_INVERSE.get(key);
    return i ? { type: i, inverse: true } : null;
}

/** The key of the other direction: partOf <-> hasPart; a symmetric key is its
 *  own; null for an unknown key. */
export function wvTrInverseKey(key: string): string | null {
    const r = wvTrResolve(key);
    if (!r) return null;
    return r.inverse ? r.type.key : r.type.inverse;
}

/** The weavero.ftl id of a key's label, in either direction; null for an unknown key. */
export function wvTrL10nId(key: string): string | null {
    const r = wvTrResolve(key);
    if (!r) return null;
    return r.inverse ? r.type.l10nInverse : r.type.l10n;
}

/** Whether a `from` end of kind `a` and a `to` end of kind `b` fit the type. */
export function wvTrKindsFit(t: WvTrType, a: WvTrKind, b: WvTrKind): boolean {
    if (!t.domain.includes(a) || !t.range.includes(b)) return false;
    return !t.sameKind || a === b;
}
