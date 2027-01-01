// The MD5 of an attachment's file, as Zotero names a file by it (item.js attachmentHash): the structure pack of a PDF says which file it is of.
//
// Never through attachmentHash itself. On Zotero 10 its md5Async gives the whole file to nsICryptoHash.updateFromStream on the main thread:
// Firefox takes the file's length once and reads until it has as many bytes, so a file that becomes shorter meanwhile (written again by a
// sync, put back by another program) freezes Zotero for good (10.0.11, 2026-12-30, reader-window-open-kinds.spec.js). Here as Zotero 11 does
// (896582ab3): a pump reads on another thread, until there is no more, and only what has come is hashed, a piece at a time.
// IOUtils.computeHexDigest knows no MD5 (10.0.11 and 11.0, 2026-12-30). Guard: test/unit/file-md5.unit.ts, test/doc-layer.spec.js.

interface Att { getFilePathAsync(): Promise<string | false> }
/** What is used of nsICryptoHash, nsIFileInputStream and nsIInputStreamPump. */
interface Hash { MD5: number; init(how: number): void; updateFromStream(s: unknown, n: number): void; finish(ascii: boolean): string }
interface FileStream { init(file: unknown, flags: number, perm: number, how: number): void }
interface Pump { init(s: unknown, size: number, count: number, close: boolean): void; asyncRead(to: object): void }

const EMPTY = "d41d8cd98f00b204e9800998ecf8427e";

function read(path: string): Promise<string> {
    const C = Components as unknown as { classes: Record<string, { createInstance(i: unknown): unknown }>; interfaces: Record<string, Record<string, number>>; isSuccessCode(s: number): boolean }, I = C.interfaces;
    const make = <T>(id: string, i: string): T => C.classes["@mozilla.org/" + id].createInstance(I[i]) as T;
    const hash = make<Hash>("security/hash;1", "nsICryptoHash"), file = make<FileStream>("network/file-input-stream;1", "nsIFileInputStream"), pump = make<Pump>("network/input-stream-pump;1", "nsIInputStreamPump");
    hash.init(hash.MD5);
    // Opened by the thread that reads.
    file.init(Zotero.File.pathToFile(path), -1, -1, I.nsIFileInputStream.CLOSE_ON_EOF | I.nsIFileInputStream.DEFER_OPEN);
    pump.init(file, 0, 0, true);
    return new Promise((done, no) => {
        pump.asyncRead({
            onStartRequest() {},
            onDataAvailable(_r: unknown, s: unknown, _at: number, n: number) { hash.updateFromStream(s, n); },
            onStopRequest(_r: unknown, status: number) {
                if (C.isSuccessCode(status)) done(Array.from(hash.finish(false), (c) => ("0" + c.charCodeAt(0).toString(16)).slice(-2)).join(""));
                else no(new Error("a file could not be read for its MD5: 0x" + status.toString(16)));
            },
        });
    });
}

/** The MD5 of the file of `att` in hexadecimal, as `att.attachmentHash` gives it. "": no file, or one that was written while it was read:
 *  such a hash is of no file there is. */
export async function wvFileMd5(att: Att): Promise<string> {
    const path = await att.getFilePathAsync();
    if (!path) return "";
    try {
        const was = await IOUtils.stat(path), md5 = was.size ? await read(path) : EMPTY, now = await IOUtils.stat(path);
        return was.size === now.size && was.lastModified === now.lastModified ? md5 : "";
    }
    catch (e) {
        // Gone, before or meanwhile.
        if (!(await IOUtils.exists(path))) return "";
        throw e;
    }
}
