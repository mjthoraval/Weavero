// The comment of an annotation's row in the items list, read back from its cell.
//
// Weavero's own things stand INSIDE that cell beside the text: the name of the member who added the
// annotation, the link, related, links and backlinks icons. Read with `cell.textContent`, the name became
// part of the comment -- "great point" by Wvada showed as "great pointWvada", and a comment ending in a
// link opened the address with the name at its end (2026-12-26; guard test/row-badge-comment.spec.js).
// So nothing reads the cell's own textContent: every reader goes through here.

const WRAP = "wv-text-wrap";
const OURS = ["wv-annotation-added-by", "wv-tree-icon", "wv-tree-rel-icon", "wv-tree-lk-icon", "wv-tree-bl-icon"];

type CellNode = { textContent: string | null; classList?: { contains(c: string): boolean } };
type Cell = { getAttribute(name: string): string | null; childNodes: ArrayLike<CellNode> };

/** The comment as Weavero kept it when it drew the cell (`data-comment-text`), else the text it drew, else
 *  what Zotero wrote there, without Weavero's own elements. */
export function wvCommentCellText(cell: Cell): string {
    const kept = cell.getAttribute("data-comment-text");
    if (kept) return kept;
    const nodes = Array.from(cell.childNodes), has = (n: CellNode, c: string) => !!n.classList && n.classList.contains(c);
    const wrap = nodes.find((n) => has(n, WRAP));
    const text = wrap ? wrap.textContent || "" : nodes.filter((n) => !OURS.some((c) => has(n, c))).map((n) => n.textContent || "").join("");
    // The link icon as a character at the end, which such a cell may still hold.
    return text.replace(/[\s\u00A0]*🔗\s*$/, "").trim();
}
