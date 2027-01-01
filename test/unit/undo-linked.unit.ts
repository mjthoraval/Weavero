// A gesture that writes two lists -- a bookmark moved between the library and a document --
// is one undo step in each list, linked by a group number (src/modules/undo.ts). The two are
// undone and redone together. When one of them leaves the history (a new action drops the
// undone steps of its list, the limit drops the oldest, a step fails), the other must leave
// it too: run alone, it takes the bookmark out of one list and puts it in none.

import { describe, it, beforeEach } from "mocha";
import { assert } from "chai";
import { undoMethods } from "../../src/modules/undo";

const G = globalThis as any;

/** One write of one list: what goes in, what comes out. */
interface Data { list: string; puts: string[]; takes: string[]; ids?: string[]; fail?: boolean }

describe("undo: the two halves of a move stay together", () => {
    let wv: any, lists: Record<string, Set<string>>, cap: number;
    const LIB = "list:lib", DOC = "list:doc";

    beforeEach(() => {
        cap = 100;
        G.Components = { utils: { isDeadWrapper: () => false } };
        G.Zotero = { debug() {}, Prefs: { get: () => cap } };
        lists = { [LIB]: new Set(), [DOC]: new Set(), "list:third": new Set() };
        wv = {};
        Object.defineProperties(wv, undoMethods as PropertyDescriptorMap);
        const run = (takeKey: "puts" | "takes", putKey: "puts" | "takes") => (d: Data) => {
            if (d.fail) throw new Error("test: this half cannot run");
            for (const x of d[takeKey]) lists[d.list].delete(x);
            for (const x of d[putKey]) lists[d.list].add(x);
        };
        wv._wvUndoRegisterType("t", { undo: run("puts", "takes"), redo: run("takes", "puts"), ids: (d: Data) => [...d.puts, ...d.takes, ...(d.ids || [])] });
        wv._wvUndoRegisterType("blind", { undo: run("puts", "takes"), redo: run("takes", "puts") });
    });

    const write = (list: string, puts: string[], takes: string[], more: Partial<Data> & { type?: string; label?: string } = {}) => {
        for (const x of takes) lists[list].delete(x);
        for (const x of puts) lists[list].add(x);
        const { type, label, ...rest } = more;
        const data: Data = { list, puts, takes, ...rest };
        wv._wvUndoPush(list, { label: label || "+" + puts.join() + "-" + takes.join(), type: type || "t", data });
        return data;
    };
    /** As the plugin does: the new record in the target, then the old one out of the source. */
    const move = (from: string, to: string, x: string) => wv._wvUndoBatch(() => ({ put: write(to, [x + "'"], []), take: write(from, [], [x]) }));
    const where = (x: string) => [LIB, DOC].filter(l => lists[l].has(x) || lists[l].has(x + "'"));
    const labels = (list: string, dir: "undo" | "redo") => wv._wvUndoList(list, dir).map((r: any) => r.label);

    for (const [name, from, to] of [["library to document", LIB, DOC], ["document to library", DOC, LIB]]) {
        for (const [acted, other] of [[from, to], [to, from]]) {
            it(name + ": undone, then a new action in the " + (acted === LIB ? "library" : "document") + ": the other list does not redo its half alone", async () => {
                lists[from].add("X");
                await move(from, to, "X");
                assert.deepEqual(where("X"), [to]);
                await wv._wvUndo(from);
                assert.deepEqual(where("X"), [from], "undone in both lists");
                write(acted, ["N"], []);
                assert.isNull(wv._wvUndoPeek(other).redo, "no half on offer");
                await wv._wvRedo(other);
                assert.deepEqual(where("X"), [from], "the bookmark is still in one list");
            });

            it(name + ": the limit pushes out the half of the " + (acted === LIB ? "library" : "document") + ": the other list does not undo its half alone", async () => {
                cap = 3;
                lists[from].add("X");
                await move(from, to, "X");
                write(acted, ["1"], []); write(acted, ["2"], []);
                assert.lengthOf(labels(other, "undo"), 1, "still whole at the limit");
                write(acted, ["3"], []);
                assert.deepEqual(labels(acted, "undo"), ["+3-", "+2-", "+1-"]);
                assert.isNull(wv._wvUndoPeek(other).undo, "no half on offer");
                await wv._wvUndo(other);
                assert.deepEqual(where("X"), [to], "the bookmark is still in one list");
            });

            for (const dir of ["undo", "redo"] as const) {
                it(name + ": the " + dir + " started in the " + (acted === LIB ? "library" : "document") + " fails in one half: nothing is moved, and neither half stays on offer", async () => {
                    for (const bad of ["put", "take"] as const) {
                        for (const l of [LIB, DOC]) { lists[l].clear(); wv._wvUndoClear(l); }
                        lists[from].add("X");
                        const halves = await move(from, to, "X");
                        if (dir === "redo") await wv._wvUndo(from);
                        const was = where("X");
                        halves[bad].fail = true;
                        const said = await (dir === "undo" ? wv._wvUndo(acted) : wv._wvRedo(acted));
                        assert.isNull(said, bad + ": it does not say that it was done");
                        assert.deepEqual(where("X"), was, bad + ": the bookmark is where it was");
                        halves[bad].fail = false;
                        for (const l of [LIB, DOC]) assert.deepEqual(wv._wvUndoPeek(l), { undo: null, redo: null }, bad + ", " + l);
                    }
                });
            }
        }
    }

    it("a step of a type this build does not know takes its other half with it", async () => {
        await wv._wvUndoBatch(() => { write(DOC, ["X'"], []); write(LIB, [], ["X"], { type: "gone" }); });
        assert.isNull(await wv._wvUndo(LIB));
        assert.isNull(wv._wvUndoPeek(DOC).undo);
        assert.deepEqual(where("X"), [DOC]);
    });

    it("the other steps of the other list stay, unless they need the one that goes; those take their own other half along", async () => {
        lists[LIB].add("X").add("Y");
        write(DOC, ["free1"], []);
        await move(LIB, DOC, "X");
        write(DOC, ["free2"], []);
        await wv._wvUndoBatch(() => { write(DOC, ["in"], [], { ids: ["X'"], label: "needs X" }); write("list:third", ["t"], [], { label: "third" }); });
        write(DOC, ["in2"], [], { ids: ["in"], label: "needs that one" });
        write(DOC, ["free3"], []);
        while (wv._wvUndoPeek(DOC).undo) await wv._wvUndo(DOC);
        assert.deepEqual(labels(DOC, "redo"), ["+free1-", "+X'-", "+free2-", "needs X", "needs that one", "+free3-"]);
        write(LIB, ["N"], []);
        assert.deepEqual(labels(DOC, "redo"), ["+free1-", "+free2-", "+free3-"]);
        assert.deepEqual(labels("list:third", "redo"), []);
        assert.deepEqual(labels(LIB, "undo"), ["+N-"]);
    });

    it("a new action with nothing linked behind it leaves the other list as it is", async () => {
        write(LIB, ["a"], []); write(DOC, ["b"], []);
        await wv._wvUndo(LIB); await wv._wvUndo(DOC);
        write(LIB, ["c"], []);
        assert.deepEqual(labels(DOC, "redo"), ["+b-"]);
    });

    it("steps of one gesture in ONE list are no halves: the limit takes the oldest only", async () => {
        cap = 2;
        await wv._wvUndoBatch(() => { write(LIB, ["1"], []); write(LIB, ["2"], []); });
        write(LIB, ["3"], []);
        assert.deepEqual(labels(LIB, "undo"), ["+3-", "+2-"]);
    });

    it("a new action while the undo of a move runs: no half is kept for redo in the other list", async () => {
        for (const during of [LIB, DOC]) {
            for (const l of [LIB, DOC]) { lists[l].clear(); wv._wvUndoClear(l); }
            let wait = true;
            const slow = (h: (d: Data) => void) => async (d: Data) => {
                await Promise.resolve(); h(d);
                if (wait && d.list === during) { wait = false; write(during, ["N"], []); }
                await Promise.resolve();
            };
            wv._wvUndoRegisterType("slow", { undo: slow(d => { for (const x of d.puts) lists[d.list].delete(x); for (const x of d.takes) lists[d.list].add(x); }), redo() { assert.fail("nothing to redo"); }, ids: (d: Data) => [...d.puts, ...d.takes] });
            await wv._wvUndoBatch(() => { write(DOC, ["X'"], [], { type: "slow" }); write(LIB, [], ["X"], { type: "slow" }); });
            assert.isString(await wv._wvUndo(LIB));
            assert.deepEqual(where("X"), [LIB]);
            assert.deepEqual([wv._wvUndoPeek(LIB).redo, wv._wvUndoPeek(DOC).redo], [null, null], "new action in " + during);
        }
    });

    // Until 2026-12-29 the half that could run ran alone: the bookmark was in no list, or in both.
    for (const [name, from, to] of [["library to document", LIB, DOC], ["document to library", DOC, LIB]]) {
        for (const dir of ["undo", "redo"] as const) {
            it(name + ": the " + dir + " waits while a later step covers one half; that step gone, both halves run", async () => {
                for (const covered of [from, to]) {
                    const other = covered === from ? to : from, id = covered === to ? "X'" : "X", run = dir === "undo" ? "_wvUndo" : "_wvRedo";
                    for (const l of [LIB, DOC]) { lists[l].clear(); wv._wvUndoClear(l); }
                    lists[from].add("X");
                    if (dir === "redo") write(covered, [], [], { ids: [id], label: "rename" });
                    await move(from, to, "X");
                    if (dir === "undo") write(covered, [], [], { ids: [id], label: "rename" });
                    else { await wv._wvUndo(other); await wv._wvUndo(covered); }
                    const was = where("X"), had = [labels(LIB, dir), labels(DOC, dir)], what = "covered in the " + (covered === LIB ? "library" : "document");
                    assert.lengthOf(was, 1, "fixture");
                    const stop = wv._wvUndoStop(other, dir);
                    assert.deepEqual([stop && stop.scope, stop && stop.step.label], [covered, "rename"], what + ": the step in the way, and its list");
                    assert.isNull(await wv[run](other), what + ": it does not say that it was done");
                    assert.deepEqual(where("X"), was, what + ": the bookmark is where it was");
                    assert.deepEqual([labels(LIB, dir), labels(DOC, dir)], had, what + ": both halves stay on offer");
                    assert.strictEqual(await wv[run](covered), "rename");
                    assert.isNull(wv._wvUndoStop(other, dir), what + ": nothing in the way");
                    assert.isString(await wv[run](other));
                    assert.deepEqual(where("X"), [dir === "undo" ? from : to], what + ": both halves");
                }
            });
        }
    }

    it("of several later steps the newest is named, the first to go", async () => {
        lists[LIB].add("X");
        await move(LIB, DOC, "X");
        write(DOC, [], [], { ids: ["X'"], label: "rename" });
        write(DOC, ["Z"], [], { label: "another bookmark" });
        write(DOC, [], [], { ids: ["X'"], label: "color" });
        write(DOC, ["W"], [], { label: "one more" });
        assert.strictEqual(wv._wvUndoStop(LIB, "undo").step.label, "color");
        assert.isNull(wv._wvUndoStop(DOC, "undo"), "the document's last step has nothing in its way");
    });

    it("a later step comes while the first half runs: it is taken back, both halves stay on offer", async () => {
        lists[LIB].add("X");
        const during = { undo: (d: Data) => { lists[LIB].add("X"); write(DOC, [], [], { ids: ["X'"], label: "rename" }); void d; }, redo: () => { lists[LIB].delete("X"); }, ids: () => ["X"] };
        wv._wvUndoRegisterType("during", during);
        await wv._wvUndoBatch(() => { write(DOC, ["X'"], []); write(LIB, [], ["X"], { type: "during", label: "out" }); });
        assert.isNull(await wv._wvUndo(LIB));
        assert.deepEqual(where("X"), [DOC], "still moved");
        assert.deepEqual([labels(LIB, "undo"), labels(DOC, "undo"), labels(LIB, "redo")], [["out"], ["rename", "+X'-"], []]);
    });

    it("the other list's own step is still running: nothing runs, nothing is lost", async () => {
        lists[LIB].add("X");
        await move(LIB, DOC, "X");
        let end: () => void = () => {};
        const gate = new Promise<void>((r) => { end = r; });
        wv._wvUndoRegisterType("long", { undo: () => gate, redo() {}, ids: () => ["L"] });
        write(DOC, [], [], { type: "long", label: "long" });
        const long = wv._wvUndo(DOC);
        assert.isNull(await wv._wvUndo(LIB));
        assert.deepEqual(where("X"), [DOC]);
        end();
        assert.strictEqual(await long, "long");
        assert.isString(await wv._wvUndo(LIB));
        assert.deepEqual(where("X"), [LIB], "now both halves");
    });

    // Another action while an undo or a redo still writes: `at` is the list whose half waits for it.
    const meanwhile = async (dir: "undo" | "redo", from: string, at: string, act: () => unknown) => {
        for (const l of [LIB, DOC]) { lists[l].clear(); wv._wvUndoClear(l); }
        lists[LIB].add("X");
        let on = false;
        const h = (take: "puts" | "takes", put: "puts" | "takes") => async (d: Data) => {
            for (const x of d[take]) lists[d.list].delete(x);
            for (const x of d[put]) lists[d.list].add(x);
            await Promise.resolve();
            if (on && d.list === at) { on = false; await act(); }
        };
        wv._wvUndoRegisterType("async", { undo: h("puts", "takes"), redo: h("takes", "puts"), ids: (d: Data) => [...d.puts, ...d.takes] });
        await wv._wvUndoBatch(() => { write(DOC, ["X"], [], { type: "async", label: "a" }); write(LIB, [], ["X"], { type: "async", label: "a" }); });
        if (dir === "redo") await wv._wvUndo(LIB);
        on = true;
        const said = await (dir === "undo" ? wv._wvUndo(from) : wv._wvRedo(from));
        assert.isFalse(on, "fixture: the action came meanwhile");
        for (const l of [LIB, DOC]) assert.isFalse(wv._wvUndoStacks().get(l).busy);
        return said;
    };
    const has = () => [LIB, DOC].filter((l) => lists[l].has("X"));
    const back = () => wv._wvUndoBatch(() => { write(LIB, ["X"], [], { label: "b" }); write(DOC, [], ["X"], { label: "b" }); });

    it("while the first half of a redo runs, a new action drops the other half: taken back, nothing on offer", async () => {
        for (const [from, other] of [[LIB, DOC], [DOC, LIB]]) {
            assert.isNull(await meanwhile("redo", from, from, () => { write(other, ["N"], [], { label: "new" }); }));
            assert.deepEqual(has(), [LIB], "from " + from);
            assert.deepEqual([labels(LIB, "redo"), labels(DOC, "redo")], [[], []]);
        }
    });

    it("the first list waits for the other half: a second key meanwhile does nothing", async () => {
        for (const [from, other] of [[LIB, DOC], [DOC, LIB]]) {
            let second: unknown = "none";
            assert.strictEqual(await meanwhile("undo", from, other, async () => { second = await wv._wvRedo(from); }), "a");
            assert.isNull(second);
            assert.deepEqual(has(), [LIB], "from " + from);
            assert.strictEqual(await wv._wvRedo(from), "a", "and the redo after it");
            assert.deepEqual(has(), [DOC]);
        }
    });

    it("the same thing moved again while its undo runs: the newer move stands, and can be undone", async () => {
        for (const from of [LIB, DOC]) {
            await meanwhile("undo", from, from, back);
            assert.deepEqual(has(), [LIB], "from " + from);
            assert.deepEqual([labels(LIB, "undo"), labels(DOC, "undo"), labels(LIB, "redo"), labels(DOC, "redo")], [["b"], ["b"], [], []]);
            assert.strictEqual(await wv._wvUndo(DOC), "b");
            assert.deepEqual(has(), [DOC]);
        }
    });

    it("moved again while the last half of a redo runs: the redone step goes under the newer one, neither waits for the other", async () => {
        for (const [from, other] of [[LIB, DOC], [DOC, LIB]]) {
            await meanwhile("redo", from, other, back);
            assert.deepEqual([labels(LIB, "undo"), labels(DOC, "undo")], [["b", "a"], ["b", "a"]], "from " + from);
            assert.deepEqual(has(), [LIB]);
            assert.strictEqual(await wv._wvUndo(from), "b");
            assert.deepEqual(has(), [DOC]);
            assert.strictEqual(await wv._wvUndo(from), "a");
            assert.deepEqual(has(), [LIB]);
        }
    });

    it("undone from both lists at the same moment: it runs once, and can be redone", async () => {
        for (const [from, other] of [[LIB, DOC], [DOC, LIB]]) {
            let second: unknown = "none";
            assert.strictEqual(await meanwhile("undo", from, from, async () => { second = await wv._wvUndo(other); }), "a");
            assert.isNull(second);
            assert.deepEqual(has(), [LIB], "from " + from);
            assert.strictEqual(await wv._wvRedo(other), "a");
            assert.deepEqual(has(), [DOC]);
        }
    });

    it("another thing moved between the same two folders while the undo runs: both halves are done, both histories say the same", async () => {
        for (const from of [LIB, DOC]) {
            // The folder (F) is what the two steps share; Y goes the way X went.
            await meanwhile("undo", from, from, () => wv._wvUndoBatch(() => {
                write(DOC, ["Y"], [], { label: "b", ids: ["Y", "F", "X"] }); write(LIB, [], ["Y"], { label: "b", ids: ["Y", "F", "X"] });
            }));
            assert.deepEqual(has(), [LIB], "from " + from);
            assert.deepEqual([LIB, DOC].filter((l) => lists[l].has("Y")), [DOC]);
            assert.deepEqual([labels(LIB, "undo"), labels(DOC, "undo"), labels(LIB, "redo"), labels(DOC, "redo")], [["b"], ["b"], [], []]);
        }
    });

    it("a cover of the same gesture does not count: there is no step of the user's to undo first", async () => {
        await wv._wvUndoBatch(() => { write(LIB, [], ["X"]); write(DOC, ["X'"], []); write(DOC, [], [], { ids: ["X'"], label: "same gesture" }); });
        assert.isNull(wv._wvUndoStop(LIB, "undo"));
        assert.isString(await wv._wvUndo(LIB));
    });

    it("a half that fails takes the older steps that need it along, and their other halves", async () => {
        for (const start of [LIB, DOC]) {
            for (const l of Object.keys(lists)) { lists[l].clear(); wv._wvUndoClear(l); }
            // X goes from the third list to the document, then on to the library.
            const to = (from: string, list: string) => wv._wvUndoBatch(() => ({ put: write(list, ["X"], []), take: write(from, [], ["X"]) }));
            lists["list:third"].add("X");
            await to("list:third", DOC);
            const last = await to(DOC, LIB);
            last.take.fail = true;
            assert.isNull(await wv._wvUndo(start));
            await wv._wvUndo(DOC);
            await wv._wvUndo("list:third");
            assert.deepEqual(Object.keys(lists).filter(l => lists[l].has("X")), [LIB], "from " + start);
        }
    });

    it("a new action recorded while a half fails stays on offer", async () => {
        lists[LIB].add("X");
        const during = { undo: () => { write(LIB, [], [], { ids: ["X"], label: "new" }); }, redo() {}, ids: () => ["X"] };
        wv._wvUndoRegisterType("during", during);
        await wv._wvUndoBatch(() => { write(LIB, [], ["X"], { type: "during" }); write(DOC, ["X'"], [], { fail: true }); });
        assert.isNull(await wv._wvUndo(LIB));
        assert.deepEqual(labels(LIB, "undo"), ["new"]);
        assert.isNull(wv._wvUndoPeek(DOC).undo);
    });
});
