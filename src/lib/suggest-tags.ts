// The tags the Suggested tab is based on (modules/suggested-base.ts): one, or several, of which a paper has all or at least one (MJT
// 2026-12-27, "Can I also do based on a tag, or several tags?"). Pure: no Zotero, no document.
//
// One tag is kept as it always was, `tag`. Several are `tags`, `any` for at least one of them, and `tag` is the first: a Weavero that
// knows one tag alone opens the tab on that one.

import type { WvSgBase } from "../modules/suggested-base";

const clean = (l: unknown): string[] => (Array.isArray(l) ? Array.from(new Set(l.filter((t): t is string => typeof t === "string" && !!t))) : []);

/** The tags of `b`, each once; of a damaged record, the one it always had. */
export function wvSgTagsOf(b: { tag?: string; tags?: string[] }): string[] {
    const l = clean(b.tags);
    return l.length > 1 ? l : clean([b.tag]).length ? clean([b.tag]) : l;
}
/** Is one of them enough? */
export const wvSgTagsAny = (b: { tag?: string; tags?: string[]; any?: boolean }): boolean => b.any === true && wvSgTagsOf(b).length > 1;
/** The base on `names` of library `lib`; null for none. */
export function wvSgTagBase(lib: number, names: Iterable<string>, any: boolean): WvSgBase | null {
    const l = clean(Array.from(names));
    if (!l.length) return null;
    return l.length === 1 ? { kind: "tag", lib, tag: l[0] } : { kind: "tag", lib, tag: l[0], tags: l, ...(any ? { any: true } : {}) };
}
/** The same for two bases on the same tags, in whatever order they were ticked. */
export const wvSgTagsKey = (b: { tag?: string; tags?: string[]; any?: boolean }): string => JSON.stringify([wvSgTagsOf(b).sort(), wvSgTagsAny(b)]);

/** `by`: the papers of each tag. Those in all of them, or in one at least. */
export function wvSgTagsPapers(by: ReadonlyArray<ReadonlySet<number>>, any: boolean): number[] {
    if (any) return Array.from(new Set(by.flatMap((s) => Array.from(s))));
    const first = by.slice().sort((a, b) => a.size - b.size)[0];
    return first ? Array.from(first).filter((id) => by.every((s) => s.has(id))) : [];
}
