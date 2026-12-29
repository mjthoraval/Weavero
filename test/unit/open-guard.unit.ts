// Node-tier unit tests for src/lib/open-guard.ts: which files a link may hand
// to the system (the in-Zotero guard is test/open-guard.spec.js).
import { expect } from "chai";
import { wvFileExt, wvIsRunnableFile, wvIsImageFileName, wvHasNoExtension, wvIsProgramHeader, WV_RUNNABLE_EXTENSIONS, wvRemoteFileOpens, wvSharePath, wvShareTarget } from "../../src/lib/open-guard";
import { wvRemoteFileTarget } from "../../src/lib/links";

describe("lib/open-guard — wvFileExt()", () => {
    it("the last extension, lower case", () => {
        expect(wvFileExt("Paper.PDF")).to.equal("pdf");
        expect(wvFileExt("data.tar.gz")).to.equal("gz");
        expect(wvFileExt("Supplementary data (PDF).exe")).to.equal("exe");
    });
    it("Windows' trailing dots and spaces dropped first", () => {
        expect(wvFileExt("run.exe.")).to.equal("exe");
        expect(wvFileExt("run.exe . ")).to.equal("exe");
    });
    it("a path's folders are ignored", () => {
        expect(wvFileExt("C:\\a.b\\file")).to.equal("");
        expect(wvFileExt("/home/x.y/notes.sh")).to.equal("sh");
    });
    it("no extension, nothing", () => {
        expect(wvFileExt("README")).to.equal("");
        expect(wvFileExt("")).to.equal("");
        expect(wvFileExt(null)).to.equal("");
    });
});

describe("lib/open-guard — wvIsRunnableFile()", () => {
    it("programs, scripts, shortcuts and installers of every platform", () => {
        for (const n of ["a.exe", "a.BAT", "a.cmd", "a.com", "a.scr", "a.pif", "a.msi", "a.hta", "a.js", "a.jse", "a.vbs", "a.vbe",
            "a.wsf", "a.wsh", "a.ps1", "a.psm1", "a.lnk", "a.url", "a.jar", "a.reg", "a.cpl", "a.msc", "a.app", "a.command",
            "a.sh", "a.desktop", "a.appref-ms", "a.chm", "a.scf", "a.pdf.exe", "a.exe."]) {
            expect(wvIsRunnableFile(n), n).to.equal(true);
        }
    });
    it("documents and data are not", () => {
        for (const n of ["a.pdf", "a.epub", "a.html", "a.docx", "a.xlsx", "a.csv", "a.txt", "a.png", "a.zip", "a.mp4", "a", ""]) {
            expect(wvIsRunnableFile(n), n).to.equal(false);
        }
    });
    it("the list is lower case and has no duplicates", () => {
        expect(WV_RUNNABLE_EXTENSIONS.every((e) => e === e.toLowerCase())).to.equal(true);
        expect(new Set(WV_RUNNABLE_EXTENSIONS).size).to.equal(WV_RUNNABLE_EXTENSIONS.length);
    });
});

describe("lib/open-guard — wvHasNoExtension()", () => {
    it("no dot, a trailing dot, or a dot only in front (a hidden Unix file)", () => {
        for (const n of ["README", "/home/x/run-me", "C:\\a.b\\file", "run.", ".profile", "/home/x/.bashrc", ""]) {
            expect(wvHasNoExtension(n), n).to.equal(true);
        }
    });
    it("a name with an extension has one", () => {
        for (const n of ["paper.pdf", "/home/x.y/notes.txt", ".config.json", "data.bin"]) {
            expect(wvHasNoExtension(n), n).to.equal(false);
        }
    });
});

describe("lib/open-guard — wvIsProgramHeader()", () => {
    const b = (...x: number[]) => new Uint8Array(x);
    it("a script's #!, ELF, Mach-O (both widths, both byte orders) and a universal binary", () => {
        expect(wvIsProgramHeader(b(0x23, 0x21))).to.equal(true);
        expect(wvIsProgramHeader(b(0x23, 0x21, 0x2f, 0x62))).to.equal(true);
        expect(wvIsProgramHeader(b(0x7f, 0x45, 0x4c, 0x46))).to.equal(true);
        for (const h of [[0xfe, 0xed, 0xfa, 0xce], [0xfe, 0xed, 0xfa, 0xcf], [0xce, 0xfa, 0xed, 0xfe], [0xcf, 0xfa, 0xed, 0xfe], [0xca, 0xfe, 0xba, 0xbe]]) {
            expect(wvIsProgramHeader(b(...h)), h.join(",")).to.equal(true);
        }
    });
    it("documents and short or empty files are not", () => {
        expect(wvIsProgramHeader(b(0x25, 0x50, 0x44, 0x46))).to.equal(false);   // %PDF
        expect(wvIsProgramHeader(b(0x50, 0x4b, 0x03, 0x04))).to.equal(false);   // a zip (docx)
        expect(wvIsProgramHeader(b(0x23))).to.equal(false);
        expect(wvIsProgramHeader(b(0x7f, 0x45, 0x4c))).to.equal(false);
        expect(wvIsProgramHeader(b())).to.equal(false);
        expect(wvIsProgramHeader(null)).to.equal(false);
    });
    it("a text with ! as its second character is not a program", () => {
        expect(wvIsProgramHeader(b(0x41, 0x21, 0x20, 0x0a))).to.equal(false);
    });
    it("a text that starts with # alone is not a program", () => {
        expect(wvIsProgramHeader(b(0x23, 0x20, 0x4e, 0x6f))).to.equal(false);   // "# No"
    });
});

describe("lib/open-guard — wvIsImageFileName()", () => {
    it("image files by their name", () => {
        expect(wvIsImageFileName("Graphical abstract.PNG")).to.equal(true);
        expect(wvIsImageFileName("toc.jpeg")).to.equal(true);
    });
    it("a picture named as a program is not one", () => {
        expect(wvIsImageFileName("Graphical abstract.hta")).to.equal(false);
        expect(wvIsImageFileName("toc.png.exe")).to.equal(false);
    });
});

describe("lib/open-guard -- a name with a last slash", () => {
    it("is read as without it", () => {
        for (const p of ["/share/Tool.app/", "C:\\x\\Tool.app\\"]) expect(wvIsRunnableFile(p), p).to.equal(true);
        for (const p of ["/share/papers/", "/"]) expect(wvIsRunnableFile(p), p).to.equal(false);
    });
    it("is a folder: only the kinds macOS runs or installs count", () => {
        for (const p of ["/share/Tool.app/", "/share/Tool.APP//", "/share/x.pkg/", "/share/x.prefPane/", "/share/x.workflow/"]) expect(wvIsRunnableFile(p), p).to.equal(true);
        for (const p of ["//server/share/three.js/", "/share/my.com/", "C:\\x\\chart.js\\"]) expect(wvIsRunnableFile(p), p).to.equal(false);
        for (const p of ["/share/three.js", "/share/my.com"]) expect(wvIsRunnableFile(p), p).to.equal(true);
    });
});

describe("lib/open-guard -- wvRemoteFileOpens(), a file or folder on another computer", () => {
    const S = "/share/dir/", both = (x: string) => [wvRemoteFileOpens(S + x, true), wvRemoteFileOpens(S + x, false)];
    it("a file: launched, or refused when the system would run it", () => {
        for (const x of ["a.exe", "a.EXE", "a.exe.", "a.exe ", "a.exe . .", "a.exe/.", "a.exe/./.", "a.exe\\.", "a.exe/b/..", "a.exe/b/c/../..", "b/../a.exe",
            "a.exe/b/../.", "a.exe/ ", "a.exe/. .", "a.exe/...", "a.exe/b/.. ", "a.exe/ /..", "a.exe/b/.. / /..", "a.js", "a.lnk", "a.lnk/."]) {
            expect(both(x), x).to.deep.equal([null, null]);
        }
        for (const x of ["a.pdf", "a", "a.exe/b.pdf", "a.exe/..", "a.exe/../b", "a.exe/b/", "b/", "a.exe/../", "b/ ", "b/...", ""]) {
            expect(both(x), x).to.deep.equal(["launch", "launch"]);
        }
        expect([wvRemoteFileOpens("", true), wvRemoteFileOpens("/", true), wvRemoteFileOpens("/../..", true)]).to.deep.equal(["launch", "launch", "launch"]);
    });
    it("Windows, a folder named like what the system runs: shown; the kinds of shortcut: refused", () => {
        for (const x of ["three.js/", "three.js//", "three.js\\", "three.js. /", "b/../three.js/", "three.js/./", "a.exe/", "Tool.app/"]) expect(wvRemoteFileOpens(S + x, true), x).to.equal("show");
        for (const e of ["lnk", "url", "scf", "website", "library-ms", "search-ms", "searchconnector-ms", "settingcontent-ms", "appref-ms"]) {
            for (const x of ["a." + e + "/", "a." + e.toUpperCase() + " ./", "a." + e + "/./", "a." + e + "/ /"]) expect(wvRemoteFileOpens(S + x, true), x).to.equal(null);
        }
    });
    it("elsewhere, a folder: refused when named like what the system runs, but js", () => {
        const kinds = WV_RUNNABLE_EXTENSIONS.filter((x) => x !== "js");
        for (const e of kinds) for (const x of ["A." + e + "/", "A." + e.toUpperCase() + "/", "A." + e + "/./", "A." + e + "/b/../"]) expect(wvRemoteFileOpens(S + x, false), x).to.equal(null);
        for (const x of ["three.js/", "three.js/./", "b/", "a.pdf/"]) expect(wvRemoteFileOpens(S + x, false), x).to.equal("launch");
        expect(both("three.js")).to.deep.equal([null, null]);
        for (const x of ["x.command/", "x.desktop/", "x.jar/"]) expect(wvRemoteFileOpens(S + x, true), x).to.equal("show");
    });
    it("other characters in a name", () => {
        for (const c of [0, 9, 10, 13, 31, 127]) for (const x of ["a.exe" + String.fromCharCode(c), "a.exe" + String.fromCharCode(c) + ".pdf", "a" + String.fromCharCode(c) + "/"]) {
            expect(both(x), JSON.stringify(x)).to.deep.equal([null, null]);
        }
        for (const x of ["a.exe:", "a.exe:b.pdf", "a.exe::b", "a.exe.:b", "a.js:b/", "a.lnk:/"]) expect(wvRemoteFileOpens(S + x, true), x).to.equal(null);
        expect([wvRemoteFileOpens(S + "a:b.pdf", true), wvRemoteFileOpens(S + "a.exe:b.pdf", false)]).to.deep.equal(["launch", "launch"]);
    });
    it("the share itself", () => {
        const at = (p: string) => [wvRemoteFileOpens(p, true), wvRemoteFileOpens(p, false)];
        expect(at("/a.exe/..")).to.deep.equal([null, null]);
        expect(at("/a.exe/../../")).to.deep.equal(["show", null]);
        expect(at("/a.exe/../b")).to.deep.equal(["launch", "launch"]);
    });
    it("wvSharePath(): the plain form, unchanged when read again", () => {
        for (const x of ["", "/", "/s", "/s/", "/s/a b.pdf", "/s/three.js/", "/s/.x/a..b.pdf", "/s/b./c"]) expect(wvSharePath(x), x).to.equal(x);
        for (const [x, want] of [["/s/a.pdf .", "/s/a.pdf"], ["/s/b/../a.pdf", "/s/a.pdf"], ["/s/../../a", "/s/a"], ["/s/a/./", "/s/a/"], ["/s/a/.", "/s/a"], ["/s/a. /", "/s/a/"],
            ["/s//a", "/s/a"], ["\\s\\b\\..\\a", "/s/a"], ["/s/a/ ", "/s/a"], ["/...", ""]]) {
            expect(wvSharePath(x), x).to.equal(want);
            expect(wvSharePath(want), want).to.equal(want);
        }
    });
    it("wvShareTarget(): the path and the key in their plain form", () => {
        const w = (u: string) => { const t = wvShareTarget(wvRemoteFileTarget(u)!); return [t.path, t.unc, t.key]; };
        expect(w("file://Server/share/b/../a.pdf%20.")).to.deep.equal(["/share/b/../a.pdf .", "\\\\Server\\share\\a.pdf", "\\\\server\\share\\a.pdf"]);
        for (const u of ["file://Server/share/a%20b.pdf", "file://server/share/dir/", "file://server", "file://server/", "file://server/share/a%252E", "file://server/%E0%A4%A"]) expect(wvShareTarget(wvRemoteFileTarget(u)!), u).to.deep.equal(wvRemoteFileTarget(u));
    });
    it("every kind of the list: a file is refused on both", () => {
        for (const e of WV_RUNNABLE_EXTENSIONS) expect(both("x." + e), e).to.deep.equal([null, null]);
    });
});
