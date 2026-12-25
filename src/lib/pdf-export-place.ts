// Where a PDF exported with its outline may be written (issue #71, MJT 2026-12-09):
// never on a PDF Zotero keeps or links to, nor inside a folder Zotero looks after.
// Pure: the caller resolves links and passes real paths.

export type WvPdfPlaceRefusal = "original" | "linked" | "linked-folder" | "zotero-folder" | "unsure";

export interface WvPdfPlaces {
    /** The PDF being exported. */
    source: string;
    /** The files of linked attachments. */
    linked: readonly string[];
    /** The linked files' base directory ("" = none set). */
    linkedBase: string;
    dataDir: string;
    /** File names differ by more than their case (Linux). */
    caseSensitive: boolean;
}

const plain = (path: string, cs: boolean) => {
    const p = path.normalize("NFC").replace(/[\\/]+/g, "/").replace(/(.)\/$/, "$1");
    return cs ? p : p.toLowerCase();
};

export function wvPdfSamePath(a: string, b: string, caseSensitive: boolean): boolean {
    return !!a && !!b && plain(a, caseSensitive) === plain(b, caseSensitive);
}

export function wvPdfInFolder(path: string, folder: string, caseSensitive: boolean): boolean {
    if (!folder) return false;
    const f = plain(folder, caseSensitive);
    return plain(path, caseSensitive).startsWith(f.endsWith("/") ? f : f + "/");
}

/** Why `dest` is refused, or null. */
export function wvPdfPlaceRefusal(dest: string, p: WvPdfPlaces): WvPdfPlaceRefusal | null {
    if (wvPdfSamePath(dest, p.source, p.caseSensitive)) return "original";
    if (p.linked.some((l) => wvPdfSamePath(dest, l, p.caseSensitive))) return "linked";
    if (wvPdfInFolder(dest, p.dataDir, p.caseSensitive)) return "zotero-folder";
    if (wvPdfInFolder(dest, p.linkedBase, p.caseSensitive)) return "linked-folder";
    return null;
}

export interface WvPdfStat { size: number; lastModified: number; creationTime?: number; type?: string }
/** A file looked at: "absent" = it is not there; "unknown" = no answer (an unreachable drive, no permission). */
export type WvPdfLook = WvPdfStat | "absent" | "unknown";

export interface WvPdfLooker {
    look(path: string): Promise<WvPdfLook>;
    /** The path with its links resolved; asked only of a file that has just answered. */
    real(path: string): string;
    now(): number;
}

/** All the linked files together get this long (ms); after it, the place is refused. */
export const WV_PDF_LINKED_MS = 30000;

/** The drive or share a Windows path is on; "" for the other systems. */
const driveOf = (path: string) => (/^(?:[a-z]:|[\\/]{2}[^\\/]+[\\/]+[^\\/]+)(?=[\\/])/i.exec(path) || [""])[0];

/** Whether the file at `dest` (its real path; `d` = what was read of it), about to be REPLACED, is a linked
 *  attachment's file under another path: a junction, a mapped drive, a link with another name. One look per linked
 *  file, one after the other, those with the same name first; the first that gives no answer ends it ("unsure"), so
 *  an unreachable drive is waited for once. */
export async function wvPdfLinkedTwin(dest: string, d: WvPdfStat, linked: readonly string[], on: WvPdfLooker): Promise<"linked" | "unsure" | null> {
    const leaf = (p: string) => plain(p, false).split("/").pop() || "";
    const name = leaf(dest), all = [...new Set(linked)], end = on.now() + WV_PDF_LINKED_MS;
    const named = all.filter((l) => leaf(l) === name);
    for (const l of named.concat(all.filter((x) => leaf(x) !== name))) {
        if (on.now() > end) return "unsure";
        const f = await on.look(l);
        if (f === "unknown") return "unsure";
        if (f === "absent") {
            // A drive that is not connected says "not there" of its files too.
            const drive = leaf(l) === name && driveOf(l);
            if (drive && typeof await on.look(drive + "\\") === "string") return "unsure";
            continue;
        }
        if (f.size !== d.size || f.lastModified !== d.lastModified) continue;
        // The path first: on macOS with Zotero 10 a link's creation time is the link's own, its size and date the
        // file's (Gecko 140, nsLocalFileUnix.cpp GetCreationTime), so a linked file was taken for another and replaced.
        const real = on.real(l);
        if (wvPdfSamePath(real, dest, !d.creationTime)) return "linked";
        const t = real === l ? f : await on.look(real);
        // No creation time (Linux), or no answer now: nothing tells a file from its copy.
        if (typeof t === "string" || !t.creationTime || !d.creationTime) return "unsure";
        if (t.creationTime === d.creationTime) return "linked";
    }
    return null;
}

export type WvPdfWriteRefusal = "full" | "access" | "busy";

/** What the system said when the new file could not be written, in words we have; null = none of these.
 *  `replacing`: the failed step was putting it in the place of a file (open elsewhere, Windows refuses that). */
export function wvPdfWriteRefusal(message: string, replacing: boolean): WvPdfWriteRefusal | null {
    if (/NO_DEVICE_SPACE|DISK_FULL|device is full/i.test(message)) return "full";
    if (replacing) return "busy";
    return /ACCESS_DENIED|READ_ONLY|NotAllowedError|permission denied/i.test(message) ? "access" : null;
}

/** `path` with a .pdf ending (GTK's file window adds none). */
export function wvPdfWithExtension(path: string): string {
    return /\.pdf$/i.test(path) ? path : path + ".pdf";
}
