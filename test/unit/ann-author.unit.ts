import { assert } from "chai";
import { wvAnnotationAuthor } from "../../src/lib/ann-author";

describe("who an annotation is by (lib/ann-author.ts)", () => {
    const G = globalThis as unknown as { Zotero?: unknown };
    let was: unknown;
    before(() => { was = G.Zotero; G.Zotero = { Users: { getName: (id: number) => (id === 7 ? "Uploader" : false) } }; });
    after(() => { G.Zotero = was; });
    const group = { libraryType: "group" };
    // [case, annotation, the name Zotero shows, the name with who added it]
    const CASES: [string, object, string, string][] = [
        ["a name of its own", { annotationAuthorName: "PDF Author", createdByUserID: 7, library: group }, "PDF Author", "PDF Author"],
        ["made by a user, in a group", { createdByUserID: 7, library: group }, "Uploader", "Uploader"],
        ["came in the file without a name", { annotationIsExternal: true, createdByUserID: 7, library: group }, "", "Uploader"],
        ["a user without a stored name", { createdByUserID: 8, library: group }, "", ""],
        ["a name of spaces alone", { annotationAuthorName: " ", createdByUserID: 7, library: group }, " ", "Uploader"],
        ["in My Library", { createdByUserID: null, library: { libraryType: "user" } }, "", ""],
    ];
    for (const [what, ann, shown, adder] of CASES) it(what, () => assert.deepEqual([wvAnnotationAuthor(ann), wvAnnotationAuthor(ann, true)], [shown, adder]));
});
