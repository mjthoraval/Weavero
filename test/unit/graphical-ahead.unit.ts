// The pure parts of the pictures fetched ahead (gafast140; src/lib/graphical-abstract.ts).
import { assert } from "chai";
import { wvIsLocalHost } from "../../src/lib/links";
import { wvGaAheadRows, wvGaAttr, wvGaDataURI, wvGaFit, wvGaPictureURL, wvGaPlaceHeight, wvGaSniff, WvGaStore } from "../../src/lib/graphical-abstract";

describe("gafast140 -- the rows fetched ahead (wvGaAheadRows)", () => {
    it("the next 3 the way the user goes, nearest first, then the previous 1", () => {
        assert.deepEqual(wvGaAheadRows(10, 100, 1), [11, 12, 13, 9]);
        assert.deepEqual(wvGaAheadRows(10, 100, -1), [9, 8, 7, 11]);
    });
    it("only rows of the list", () => {
        assert.deepEqual(wvGaAheadRows(0, 3, 1), [1, 2]);
        assert.deepEqual(wvGaAheadRows(2, 3, 1), [1]);
        assert.deepEqual(wvGaAheadRows(0, 1, 1), []);
    });
});

describe("gafast140 -- the pictures kept (WvGaStore)", () => {
    it("by size: the least recently used leaves first", () => {
        const s = new WvGaStore<string>(10, 100);
        s.set("a", "A", 4); s.set("b", "B", 4);
        assert.equal(s.get("a"), "A");
        s.set("c", "C", 4);
        assert.deepEqual([s.peek("a"), s.peek("b"), s.peek("c"), s.size, s.count], ["A", null, "C", 8, 2]);
    });
    it("by number; a look (peek) is no use; the same key once", () => {
        const s = new WvGaStore<number>(1000, 2);
        s.set("a", 1, 1); s.set("b", 2, 1);
        assert.equal(s.peek("a"), 1);
        s.set("b", 3, 5);
        assert.deepEqual([s.size, s.count], [6, 2]);
        s.set("c", 4, 1);
        assert.deepEqual([s.peek("a"), s.peek("b"), s.peek("c")], [null, 3, 4]);
    });
    it("one larger than the whole: kept alone; cleared", () => {
        const s = new WvGaStore<string>(10, 100);
        s.set("a", "A", 4); s.set("big", "B", 50);
        assert.deepEqual([s.peek("a"), s.peek("big"), s.size], [null, "B", 50]);
        s.set("c", "C", 1);
        assert.deepEqual([s.peek("big"), s.size], [null, 1]);
        s.clear();
        assert.deepEqual([s.size, s.count], [0, 0]);
    });
});

describe("gafast140 -- a picture's place before its size is known (wvGaPlaceHeight)", () => {
    it("the last shape from that server, else half as high as wide, within bounds", () => {
        assert.equal(wvGaPlaceHeight(300, 0.4), 120);
        assert.equal(wvGaPlaceHeight(300), 150);
        assert.equal(wvGaPlaceHeight(300, 9), 320);
        assert.equal(wvGaPlaceHeight(0), 150);
    });
});

describe("the addresses a feed's picture is taken from (wvGaPictureURL, wvIsLocalHost)", () => {
    const feed = "https://journal.example.org/rss";
    it("none of this computer or its local network, however it is written", () => {
        for (const h of ["localhost", "LOCALHOST.", "a.localhost", "127.0.0.1", "127.1", "0x7f000001", "2130706433", "0.0.0.0", "10.1.2.3", "172.16.0.1", "172.31.9.9", "192.168.1.1",
            "169.254.1.1", "100.64.0.1", "[::1]", "[::]", "[::ffff:127.0.0.1]", "[::ffff:192.168.0.5]", "[fe80::1]", "[fd12::1]", "printer", "nas.local", "box.lan", "x.home.arpa"]) {
            assert.isNull(wvGaPictureURL("http://" + h + "/a.png", feed), h);
        }
    });
    it("a public one is, and one that only looks local", () => {
        for (const h of ["static.example.org", "172.32.0.1", "100.128.0.1", "192.169.1.1", "11.0.0.1", "10.example.org", "localhost.example.org", "[2001:db8::1]", "[::ffff:8.8.8.8]"]) {
            assert.isNotNull(wvGaPictureURL("http://" + h + "/a.png", feed), h);
        }
        assert.isFalse(wvIsLocalHost("fd.example.org"));
    });
    it("a feed of the local network keeps the pictures of its own server, and no other's", () => {
        const own = "http://192.168.1.5:8080/feed.xml";
        assert.equal(wvGaPictureURL("/a.png", own), "http://192.168.1.5:8080/a.png");
        assert.isNull(wvGaPictureURL("http://192.168.1.5/a.png", own), "another port");
        assert.isNull(wvGaPictureURL("http://192.168.1.6:8080/a.png", own));
    });
    it("no user name nor password", () => {
        for (const u of ["https://me@example.org/a.png", "https://me:pw@example.org/a.png", "https://:pw@example.org/a.png"]) assert.isNull(wvGaPictureURL(u, feed), u);
    });
    it("the second number alone makes no address local", () => {
        assert.isFalse(wvIsLocalHost("8.100.0.1"));
        assert.isFalse(wvIsLocalHost("8.20.0.1"));
    });
    it("a feed without a usable address: an absolute picture only; http and https only", () => {
        for (const base of [null, "", "not an address"]) {
            assert.equal(wvGaPictureURL("https://static.example.org/a.png", base), "https://static.example.org/a.png");
            assert.isNull(wvGaPictureURL("/a.png", base));
        }
        for (const u of ["ftp://static.example.org/a.png", "data:image/png;base64,AAAA", "file:///C:/a.png", "javascript:void(0)"]) assert.isNull(wvGaPictureURL(u, feed), u);
    });
});

describe("a picture's bytes, size and text (wvGaSniff, wvGaDataURI, wvGaFit, wvGaAttr)", () => {
    const bytes = (...p: Array<string | number>) => Uint8Array.from(p.flatMap((x) => (typeof x === "string" ? Array.from(x, (c) => c.charCodeAt(0)) : [x])));
    it("the type and size from the first bytes, whatever the server says", () => {
        const S = "application/octet-stream";
        assert.deepEqual(wvGaSniff(bytes(0x89, "PNG\r\n\x1a\n", 0, 0, 0, 13, "IHDR", 0, 0, 1, 44, 0, 0, 0, 200), S), { mime: "image/png", w: 300, h: 200 });
        assert.deepEqual(wvGaSniff(bytes("GIF89a", 44, 1, 200, 0), S), { mime: "image/gif", w: 300, h: 200 });
        assert.deepEqual(wvGaSniff(bytes(0xFF, 0xD8, 0xFF, 0xE0, 0, 4, 0, 0, 0xFF, 0xC0, 0, 17, 8, 0, 200, 1, 44, 3), S), { mime: "image/jpeg", w: 300, h: 200 });
    });
    it("an SVG only when the server calls it one; anything else is no picture", () => {
        assert.deepEqual(wvGaSniff(bytes("<svg >"), "image/svg+xml"), { mime: "image/svg+xml", w: 0, h: 0 });
        assert.isNull(wvGaSniff(bytes("<svg >"), "text/html"));
        assert.isNull(wvGaSniff(bytes("<html>"), "image/png"));
        assert.isNull(wvGaSniff(new Uint8Array(0)));
    });
    it("the data address, of 3, 2 and 1 bytes at the end", () => {
        assert.deepEqual(["Man", "Ma", "M"].map((s) => wvGaDataURI("image/png", bytes(s))), ["TWFu", "TWE=", "TQ=="].map((x) => "data:image/png;base64," + x));
    });
    it("scaled down to fit, never up, never to nothing", () => {
        assert.deepEqual(wvGaFit(1000, 500, 400, 400), [400, 200]);
        assert.deepEqual(wvGaFit(100, 50, 400, 400), [100, 50]);
        assert.deepEqual(wvGaFit(5000, 1, 400, 400), [400, 1]);
        assert.deepEqual(wvGaFit(0, 50, 400, 400), [0, 0]);
    });
    it("an attribute's text", () => assert.equal(wvGaAttr('a "b" <c> & d'), "a &quot;b&quot; &lt;c&gt; &amp; d"));
});
