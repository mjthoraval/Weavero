// Who an annotation is by. Three places spelled it out, and the reader funnel's "Added By" took the user who added the
// item instead: its chip named the uploader, and Zotero's filter, which compares the name shown on the annotation,
// hid the very annotations the chip announced (2026-12-27).

interface AnnBy { annotationAuthorName?: string | null; annotationIsExternal?: boolean; createdByUserID?: number | null; library?: { libraryType?: string } | null }

const userName = (id: number | null | undefined): string => {
    try { return (id && (Zotero as unknown as { Users: { getName(id: number): string | false | undefined } }).Users.getName(id)) || ""; } catch (e) { return ""; }
};

/** The name Zotero shows on an annotation and filters by (xpcom/annotations.js toJSONSync): the one stored in it, else, in a
 *  group, of the user who made it; none for one that came in the file without a name. `adder`: then, too, whoever added it (also for a name of spaces alone). */
export function wvAnnotationAuthor(ann: AnnBy, adder = false): string {
    const own = ann.annotationAuthorName;
    if (own && (!adder || own.trim())) return own;
    if (!adder && (ann.annotationIsExternal || !ann.library || ann.library.libraryType !== "group")) return "";
    return userName(ann.createdByUserID);
}
