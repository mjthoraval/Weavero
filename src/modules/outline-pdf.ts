// Module: "Export PDF with Outline…" (issue #71, first part; MJT 2026-12-09 Q4-Q9, writer
// chosen 2026-12-22: "Our own code"). From the outline source chip's right-click menu, it
// writes a NEW PDF, where the user chooses, holding the outline the pane shows.
//
// - The PDF in Zotero is only ever READ. The new file is built beside its destination, read
//   again and compared, then renamed onto its name; whatever fails removes it.
// - A PDF an outline cannot be added to safely (encrypted, signed, certified, XFA, damaged:
//   lib/pdf-append.ts WvPdfRefusal) is refused before anything is asked.
// - Refused places (lib/pdf-export-place.ts): the original, a linked attachment's file, the
//   linked files' base directory, Zotero's data directory. A file that exists is replaced
//   only when the system's own window asked (FilePicker returnReplace), and once it is known
//   to be no linked attachment's file under another path (wvPdfLinkedTwin).
// - "Include Zotero annotations" is never ticked by itself (Q5). Ticked, Zotero writes them
//   (Zotero.PDFWorker.export, into a folder of Weavero's own in the profile) and the outline goes on
//   that file. What a crash left there is removed at the next start (_wvOpdfSweep).
// - Nothing is written to a library, and no record of the export is kept.

import { wvStr, wvZoteroMenuText } from "../lib/l10n";
import { WvPdfRefusal, wvPakoInflate, wvPdfOutlineUpdate, wvPdfSignatureMarks, wvReadPdf, wvSameBytes } from "../lib/pdf-append";
import type { WvPako, WvPdfFile } from "../lib/pdf-append";
import { wvPdfOutline } from "../lib/pdf-outline-map";
import type { WvOutlineEntry } from "../lib/pdf-outline-map";
import { wvPdfLinkedTwin, wvPdfPlaceRefusal, wvPdfSamePath, wvPdfWithExtension, wvPdfWriteRefusal } from "../lib/pdf-export-place";
import type { WvPdfLook, WvPdfPlaceRefusal, WvPdfStat, WvPdfWriteRefusal } from "../lib/pdf-export-place";
import { wvStoreRetry } from "../lib/store";
import { wvSleep } from "../lib/timers";

interface WvOpdfAnnotation { annotationIsExternal: boolean }
interface WvOpdfAtt {
    id: number; libraryID: number; attachmentFilename: string;
    isPDFAttachment(): boolean;
    getAnnotations(): WvOpdfAnnotation[];
    getFilePathAsync(): Promise<string | false>;
}
/** Zotero's main window: its loader has pako. */
interface WvOpdfWindow { require?(id: string): WvPako }
interface WvOpdfReader {
    _type?: string; _window?: WvOpdfWindow;
    _wvOutlineCache?: { source?: string; tree?: unknown[]; alts?: Record<string, unknown[] | undefined> } | null;
    _wvOpdfBusy?: boolean;
}
interface WvOpdfFile { path: string; normalize(): void; exists(): boolean; parent: WvOpdfFile | null; leafName: string; append(name: string): void }
interface WvOpdfPicker {
    modeSave: number; returnOK: number; returnReplace: number;
    defaultString: string; defaultExtension: string; file: string;
    init(win: unknown, title: string, mode: number): void;
    appendFilter(title: string, filter: string): void;
    show(): Promise<number>;
}

declare const Zotero: {
    isWin: boolean; isMac: boolean;
    debug(s: string): void;
    getMainWindow(): WvOpdfWindow | null;
    DataDirectory: { dir: string };
    Prefs: { get(k: string): unknown };
    Libraries: { get(id: number): { libraryType: string } | false };
    Attachments: { LINK_MODE_LINKED_FILE: number; resolveRelativePath(p: string): string | false };
    DB: { columnQueryAsync(sql: string, params: unknown[]): Promise<string[]> };
    File: { pathToFile(p: string): WvOpdfFile; reveal(p: string): Promise<void> };
    PDFWorker: { export(itemID: number, path: string, isPriority: boolean): Promise<number> };
    Utilities: { randomString(n: number): string };
};
declare const Services: {
    startup: { getStartupInfo(): { process?: Date } };
    prompt: {
        BUTTON_POS_0: number; BUTTON_POS_1: number; BUTTON_TITLE_IS_STRING: number; BUTTON_TITLE_CANCEL: number;
        alert(win: unknown, title: string, body: string): void;
        confirmEx(win: unknown, title: string, body: string, flags: number, b0: string | null, b1: string | null,
            b2: string | null, check: string | null, state: { value: boolean }): number;
    };
};
declare const IOUtils: {
    read(path: string): Promise<Uint8Array>;
    write(path: string, data: Uint8Array, o: { mode: string; flush?: boolean }): Promise<number>;
    move(from: string, to: string, o: { noOverwrite: boolean }): Promise<void>;
    remove(path: string, o: { ignoreAbsent: boolean; recursive?: boolean }): Promise<void>;
    exists(path: string): Promise<boolean>;
    getChildren(path: string, o: { ignoreAbsent: boolean }): Promise<string[]>;
    stat(path: string): Promise<WvPdfStat>;
    makeDirectory(path: string): Promise<void>;
};
declare const PathUtils: { localProfileDir: string; join(...p: string[]): string; filename(p: string): string; parent(p: string): string | null; isAbsolute(p: string): boolean };
declare const ChromeUtils: { importESModule(url: string): { FilePicker: new () => WvOpdfPicker } };

/** What this module calls of the rest of the plugin. */
interface WvOpdfHost {
    _wvReaderAtt(reader: unknown): { libraryID: number; itemKey: string; att: WvOpdfAtt } | null;
    _wvOutlineDoc(libraryID: number, itemKey: string): { entries?: WvOutlineEntry[] } | null;
    _wvOutlineFlattenTree(tree: unknown[]): WvOutlineEntry[];
    _wvOutlineForCopy(reader: unknown): Promise<unknown>;
    _wvOutlineNoteNotDone(reader: unknown, why: "loading" | "changed"): void;
    _wvReaderPanelNote(idoc: unknown, text: string, action?: { tip: string; run: () => void }): void;
}

/** The whole file is held in memory, twice while it is checked. */
const MAX_BYTES = 1024 ** 3;
/** How long one linked file is waited for (ms): an unreachable network drive can take minutes to say so. */
const LOOK_MS = 5000;
/** The new file is written in pieces of this size: IOUtils.write copies its piece on the main thread. */
const PIECE = 8 * 1024 ** 2;
/** A pass over a whole file gives the main thread back after this long (ms). */
const SLICE_MS = 8;

/** Where Zotero's annotated copy waits for its outline: a folder of Weavero's own, one per profile, so that no other
 *  Zotero writes there; in it, a folder per export. */
const scratchRoot = () => PathUtils.join(PathUtils.localProfileDir, "weavero-pdf");
const SCRATCH = /^export-[0-9A-Za-z]{8}$/;

type WvOpdfReason = WvPdfRefusal["code"] | "missing";
class WvOpdfRefused extends Error { constructor(readonly code: WvOpdfReason) { super(code); } }

/** The new file could not be written; the system's own words are in the debug log. */
class WvOpdfNotWritten extends Error { constructor(readonly why: WvPdfWriteRefusal, readonly file: string, message: string) { super(message); } }

/** Not `instanceof Error`: IOUtils throws another global's DOMException. */
const said = (e: unknown) => {
    const m = typeof e === "object" && e ? (e as { message?: unknown }).message : e;
    return typeof m === "string" && m ? m : "unknown error";
};

/** The kind of a DOMException ("NotAllowedError"). */
const kind = (e: unknown) => {
    const n = typeof e === "object" && e ? (e as { name?: unknown }).name : "";
    return typeof n === "string" ? n : "";
};

export interface WvOpdfQuestion { entries: number; noPlace: number; pastEnd: number; hadOutline: boolean; annotations: number; group: boolean }
export interface WvOpdfPlace { path: string; replace: boolean }

/** Runs a pass over a whole file in slices; `each` gets every step's result and stops it with false. */
async function inSlices<T>(steps: Iterable<T>, each: (r: T) => boolean): Promise<void> {
    let since = Date.now();
    for (const r of steps) {
        if (!each(r)) return;
        if (Date.now() - since >= SLICE_MS) { await wvSleep(0); since = Date.now(); }
    }
}

/** Reads with the pako of Zotero's main window. */
async function readPdf(bytes: Uint8Array): Promise<WvPdfFile> {
    const marks: number[] = [];
    await inSlices(wvPdfSignatureMarks(bytes), (hits) => { marks.push(...hits); return true; });
    const w = Zotero.getMainWindow();
    if (!w || !w.require) throw new Error("no main window");
    return wvReadPdf(bytes, wvPakoInflate(w.require("pako")), marks);
}

/** The path with its links resolved (a file that does not exist yet: its folder's). */
function realPath(path: string): string {
    try {
        const f = Zotero.File.pathToFile(path);
        if (f.exists()) { f.normalize(); return f.path; }
        const dir = f.parent;
        if (!dir || !dir.exists()) return path;
        dir.normalize();
        dir.append(f.leafName);
        return dir.path;
    }
    catch (e) { return path; }
}

/** The same file or folder under two names, where normalize() does not resolve links (Windows junctions, mapped drives). */
async function sameOnDisk(a: string, b: string): Promise<boolean> {
    try {
        const [x, y] = await Promise.all([IOUtils.stat(a), IOUtils.stat(b)]);
        return !!x.creationTime && x.creationTime === y.creationTime && x.lastModified === y.lastModified && x.size === y.size;
    }
    catch (e) { return false; }
}

async function linkedFiles(): Promise<string[]> {
    const rows = await Zotero.DB.columnQueryAsync("SELECT path FROM itemAttachments WHERE linkMode=? AND path IS NOT NULL", [Zotero.Attachments.LINK_MODE_LINKED_FILE]);
    return rows.map((p) => p.startsWith("attachments:") ? Zotero.Attachments.resolveRelativePath(p) || "" : p).filter(Boolean);
}

class _OutlinePdfMixin {
    /** The entries the pane shows for `source`; none where there is nothing to export: not a PDF, the file's own
     *  outline (it has it already), Reading Mode's (no places in the PDF). */
    _wvOpdfEntries(reader: WvOpdfReader, source: string | undefined): WvOutlineEntry[] {
        const P = this as unknown as WvOpdfHost;
        try {
            if (!reader || (reader._type || "pdf") !== "pdf") return [];
            if (source === "weavero") {
                const att = P._wvReaderAtt(reader);
                const d = att && P._wvOutlineDoc(att.libraryID, att.itemKey);
                return (d && d.entries) || [];
            }
            if (source !== "extracted" && source !== "zotero") return [];
            const c = reader._wvOutlineCache;
            const tree = c && ((c.alts && c.alts[source]) || (c.source === source ? c.tree : null));
            return tree ? P._wvOutlineFlattenTree(tree) : [];
        }
        catch (e) { return []; }
    }

    /** The menu entry's command. True once the new PDF is there. */
    async _wvOpdfExport(reader: WvOpdfReader, idoc: unknown, source: string): Promise<boolean> {
        const P = this as unknown as WvOpdfHost;
        if (reader._wvOpdfBusy) return false;
        reader._wvOpdfBusy = true;
        const win = reader._window || Zotero.getMainWindow();
        let scratch = "";
        try {
            const at = P._wvReaderAtt(reader);
            if (!at) return false;
            // The menu was drawn with an outline to export: none now = the pane is reading it again, or the edited
            // one was deleted meanwhile. The first is waited for, as an edit waits (_wvOutlineForCopy); never no word.
            if (source !== "weavero" && !this._wvOpdfEntries(reader, source).length) await P._wvOutlineForCopy(reader);
            // A copy: the outline as it is at the click, whatever is edited meanwhile.
            const entries = JSON.parse(JSON.stringify(this._wvOpdfEntries(reader, source))) as WvOutlineEntry[];
            if (!entries.length) { P._wvOutlineNoteNotDone(reader, source === "weavero" ? "changed" : "loading"); return false; }
            const original = await at.att.getFilePathAsync();
            if (!original) throw new WvOpdfRefused("missing");
            let base = await this._wvOpdfRead(original);
            const untitled = wvStr("weavero-outline-pdf-untitled", null, null);
            const annotations = at.att.getAnnotations().filter((a) => !a.annotationIsExternal).length;
            const lib = Zotero.Libraries.get(at.libraryID);
            const fixes = wvPdfOutline(entries, base.file.pages, { untitled }).fixes;
            const ask = this._wvOpdfAsk(win, {
                entries: entries.length, annotations, hadOutline: base.file.hadOutline, group: !!lib && lib.libraryType === "group",
                noPlace: fixes.filter((f) => f.kind === "no-place" || f.kind === "url").length,
                pastEnd: fixes.filter((f) => f.kind === "page" && Number(f.from) > Number(f.to)).length,
            });
            if (!ask) return false;
            const place = await this._wvOpdfPlace(win, at.att, original);
            if (!place) return false;
            P._wvReaderPanelNote(idoc, wvStr("weavero-outline-pdf-working", null, null));
            if (ask.annotations) {
                scratch = PathUtils.join(scratchRoot(), "export-" + Zotero.Utilities.randomString(8));
                await IOUtils.makeDirectory(scratch);
                const withNotes = PathUtils.join(scratch, "a.pdf");
                await Zotero.PDFWorker.export(at.att.id, withNotes, true);
                base = await this._wvOpdfRead(withNotes);
            }
            const tail = wvPdfOutlineUpdate(base.file, wvPdfOutline(entries, base.file.pages, { untitled }));
            await this._wvOpdfWrite(base.bytes, base.file.pages.length, tail, place);
            P._wvReaderPanelNote(idoc, wvStr("weavero-outline-pdf-done", { name: PathUtils.filename(place.path) }, null),
                { tip: wvZoteroMenuText(Zotero.isMac ? "menu-file-show-in-finder" : "menu-file-show-file"), run: () => this._wvOpdfShow(place.path) });
            return true;
        }
        catch (e) {
            Zotero.debug("[Weavero] outline to PDF: " + said(e));
            this._wvOpdfTell(win, e);
            return false;
        }
        finally {
            reader._wvOpdfBusy = false;
            if (scratch) {
                await IOUtils.remove(scratch, { ignoreAbsent: true, recursive: true }).catch(() => {});
                await IOUtils.remove(scratchRoot(), { ignoreAbsent: true }).catch(() => {});   // only when empty
            }
        }
    }

    /** At Weavero's start: the exports a crash cut short left their folder. Removed: only folders of the exact name
     *  above, in Weavero's own folder, untouched since before this Zotero started (an export under way when Weavero
     *  alone is reloaded keeps its own). The names removed. */
    async _wvOpdfSweep(): Promise<string[]> {
        const gone: string[] = [];
        const started = Services.startup.getStartupInfo().process;
        if (!started) return gone;
        for (const p of await IOUtils.getChildren(scratchRoot(), { ignoreAbsent: true })) {
            const name = PathUtils.filename(p);
            if (!SCRATCH.test(name)) continue;
            try {
                const st = await IOUtils.stat(p);
                if (st.type !== "directory" || !((st.lastModified || Infinity) < started.getTime())) continue;
                await IOUtils.remove(p, { ignoreAbsent: true, recursive: true });
                gone.push(name);
            }
            catch (e) { Zotero.debug("[Weavero] outline to PDF: leftover not removed: " + said(e)); }
        }
        if (gone.length) await IOUtils.remove(scratchRoot(), { ignoreAbsent: true }).catch(() => {});   // only when empty
        return gone;
    }

    /** The new file in its folder, as Zotero's own Show File does. */
    _wvOpdfShow(path: string): void {
        Zotero.File.reveal(path).catch((e: unknown) => Zotero.debug("[Weavero] outline to PDF: not shown: " + said(e)));
    }

    async _wvOpdfRead(path: string): Promise<{ bytes: Uint8Array; file: WvPdfFile }> {
        if ((await IOUtils.stat(path)).size > MAX_BYTES) throw new WvOpdfRefused("too-large");
        const bytes = await IOUtils.read(path);
        return { bytes, file: await readPdf(bytes) };
    }

    /** What will be written, and the annotations' box. Null = Cancel. */
    _wvOpdfAsk(win: unknown, q: WvOpdfQuestion): { annotations: boolean } | null {
        const ps = Services.prompt, state = { value: false };
        const flags = ps.BUTTON_POS_0 * ps.BUTTON_TITLE_IS_STRING + ps.BUTTON_POS_1 * ps.BUTTON_TITLE_CANCEL;
        const s = (id: string, args?: Record<string, unknown>) => wvStr("weavero-outline-pdf-" + id, args || null, null);
        const facts = [s("ask-entries", { count: q.entries })];
        if (q.noPlace) facts.push(s("ask-no-place", { count: q.noPlace }));
        if (q.pastEnd) facts.push(s("ask-past-end", { count: q.pastEnd }));
        if (q.hadOutline) facts.push(s("ask-replaces"));
        if (q.annotations && q.group) facts.push(s("ask-names"));
        const ok = ps.confirmEx(win, wvStr("weavero-dialog-title", null, null), s("ask-title") + "\n\n" + s("ask-new-file") + "\n\n" + facts.join("\n"),
            flags, s("ask-ok"), null, null, q.annotations ? s("ask-annotations", { count: q.annotations }) : null, state) === 0;
        return ok ? { annotations: !!q.annotations && state.value } : null;
    }

    /** The place of the new file: the system's window, again after each place that is refused. Null = Cancel. */
    async _wvOpdfPlace(win: unknown, att: WvOpdfAtt, original: string): Promise<WvOpdfPlace | null> {
        for (;;) {
            const got = await this._wvOpdfPick(win, wvPdfWithExtension(att.attachmentFilename || PathUtils.filename(original)));
            if (!got) return null;
            const path = wvPdfWithExtension(got.path);
            // The system asked about the name it was given, not about the one with ".pdf" added.
            const replace = got.replace && path === got.path;
            const why = await this._wvOpdfPlaceRefusal(path, original, replace);
            if (!why && (replace || !(await IOUtils.exists(path)))) return { path, replace };
            this._wvOpdfAlert(win, wvStr("weavero-outline-pdf-place", { why: why || "exists", name: PathUtils.filename(path) }, null) + "\n\n" + wvStr("weavero-outline-pdf-place-again", null, null));
        }
    }

    async _wvOpdfPick(win: unknown, name: string): Promise<WvOpdfPlace | null> {
        const { FilePicker } = ChromeUtils.importESModule("chrome://zotero/content/modules/filePicker.mjs");
        const fp = new FilePicker();
        fp.init(win, wvStr("weavero-outline-pdf-ask-title", null, null), fp.modeSave);
        fp.appendFilter("PDF", "*.pdf");
        fp.defaultString = name;
        fp.defaultExtension = "pdf";
        const rv = await fp.show();
        return rv === fp.returnOK || rv === fp.returnReplace ? { path: fp.file, replace: rv === fp.returnReplace } : null;
    }

    /** What is at `path`, asked for LOOK_MS at most and off the main thread. Another system's path (a synced
     *  library's linked file) is not here. */
    async _wvOpdfLook(path: string): Promise<WvPdfLook> {
        if (!PathUtils.isAbsolute(path)) return "absent";
        let timer: ReturnType<typeof setTimeout> | undefined;
        try { return await Promise.race([IOUtils.stat(path), new Promise<WvPdfLook>((r) => { timer = setTimeout(() => r("unknown"), LOOK_MS); })]); }
        catch (e) { return kind(e) === "NotFoundError" ? "absent" : "unknown"; }
        finally { clearTimeout(timer); }
    }

    /** `replace`: the file that is there would be replaced; only then is every linked file looked at. */
    async _wvOpdfPlaceRefusal(dest: string, original: string, replace: boolean): Promise<WvPdfPlaceRefusal | null> {
        const caseSensitive = !Zotero.isWin && !Zotero.isMac;
        const path = realPath(dest), source = realPath(original), dataDir = realPath(Zotero.DataDirectory.dir);
        const base = Zotero.Prefs.get("baseAttachmentPath");
        const linkedBase = typeof base === "string" && base ? realPath(base) : "";
        const leaf = PathUtils.filename(path), linked = await linkedFiles();
        // A new file: only a linked file of that name can be this place. Its folder answers before its links are
        // resolved, which is done on the main thread.
        if (!replace) for (const l of linked.filter((x) => wvPdfSamePath(x.split(/[\\/]/).pop() || "", leaf, false))) {
            const dir = PathUtils.isAbsolute(l) && PathUtils.parent(l);
            if (dir && typeof await this._wvOpdfLook(dir) !== "string") linked.push(realPath(l));
        }
        const why = wvPdfPlaceRefusal(path, { source, linked, linkedBase, dataDir, caseSensitive })
            || wvPdfPlaceRefusal(dest, { source: original, linked, linkedBase, dataDir, caseSensitive });
        if (why) return why;
        if (await sameOnDisk(path, source)) return "original";
        for (let d = Zotero.File.pathToFile(path).parent; d; d = d.parent) {
            if (await sameOnDisk(d.path, dataDir)) return "zotero-folder";
            if (linkedBase && await sameOnDisk(d.path, linkedBase)) return "linked-folder";
        }
        if (!replace) return null;
        // The original too: Linux gives no creation time, so sameOnDisk never knows it there under a second mount.
        const there = await this._wvOpdfLook(path);
        if (there === "absent") return null;
        return there === "unknown" ? "unsure" : wvPdfLinkedTwin(path, there, [original, ...linked], { look: (l) => this._wvOpdfLook(l), real: realPath, now: () => Date.now() });
    }

    /** The PDF's own bytes and the outline after them, in a file beside the destination; read again, compared, renamed. */
    async _wvOpdfWrite(bytes: Uint8Array, pages: number, tail: Uint8Array, place: WvOpdfPlace): Promise<void> {
        let replacing = false;
        // Not the chosen name with an ending: that one may already be as long as a name can be.
        const tmp = PathUtils.join(PathUtils.parent(place.path) || "", "weavero-" + Zotero.Utilities.randomString(8) + ".tmp");
        try {
            for (let i = 0; i < bytes.length; i += PIECE) await IOUtils.write(tmp, bytes.subarray(i, i + PIECE), { mode: i ? "append" : "create" });
            await IOUtils.write(tmp, tail, { mode: "append", flush: true });
            const back = await IOUtils.read(tmp);
            let same = true;
            await inSlices(wvSameBytes(back, [bytes, tail]), (is) => (same = is));
            const file = same ? await readPdf(back) : null;
            if (!file || !file.hadOutline || file.pages.length !== pages) throw new Error("the new file does not read back as written");
            replacing = place.replace;
            await wvStoreRetry("outline PDF rename", place.path, () => IOUtils.move(tmp, place.path, { noOverwrite: !place.replace }));
        }
        catch (e) {
            await IOUtils.remove(tmp, { ignoreAbsent: true }).catch(() => {});
            const why = wvPdfWriteRefusal(kind(e) + " " + said(e), replacing);
            throw why ? new WvOpdfNotWritten(why, PathUtils.filename(place.path), said(e)) : e;
        }
    }

    /** One place for the messages: a spec replaces it (Services.prompt cannot be stubbed). */
    _wvOpdfAlert(win: unknown, text: string): void {
        Services.prompt.alert(win, wvStr("weavero-dialog-title", null, null), text);
    }

    /** Why nothing was exported; the original is unchanged. */
    _wvOpdfTell(win: unknown, e: unknown): void {
        const s = (id: string, args?: Record<string, unknown>) => wvStr("weavero-outline-pdf-" + id, args || null, null);
        const code = e instanceof WvPdfRefusal || e instanceof WvOpdfRefused ? e.code : null;
        const text = code ? s("refused") + "\n\n" + s("reason", { why: code })
            : s("failed") + "\n\n" + (e instanceof WvOpdfNotWritten ? s("not-written", { why: e.why, name: e.file }) : said(e));
        try { this._wvOpdfAlert(win, text + "\n\n" + s("unchanged")); }
        catch (err) { Zotero.debug("[Weavero] outline to PDF: no dialog: " + said(err)); }
    }
}

const _outlinePdfDescriptors = Object.getOwnPropertyDescriptors(_OutlinePdfMixin.prototype);
delete (_outlinePdfDescriptors as { constructor?: unknown }).constructor;
export const outlinePdfMethods = _outlinePdfDescriptors;
