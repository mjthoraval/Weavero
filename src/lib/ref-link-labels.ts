// The links a journal prints on a line of their own under each reference ("Publisher Full Text", "PubMed Abstract | Free Full Text",
// "Reference Source"; F1000Research): where they stand, they end the entry. Zotero makes a paragraph or a heading of each, and of an
// entry one paragraph or several, few of them marked as references. For lib/ref-list.ts, which reads the list with its entries put together.

interface LlNode {
    type?: string; text?: unknown; content?: Array<LlNode | null>; flowClass?: string;
    reference?: unknown; nextPart?: number[]; previousPart?: number[];
}
interface LlBlock { n: LlNode; path: number[]; text: string }

/** A line of such links and nothing else. */
export const WV_LINK_WORDS = /^\W*(?:(?:pubmed\s+abstract|publisher\s+full\s+text|free\s+full\s+text|reference\s+source)\W*)+$/i;
/** ... at the start of a paragraph that goes on with the next entry, and at the end of an entry's own. */
const LINK_FIRST = /^\W*(?:(?:pubmed\s+abstract|publisher\s+full\s+text|free\s+full\s+text|reference\s+source)\W*)+(?=[\p{L}\p{N}])/iu;
const LINK_LAST = /(?:full\s+text|pubmed\s+abstract|reference\s+source)\W*$/i;
/** As many of them in a list are its way of printing. */
const LINKS_MIN = 5;
/** An entry that has its year ("n.d." too) and ends: the next paragraph, when it opens with names and a colon, is another one, also without a link between them. */
const HAS_YEAR = /(?<!\d)(?:1[5-9]|20)\d\d(?!\d)|(?<!\p{L})n\.\s?d\./iu, ENDS = /[.)\]。\d]\s*$/;
/** Its authors (or its office) and a colon; not a place and its press, "Olmburg DC: Quay Press; 2012". */
const NAMED = /^[\p{Lu}\p{Lo}「“"][^:\d]{0,400}:/u, PLACE = /^[^:]{2,60}:\s?(?:(?![.?!。]\s)[^;:]){2,120};\s?(?:1[5-9]|20)\d\d/;
/** Where the work stood before, its translation, a comment on it, "Reprinted in: ...": said of the entry above. */
const OF_IT = /^(?:Reprint(?:ed)?(?:\s(?:in|from))?|Translat(?:ed|ion)(?:\s(?:in|from|by\s[^:]{1,80}))?|Comment(?:s|ary)?\s(?:in|on)|Errat(?:um|a)(?:\sin)?|Correct(?:ed|ion)(?:\sin)?|In)\s?:/u;
const opens = (t: string): boolean => NAMED.test(t) && !PLACE.test(t) && !OF_IT.test(t);
/** What may stand between two paragraphs of an entry and is none of it. */
const NO_TEXT = new Set(["image", "caption", "figure", "math", "table"]);
/** An entry has no more paragraphs than this. */
const PARTS_MAX = 5;

/** The authors such a list opens an entry with, and their colon, after the end of another: "Alder AB, Birch C, et al.:", "雨山 川子:". */
const NEXT = /(?<=[\p{N}\p{L}][.)]\.?\s)(?=(?:(?:\p{Lu}[\p{L}'’-]+\s){1,3}\p{Lu}{1,3}(?:,\s(?:\p{Lu}[\p{L}'’-]+\s){1,3}\p{Lu}{1,3}){0,8}(?:,\set\sal\.?)?|\p{Lo}[\p{Lo}\s,・]{1,40})\s?:)/gu;
/** Where the text of a row of such a list goes on with another entry: both have their year. */
export function wvLinkListNext(text: string): number[] {
    const out: number[] = [];
    for (const m of text.matchAll(NEXT)) if (HAS_YEAR.test(text.slice(out[out.length - 1] || 0, m.index)) && HAS_YEAR.test(text.slice(m.index)) && !PLACE.test(text.slice(m.index))) out.push(m.index!);
    return out;
}

const textOf = (n: LlNode): string => (typeof n.text === "string" ? n.text : (n.content || []).map((c) => (c ? textOf(c) : "")).join(""));

/** `s` with the entries of such a list put together (`nextPart`) and marked as references, or `s` itself. Only between two of its
 *  links, or its heading and the first: what follows the last one is left as it is. `isTitle`: is this heading the references'?
 *  `labelled`: does this text begin with a number of the list's own? Then the numbers say where an entry begins. */
export function wvPartsByLinks<S>(s: S, isTitle: (text: string) => boolean, labelled: (text: string) => boolean): S {
    const root = s as unknown as LlNode | null;
    if (!root || !Array.isArray(root.content)) return s;
    const blocks: LlBlock[] = [];
    const walk = (n: LlNode | null, path: number[]) => {
        if (!n || !Array.isArray(n.content) || (n.flowClass && /^(?:excluded|auxiliary)$/.test(n.flowClass)) || NO_TEXT.has(n.type || "")) return;
        if (n.content.some((c) => c && typeof c.text === "string")) blocks.push({ n, path, text: textOf(n).trim() });
        else n.content.forEach((c, i) => walk(c, [...path, i]));
    };
    root.content.forEach((n, i) => walk(n, [i]));
    const isLink = (b: LlBlock) => b.text.length < 200 && WV_LINK_WORDS.test(b.text);
    if (blocks.filter(isLink).length < LINKS_MIN) return s;
    const change = new Map<LlNode, Partial<LlNode>>();
    for (let h = 0; h < blocks.length; h++) {
        if (blocks[h].n.type !== "heading" || !isTitle(blocks[h].text)) continue;
        let end = h + 1;
        while (end < blocks.length && (blocks[end].n.type !== "heading" || isLink(blocks[end]))) end++;
        const list = blocks.slice(h + 1, end), links = list.filter(isLink).length;
        if (links < LINKS_MIN || labelled(list[0].text)) continue;
        let parts: LlBlock[] = [], text = "";
        const close = () => {
            parts.forEach((b, i) => change.set(b.n, { reference: true, previousPart: i ? parts[i - 1].path : undefined, nextPart: i + 1 < parts.length ? parts[i + 1].path : undefined }));
            parts = []; text = "";
        };
        // Zotero itself joined this paragraph to the one before.
        const joined = (b: LlBlock) => !!b.n.previousPart && b.n.previousPart.join() === parts[parts.length - 1].path.join();
        for (const b of list) {
            const link = isLink(b), first = link || !parts.length ? null : LINK_FIRST.exec(b.text);
            if (!link && !first && parts.length && (parts.length >= PARTS_MAX || (HAS_YEAR.test(text) && (ENDS.test(text) || LINK_LAST.test(text)) && opens(b.text) && !joined(b)))) close();
            if (link && !parts.length) continue;
            parts.push(b); text += " " + b.text;
            // The link of the entry before, and the next entry in one paragraph: the reading of the list cuts it there.
            if (first) text = b.text.slice(first[0].length);
            if (link) close();
        }
        h = end - 1;
    }
    if (!change.size) return s;
    const copy = (n: LlNode | null): LlNode | null => {
        if (!n || !Array.isArray(n.content)) return n;
        const c = change.get(n);
        if (c) return { ...n, ...c };
        const content = n.content.map(copy);
        return content.some((x, i) => x !== n.content![i]) ? { ...n, content } : n;
    };
    return copy(root) as unknown as S;
}
