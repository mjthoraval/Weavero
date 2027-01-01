// Node-tier unit tests for src/lib/backup.ts (Weavero's backups, the pure part:
// what is backed up, safe paths, folder names, the retention rule that decides
// which backups are DELETED, record diffs, bytes) -- plain Node via
// `npm run test:unit`. wvBkSha256Sync needs Gecko's nsICryptoHash: the async
// wvBkSha256 is tested here through Node's WebCrypto. The in-Zotero
// backups*.spec.js keep the files and the dialogs.
import { expect } from "chai";
// @ts-ignore -- Node's own module, without @types/node (as zotero10-minimum.unit.ts)
import { readFileSync } from "node:fs";
import {
    wvBkSkipDir, wvBkClassify, wvBkBackedUp, wvBkValidRel, wvBkValidReason, wvBkFolderName, wvBkParseName, wvBkLocalDay, wvBkKeepDaily,
    wvBkNewer, wvBkRetention, wvBkUpdateReason, wvBkIsUpdate, wvBkPrefExcluded, wvBkStable, wvBkRecords, wvBkDiffRecords, wvBkSettingsRecords, wvBkHex, wvBkSha256, wvBkUtf8,
    wvBkFromUtf8, wvBkToBase64, wvBkFromBase64, wvBkErrorKind, wvBkPendingOver, WV_BK_KEEP_DAILY, WV_BK_KEEP_DAILY_MAX, WV_BK_KEEP_OTHER,
} from "../../src/lib/backup";

describe("lib/backup -- what is backed up", () => {
    const rows: Array<[string, string, boolean]> = [
        ["bookmarks.json", "data", true],
        ["people.json", "data", true],
        ["windows.json", "session", true],
        ["feeds/scores.json", "cache", false],
        ["cited-by/index.json", "cache", false],
        ["backups/2026-11-29_100000_daily/x.json", "transient", false],
        ["people.json.tmp", "transient", false],
        ["people.json.corrupt-1700000000", "transient", false],
        ["bookmarks.json.replaced-1700000000000", "transient", false],
        // The copy set aside before the groups' bookmarks were keyed anew: once per group that comes, and for good.
        ["bookmarks.json.groupid-1700000000000.bak", "transient", false],
        ["tab-groups.json.bak", "data", true],
        // Its documents are this computer's item numbers.
        ["recently-closed.json", "session", true],
        ["people-map-places.json", "session", true],
        ["trace-boot.json", "transient", false],
        ["filter-trace.prev.json", "transient", false],
        // A folder name used deeper down is not the top-level folder.
        ["notes/cited-by/x.json", "data", true],
    ];
    for (const [rel, cls, backed] of rows) {
        it(rel + " -> " + cls, () => {
            expect(wvBkClassify(rel)).to.equal(cls);
            expect(wvBkBackedUp(rel)).to.equal(backed);
        });
    }
    it("whole folders skipped: top level only", () => {
        expect([wvBkSkipDir("backups"), wvBkSkipDir("people-cache"), wvBkSkipDir("notes"), wvBkSkipDir("x/backups")]).to.deep.equal([true, true, false, false]);
    });
});

// The update test (test/upgrade/check.upgrade.js) runs inside Zotero and cannot import this module: it keeps its own
// lists of the folders and files whose content is not compared. recently-closed.json was missing there, and its run
// number, one more at every start, read as a changed record after an update from 1.4.0-beta.1 (2026-12-25).
describe("lib/backup -- the update test's lists are the inventory's", () => {
    const read = (rel: string) => readFileSync(new URL("../../" + rel, import.meta.url), "utf8");
    const src = read("src/lib/backup.ts"), chk = read("test/upgrade/check.upgrade.js");
    const table = (name: string) => {
        const m = new RegExp("const " + name + ": Record<string, WvBkClass> = \\{([\\s\\S]*?)\\n\\};").exec(src);
        return [...(m ? m[1] : "").matchAll(/^\s*"([^"]+)": "(\w+)"/gm)].map((x) => ({ rel: x[1], cls: x[2] }));
    };
    const list = (name: string): string[] => {
        const m = new RegExp("const " + name + " = (\\[[\\s\\S]*?\\]);").exec(chk);
        return m ? JSON.parse(m[1]) : [];
    };
    it("SESSION: every file of the session class", () => {
        const want = table("FILES").filter((f) => f.cls === "session").map((f) => f.rel);
        expect(want).to.include("windows.json");
        expect(list("SESSION").sort()).to.deep.equal(want.sort());
    });
    it("NOT_DATA: every cache and transient file", () => {
        const want = table("FILES").filter((f) => f.cls !== "session").map((f) => f.rel);
        expect(list("NOT_DATA").sort()).to.deep.equal(want.sort());
    });
    it("SKIP_DIRS: every folder never walked", () => {
        expect(list("SKIP_DIRS").sort()).to.deep.equal(table("DIRS").map((f) => f.rel).sort());
    });
});

describe("lib/backup -- safe paths and reasons", () => {
    const rels: Array<[unknown, boolean]> = [
        ["bookmarks.json", true], ["feeds/a b.json", true], ["a/b/c/d/e/f.json", true],
        ["a/b/c/d/e/f/g.json", false], ["../x.json", false], ["a/../x", false], ["./x", false], ["/abs.json", false], ["C:/x.json", false],
        ["a//b", false], ["trailing.", false], ["trailing ", false], ["", false], [3, false], ["x".repeat(241), false],
    ];
    for (const [r, ok] of rels) it("wvBkValidRel(" + JSON.stringify(r).slice(0, 30) + ") = " + ok, () => expect(wvBkValidRel(r)).to.equal(ok));
    it("reasons: lower case words with dashes, 24 characters at most", () => {
        expect(["daily", "pre-restore", "pre-sync", "a".repeat(24)].map(wvBkValidReason)).to.deep.equal([true, true, true, true]);
        expect(["Daily", "1x", "a b", "a".repeat(25), "", null].map(wvBkValidReason)).to.deep.equal([false, false, false, false, false, false]);
    });
    it("a path over 240 characters is refused, though each part is short enough", () => {
        const path = (n: number) => Array(n).fill("a".repeat(100)).join("/");
        expect([wvBkValidRel(path(2)), wvBkValidRel(path(3))]).to.deep.equal([true, false]);
    });
});

describe("lib/backup -- folder names", () => {
    const d = new Date(2026, 10, 29, 8, 5, 3);
    it("name and parse round-trip, with and without a counter", () => {
        expect(wvBkFolderName(d, "daily")).to.equal("2026-11-29_080503_daily");
        expect(wvBkFolderName(d, "manual", 2)).to.equal("2026-11-29_080503-2_manual");
        expect(wvBkParseName(wvBkFolderName(d, "pre-restore", 3))).to.deep.equal({ day: "2026-11-29", n: 3, reason: "pre-restore", at: d.getTime() });
        expect(wvBkParseName("2026-11-29_080503_daily")).to.deep.equal({ day: "2026-11-29", n: 0, reason: "daily", at: d.getTime() });
    });
    it("any other name is none", () => {
        for (const s of ["", "2026-11-29_daily", "2026-11-29_080503_Daily", "x2026-11-29_080503_daily", "2026-11-29_080503-1234_daily"]) expect(wvBkParseName(s), s).to.equal(null);
    });
    it("the local day", () => expect(wvBkLocalDay(d.getTime())).to.equal("2026-11-29"));
});

describe("lib/backup -- wvBkRetention(): which backups are deleted", () => {
    const day = (i: number, reason = "daily") => ({ name: "2026-11-" + String(i).padStart(2, "0") + "_000000_" + reason, reason, created: Date.UTC(2026, 10, i) });
    it("keeps the newest keepDaily daily ones and the newest five of each other reason", () => {
        const daily = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => day(i));
        const manual = [1, 2, 3, 4, 5, 6, 7].map((i) => day(i, "manual"));
        const gone = wvBkRetention([...daily, ...manual], 7);
        // 10 daily - 7 kept = 3 gone; 7 manual - 5 kept = 2 gone.
        expect(gone).to.deep.equal(["2026-11-01_000000_daily", "2026-11-01_000000_manual", "2026-11-02_000000_daily", "2026-11-02_000000_manual", "2026-11-03_000000_daily"]);
        expect(gone.length).to.equal((10 - 7) + (7 - WV_BK_KEEP_OTHER));
    });
    it("`keep` stays whatever its rank, beside the newest ones", () => {
        const daily = [1, 2, 3].map((i) => day(i));
        // keepDaily 1: the newest (the 3rd) and `keep` (the 1st) stay.
        expect(wvBkRetention(daily, 1, "2026-11-01_000000_daily")).to.deep.equal(["2026-11-02_000000_daily"]);
    });
    it("keepDaily is clamped and defaults when not a number", () => {
        expect([wvBkKeepDaily("x"), wvBkKeepDaily(0), wvBkKeepDaily(1000), wvBkKeepDaily("3")]).to.deep.equal([WV_BK_KEEP_DAILY, 1, WV_BK_KEEP_DAILY_MAX, 3]);
        const daily = [1, 2, 3].map((i) => day(i));
        expect(wvBkRetention(daily, 0)).to.deep.equal(["2026-11-01_000000_daily", "2026-11-02_000000_daily"]);
    });
    it("the newest update copy from each main version stays, beside the newest five", () => {
        const up = (i: number, fromVersion: string | null) => ({ ...day(i, "update"), fromVersion });
        const list = [up(1, "1.2.6"), up(2, "1.3.9"), up(3, "1.3.10"), up(4, "1.4.0-beta.1"), ...[5, 6, 7, 8, 9].map((i) => up(i, "1.4.0-beta." + (i - 3)))];
        // The five newest are the 5th to the 9th; from 1.3.x only the newest stays.
        expect(wvBkRetention(list, 7)).to.deep.equal(["2026-11-02_000000_update", "2026-11-04_000000_update"]);
        // No version told, or another reason: the newest five only.
        expect(wvBkRetention(list.map((e) => ({ ...e, fromVersion: null })), 7).length).to.equal(list.length - WV_BK_KEEP_OTHER);
        expect(wvBkRetention(list.map((e) => ({ ...e, reason: "manual" })), 7).length).to.equal(list.length - WV_BK_KEEP_OTHER);
    });
    it("the first copy made at a new main version has a reason of its own; any other update's is \"update\"", () => {
        expect(wvBkUpdateReason("1.3.10", "1.4.0-beta.1", [])).to.equal("before-1-4");
        expect(wvBkUpdateReason("1.2.6", "1.4.0", ["daily", "update"])).to.equal("before-1-4");
        expect(wvBkUpdateReason("1.9.2", "2.0.0", ["before-1-4"])).to.equal("before-2-0");
        // It is there already: the second change is a copy as any other.
        expect(wvBkUpdateReason("1.3.10", "1.4.0", ["before-1-4"])).to.equal("update");
        // Within a main version, back to an older one, or from a version not known.
        expect(wvBkUpdateReason("1.4.0-beta.1", "1.4.0", [])).to.equal("update");
        expect(wvBkUpdateReason("1.4.0", "1.3.10", [])).to.equal("update");
        expect(wvBkUpdateReason(null, "1.4.0", [])).to.equal("update");
        expect(["update", "before-1-4", "before-12-0"].map(wvBkIsUpdate)).to.deep.equal([true, true, true]);
        expect(["daily", "pre-restore", "before-x", ""].map(wvBkIsUpdate)).to.deep.equal([false, false, false, false]);
        // A reason 1.3.x takes, and a folder name it reads.
        expect(wvBkValidReason("before-1-4")).to.equal(true);
        expect(wvBkParseName("2026-12-23_080000_before-1-4")?.reason).to.equal("before-1-4");
        // Never counted with the others.
        const list = [{ ...day(1, "before-1-4"), fromVersion: "1.3.10" }, ...[2, 3, 4, 5, 6, 7, 8].map((i) => ({ ...day(i, "update"), fromVersion: "1.4.0-beta." + i }))];
        expect(wvBkRetention(list, 7)).to.deep.equal(["2026-11-02_000000_update", "2026-11-03_000000_update"]);
    });
    it("two or more of one time: the first made goes first, whatever the order given", () => {
        const at = new Date(2026, 10, 1, 8, 5, 3).getTime();
        const e = (n: string, created = at) => ({ name: "2026-11-01_080503" + n + "_manual", reason: "manual", created });
        const all = [e(""), e("-1"), e("-2"), e("-9"), e("-10"), e("-11"), e("-12")];
        for (const l of [all, all.slice().reverse()]) expect(wvBkRetention(l, 7)).to.deep.equal([e("").name, e("-1").name].sort());
        expect(all.slice().sort(wvBkNewer).map((x) => x.name)).to.deep.equal(all.slice().reverse().map((x) => x.name));
        expect(wvBkNewer(e("-2"), e("", at + 1)), "the time first").to.be.above(0);
    });
    it("nothing to delete: few backups, or none", () => {
        expect(wvBkRetention([day(1), day(2)], 7)).to.deep.equal([]);
        expect(wvBkRetention([], 7)).to.deep.equal([]);
    });
    it("never deletes more than (count - kept) of a reason, whatever the order given", () => {
        const daily = [5, 1, 9, 3, 7, 2, 8, 4, 6].map((i) => day(i));
        for (let k = 1; k <= 10; k++) {
            const gone = wvBkRetention(daily, k);
            expect(gone.length).to.equal(Math.max(0, daily.length - k));
            const kept = daily.filter((e) => !gone.includes(e.name)).map((e) => e.created);
            const newest = daily.map((e) => e.created).sort((a, b) => b - a).slice(0, k);
            expect(kept.sort((a, b) => b - a)).to.deep.equal(newest);
        }
    });
    it("back over a main version (2.0 to 1.9): \"update\"", () => {
        expect(wvBkUpdateReason("2.0.0", "1.9.2", [])).to.equal("update");
    });
});

describe("lib/backup -- settings and records", () => {
    it("prefs that are this installation's state are excluded", () => {
        expect(["_fold", "peopleMigrated", "nextWindowId", "windowsTransferred", "defaultChildLegacyPending", ""].map(wvBkPrefExcluded)).to.deep.equal([true, true, true, true, true, true]);
        expect(["tabGroups", "filter.enabled"].map(wvBkPrefExcluded)).to.deep.equal([false, false]);
        // What Weavero itself set in this profile, outside its own settings: from another state it would name the user's own choice (2026-12-31).
        expect(["appLinkPromptsSkipped", "appLinkHandlersSkipped", "enableAppLinksSkipConfirm"].map(wvBkPrefExcluded)).to.deep.equal([true, true, false]);
        expect([...wvBkSettingsRecords({ appLinkPromptsSkipped: "obsidian", enableAppLinksSkipConfirm: true }).settings.keys()], "an older backup that holds them").to.deep.equal(["enableAppLinksSkipConfirm"]);
        // oakey140: the user's OpenAlex key is a secret, never written to a backup or a settings file.
        expect(wvBkPrefExcluded("openalexApiKey")).to.equal(true);
        expect(wvBkPrefExcluded("semanticScholarApiKey"), "Semantic Scholar's too (srcauto140)").to.equal(true);
        expect(wvBkPrefExcluded("keyChecks"), "and what was said of them (keycheck140)").to.equal(true);
    });
    it("wvBkStable: key order is no change; a cycle does not throw", () => {
        expect(wvBkStable({ b: 1, a: [{ d: 2, c: 3 }] })).to.equal(wvBkStable({ a: [{ c: 3, d: 2 }], b: 1 }));
        const o: { self?: unknown; x: number } = { x: 1 };
        o.self = o;
        expect(wvBkStable(o)).to.equal('{"self":null,"x":1}');
    });
    it("bookmarks: by id, a folder without its children, reader bookmarks local and global", () => {
        const doc = { bookmarks: [{ id: "f1", type: "folder", title: "F", children: [{ id: "b1", url: "u1" }] }, { id: "b2", url: "u2" }],
            readerBookmarks: { K1: [{ id: "r1" }], K2: { local: [{ id: "r2" }], global: [{ id: "r3" }] } } };
        const r = wvBkRecords("bookmarks.json", doc);
        expect([...r.keys()]).to.deep.equal(["lib/f1", "lib/b1", "lib/b2", "doc/K1/r1", "doc/K2/r2", "doc/K2/r3"]);
        expect(r.get("lib/f1")).to.equal('{"id":"f1","title":"F","type":"folder"}');
    });
    it("other documents: lists by element id, maps by key, metadata out", () => {
        const r = wvBkRecords("x.json", { v: 3, savedAt: 1, people: [{ id: "p1" }, { name: "n" }, 7], map: { a: 1 }, flag: true });
        expect([...r.keys()]).to.deep.equal(["people/p1", "people/n", "people/#2", "map/a", "flag"]);
        expect([...wvBkRecords("y.json", ["s", { key: "k" }]).keys()]).to.deep.equal(["=s", "k"]);
        expect([...wvBkRecords("z.json", 5).entries()]).to.deep.equal([["", "5"]]);
    });
    it("wvBkDiffRecords counts added, removed, changed", () => {
        const cur = new Map([["a", "1"], ["b", "2"], ["c", "3"]]);
        const next = new Map([["a", "1"], ["b", "9"], ["d", "4"], ["e", "5"]]);
        expect(wvBkDiffRecords(cur, next)).to.deep.equal({ added: 2, removed: 1, changed: 1 });
        expect(wvBkDiffRecords(cur, cur)).to.deep.equal({ added: 0, removed: 0, changed: 0 });
    });
    it("settings records: excluded prefs out, the tab groups apart (or kept whole when not JSON)", () => {
        const s = wvBkSettingsRecords({ b: 1, _x: 2, tabGroups: JSON.stringify([{ id: "g1", n: 1 }, { id: "g2" }]), a: "s" });
        expect([...s.settings.keys()]).to.deep.equal(["a", "b"]);
        expect([...s.tabGroups.keys()]).to.deep.equal(["g1", "g2"]);
        expect([...wvBkSettingsRecords({ tabGroups: "not json" }).settings.keys()]).to.deep.equal(["tabGroups"]);
        expect(wvBkSettingsRecords(null).settings.size).to.equal(0);
    });
    it("a setting that holds a list stays a setting", () => {
        const s = wvBkSettingsRecords({ pinnedTabs: "[12,13]", tabGroups: JSON.stringify([{ id: "g1" }]) });
        expect([[...s.settings.keys()], [...s.tabGroups.keys()]]).to.deep.equal([["pinnedTabs"], ["g1"]]);
    });
});

describe("lib/backup -- bytes", () => {
    it("UTF-8 and base64 round-trip; bad input is null", () => {
        const s = "Émile — 参考文献 😀";
        expect(wvBkFromUtf8(wvBkUtf8(s))).to.equal(s);
        expect(wvBkFromUtf8(new Uint8Array([0xff, 0xfe]))).to.equal(null);
        const big = new Uint8Array(70000).map((_, i) => i % 256);
        expect(Array.from(wvBkFromBase64(wvBkToBase64(big)) as Uint8Array)).to.deep.equal(Array.from(big));
        expect(wvBkFromBase64("%%%")).to.equal(null);
    });
    it("hex and SHA-256 (WebCrypto) of a known value", async () => {
        expect(wvBkHex(new Uint8Array([0, 15, 16, 255]))).to.equal("000f10ff");
        expect(await wvBkSha256(wvBkUtf8("abc"))).to.equal("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    });
    it("error kinds", () => {
        expect(wvBkErrorKind({ name: "NotReadableError", message: "Not enough space on the disk" })).to.equal("disk-full");
        expect(wvBkErrorKind(new Error("EBUSY: resource busy or locked"))).to.equal("locked");
        expect(wvBkErrorKind("whatever")).to.equal("error");
        expect(wvBkErrorKind(null)).to.equal("error");
    });
    it("error kinds: the file's path says nothing, whatever it is named", () => {
        const of = (message: string, name = "OperationError") => wvBkErrorKind({ name, message });
        const dirs = ["D:\\workspace\\Zotero", "D:\\My Space\\Zotero", "/home/o'space/Zotero", "/mnt/disk full/quota (x86)/Zotero"];
        for (const d of dirs) {
            expect(of("Could not write to `" + d + "\\people.json': failed to open file for writing (NS_ERROR_FILE_ACCESS_DENIED)"), d).to.equal("locked");
            expect(of("Could not open `" + d + "\\people.json'", "NotAllowedError"), d).to.equal("locked");
            expect(of("Could not open " + d + "\\people.json: access denied"), d).to.equal("locked");
            expect(of("Could not move `" + d + "' to `" + d + "2': source file does not exist"), d).to.equal("error");
            expect(of("Could not write to `" + d + "\\people.json': failed to write chunk; the file may be corrupt (NS_ERROR_FILE_NO_DEVICE_SPACE)"), d).to.equal("disk-full");
        }
        expect(of("Could not write to `/home/a/Clock/b.json'"), "\"lock\" in a folder's name").to.equal("error");
        for (const s of ["No space left on device", "ENOSPC: no space left on device, write", "The disk is full", "Disk full", "QuotaExceededError"]) expect(wvBkErrorKind(new Error(s)), s).to.equal("disk-full");
    });
});

describe("lib/backup -- a staged restore that is over", () => {
    it("done or cancelled: by its own time, no other", () => {
        expect(wvBkPendingOver({ pendingDone: 500 }, 500)).to.equal(true);
        for (const at of [499, 501, "500", 0, undefined, null]) expect(wvBkPendingOver({ pendingDone: 500 }, at), String(at)).to.equal(false);
    });

    it("called off without being read: all those staged up to then, none after", () => {
        const s = { pendingOffBefore: 500 };
        for (const at of [1, 499, 500]) expect(wvBkPendingOver(s, at), String(at)).to.equal(true);
        for (const at of [501, 1e15]) expect(wvBkPendingOver(s, at), String(at)).to.equal(false);
        for (const at of [undefined, null, 0, "x", NaN]) expect(wvBkPendingOver(s, at), "no time of its own: " + String(at)).to.equal(true);
        expect(wvBkPendingOver({ pendingDone: 900, pendingOffBefore: 500 }, 900), "both kept: a later one, done").to.equal(true);
        expect(wvBkPendingOver({ pendingDone: 300, pendingOffBefore: 500 }, 900), "both kept: one asked for since").to.equal(false);
    });

    it("nothing recorded, or nothing usable: not over", () => {
        for (const s of [null, undefined, {}, { pendingDone: undefined }, { pendingOffBefore: 0 }, { pendingOffBefore: -1 }, { pendingOffBefore: NaN }, { pendingOffBefore: "900" }, { pendingOffBefore: null }, { pendingOffBefore: 2 ** 53 }, { pendingOffBefore: Infinity }])
            for (const at of [undefined, 0, 500]) expect(wvBkPendingOver(s, at), JSON.stringify(s) + " " + at).to.equal(false);
    });
});
