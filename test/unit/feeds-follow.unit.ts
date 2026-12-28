// Node-tier unit tests for src/lib/feeds-follow.ts -- DEC-48 (MJT 2026-12-11 14:46, "A"):
// ONE Follow list = the ★ Researchers records; the names typed in Settings -> Feeds move over
// once (Review + Undo); a typed name matching several records gets no ★ and still counts as a
// plain name until MJT picks (Q3); every ★ record counts, also those never typed (Q2); This Is
// Me is the user's identity for Feeds instead of "Your names" (Q9). The old lists stay in
// feeds/settings.json, never cleared: a previous Weavero still reads them.
import { expect } from "chai";
import {
    wvFdMoveNorm, wvFdMoved, wvFdRecName, wvFdFollows, wvFdIdentity, wvFdFollowedIn, wvFdMovePlan,
    wvFdFollowSig, wvFdMoveUndoPlan, wvFdMoveApply, wvFdMoveUndo, wvFdUnreviewed, WvFdFollowRec,
    wvFdRankView, wvFdAuthorFollow, wvFdMoveEmpty, wvFdMovePlanSig, wvFdYou, wvFdOffFollowed,
    wvFdAskCands, wvFdAskSettled, wvFdAskOpen, wvFdAskSettle, wvFdMoveCanUndo, wvFdRefusalOf,
} from "../../src/lib/feeds-follow";
import { wvFdNameParse, wvFdAlertCheck, wvFdWatchedLine, wvFdWatchedAt } from "../../src/lib/feed-score";

const rec = (id: string, last: string, first: string, o: Partial<WvFdFollowRec> = {}): WvFdFollowRec =>
    Object.assign({ id, last, first, followed: false, variants: [], lines: [], modified: "2026-12-01T00:00:00.000Z" }, o);
const form = (value: string, status = "suggested") => ({ fact: "name.other", value, source: "openalex", status } as any);
const lists = (o: any = {}) => Object.assign({ myNames: [], followed: [], alerts: [], watched: [], citedPersons: [] }, o);
const MOVE = { v: 1 as const, at: "2026-12-16T02:00:00.000Z", starred: [], created: [], forms: [], ask: [], seen: [] as string[] };

describe("lib/feeds-follow -- before and after the switch-over", () => {
    it("typed lists and no move: nothing changes (the typed names, Your names)", () => {
        const recs = [rec("p1", "Lostrel", "Dorvin", { followed: true }), rec("p2", "Thoranel", "Mette-Jane", { self: true })];
        const s = lists({ followed: ["Villerond, Emeric"], myNames: ["Thoranel, M.-J."] });
        expect(wvFdMoved(s)).to.equal(false);
        expect(wvFdFollows(recs, s).map((f) => f.name)).to.deep.equal(["Villerond, Emeric"]);
        expect(wvFdFollows(recs, s)[0].id).to.equal(null);
        expect(wvFdIdentity(recs, s)).to.deep.equal(["Thoranel, M.-J."]);
    });

    it("both typed lists empty: switched over at once, nothing to review", () => {
        expect(wvFdMoved(lists())).to.equal(true);
        expect(wvFdMoved(lists({ alerts: ["drop impact"] }))).to.equal(true);
    });

    it("switched over: every ★ record counts, with its other forms, never a rejected one (Q2)", () => {
        const recs = [
            rec("p1", "Lostrel", "Dorvin", { followed: true, lines: [form("Lostrel, D."), form("Lostrel, Detlev", "rejected")] }),
            rec("p2", "Birrel", "Jamis C."),
        ];
        const f = wvFdFollows(recs, lists({ move: MOVE }));
        expect(f).to.have.length(1);
        expect(f[0]).to.deep.equal({ id: "p1", name: "Lostrel, Dorvin", forms: ["Lostrel, D."] });
    });

    it("switched over: This Is Me is the identity, name and forms (Q9); none = no own-paper boost", () => {
        const me = rec("p2", "Thoranel", "Mette-Jane", { self: true, lines: [form("Thoranel, M.-J.")] });
        // "Old, Name" was reviewed by the move: This Is Me replaces it.
        const done = Object.assign({}, MOVE, { seen: ["Old, Name"] });
        expect(wvFdIdentity([me], lists({ move: done, myNames: ["Old, Name"] }))).to.deep.equal(["Thoranel, Mette-Jane", "Thoranel, M.-J."]);
        expect(wvFdIdentity([rec("p1", "Lostrel", "Dorvin")], lists({ move: done, myNames: ["Old, Name"] }))).to.deep.equal([]);
    });

    it("switched over: a Your name typed after the move counts as typed until the Review takes it (master 03:03)", () => {
        const me = rec("p2", "Thoranel", "Mette-Jane", { self: true });
        expect(wvFdIdentity([me], lists({ move: MOVE, myNames: ["Late, Name", "Thoranel, Mette-Jane"] }))).to.deep.equal(["Thoranel, Mette-Jane", "Late, Name"]);
        expect(wvFdIdentity([], lists({ move: MOVE, myNames: ["Late, Name"] }))).to.deep.equal(["Late, Name"]);
    });

    it("an ambiguous typed name still counts as a plain name until a ★ record matches it (Q3)", () => {
        const a = rec("p1", "Lostrel", "Dorvin"), b = rec("p2", "Lostrel", "Dorvin");
        const move = Object.assign({}, MOVE, { ask: ["Lostrel, Dorvin"] });
        let f = wvFdFollows([a, b], lists({ move }));
        expect(f.map((x) => [x.id, x.name])).to.deep.equal([[null, "Lostrel, Dorvin"]]);
        b.followed = true;
        f = wvFdFollows([a, b], lists({ move }));
        expect(f.map((x) => [x.id, x.name])).to.deep.equal([["p2", "Lostrel, Dorvin"]]);
    });

    it("a record's name is written Last, First (a one-part name alone)", () => {
        expect(wvFdRecName(rec("p", "Lostrel", "Dorvin"))).to.equal("Lostrel, Dorvin");
        expect(wvFdRecName(rec("p", "孙鹏宁", ""))).to.equal("孙鹏宁");
    });
    it("blank lines never count; another spelling of a reviewed or ★ name is not a second person", () => {
        const s = lists({ followed: ["Lostrel, Dorvin", "  "], myNames: ["Thoranel, M.", ""] });
        expect(wvFdFollows([], s).map((f) => f.name)).to.deep.equal(["Lostrel, Dorvin"]);
        expect(wvFdIdentity([], s)).to.deep.equal(["Thoranel, M."]);
        const seen = Object.assign({}, MOVE, { seen: ["Lostrel, Dorvin"] });
        expect(wvFdUnreviewed(lists({ followed: ["Dorvin Lostrel"], move: seen })).followed).to.deep.equal([]);
        const star = [rec("p1", "Lostrel", "Dorvin", { followed: true })];
        expect(wvFdFollows(star, lists({ followed: ["Dorvin Lostrel"], move: MOVE })).map((f) => f.id)).to.deep.equal(["p1"]);
        const ask = Object.assign({}, MOVE, { ask: ["Birrel, J."] });
        expect(wvFdFollows([], lists({ followed: ["Birrel, J."], move: ask })).map((f) => f.name)).to.deep.equal(["Birrel, J."]);
    });
});

describe("lib/feeds-follow -- a feed item's followed authors", () => {
    const authors = (...ns: string[]) => ns.map((n) => wvFdNameParse(n));

    it("matches the record's name or one of its forms, and names the record once", () => {
        const f = [{ id: "p1", name: "Lostrel, Dorvin", forms: ["Lostrel, D."] }];
        expect(wvFdFollowedIn(f, authors("D. Lostrel", "Chao Sun"))).to.deep.equal(["Lostrel, Dorvin"]);
        expect(wvFdFollowedIn(f, authors("Dorvin Lostrel", "D. Lostrel"))).to.deep.equal(["Lostrel, Dorvin"]);
        expect(wvFdFollowedIn(f, authors("Chao Sun"))).to.deep.equal([]);
    });

    it("a plain typed name matches as the typed list did", () => {
        const f = [{ id: null, name: "Villerond, E.", forms: [] }];
        expect(wvFdFollowedIn(f, authors("Emeric Villerond"))).to.deep.equal(["Villerond, E."]);
    });
    it("an author that is no name is passed over", () => {
        const f = [{ id: "p1", name: "Lostrel, Dorvin", forms: [] }];
        expect(wvFdFollowedIn(f, authors("-", "D. Lostrel"))).to.deep.equal(["Lostrel, Dorvin"]);
    });
});

describe("lib/feeds-follow -- the one-time move (Review)", () => {
    it("sorts each typed name: one exact match, none, several, initials only, already ★", () => {
        const recs = [
            rec("p1", "Lostrel", "Dorvin"),
            rec("p2", "Josserel", "Cristan"), rec("p3", "Josserel", "Cristan"),
            rec("p4", "Birrel", "Jamis C."),
            rec("p5", "Villerond", "Emeric", { followed: true }),
            rec("p6", "Yarvell", "A. L.", { lines: [form("Yarvell, Alaric L.")] }),
        ];
        const s = lists({ followed: ["Lostrel, Dorvin", "Josserel, Cristan", "Birrel, J.", "Villerond, Emeric", "Zed, Quentel", "Alaric L. Yarvell"] });
        const p = wvFdMovePlan(recs, s);
        expect(p.follow).to.deep.equal([{ name: "Lostrel, Dorvin", id: "p1" }, { name: "Alaric L. Yarvell", id: "p6" }]);
        expect(p.ask).to.deep.equal([{ name: "Josserel, Cristan", ids: ["p2", "p3"] }, { name: "Birrel, J.", ids: ["p4"] }]);
        expect(p.already).to.deep.equal([{ name: "Villerond, Emeric", id: "p5" }]);
        expect(p.create).to.deep.equal(["Zed, Quentel"]);
    });

    it("lists the ★ records that join the ranking without having been typed (Q2)", () => {
        const recs = [rec("p1", "Lostrel", "Dorvin", { followed: true }), rec("p2", "Birrel", "Jamis C.", { followed: true })];
        expect(wvFdMovePlan(recs, lists({ followed: ["Lostrel, Dorvin"] })).joins).to.deep.equal(["p2"]);
    });

    it("offers the typed Your names that This Is Me lacks as its other forms (Q9)", () => {
        const me = rec("p9", "Thoranel", "Mette-Jane", { self: true, lines: [form("Thoranel, M.-J.")] });
        const p = wvFdMovePlan([me], lists({ myNames: ["Thoranel, Mette-Jane", "Thoranel, M.-J.", "Thoranel, M.", "Mette-Jane Thoranel"] }));
        expect(p.selfId).to.equal("p9");
        expect(p.forms).to.deep.equal(["Thoranel, M."]);
        expect(p.noSelf).to.deep.equal([]);
    });

    it("without This Is Me, the typed Your names are said, never applied", () => {
        const p = wvFdMovePlan([rec("p1", "Lostrel", "Dorvin")], lists({ myNames: ["Thoranel, M.-J."] }));
        expect(p.selfId).to.equal(null);
        expect(p.forms).to.deep.equal([]);
        expect(p.noSelf).to.deep.equal(["Thoranel, M.-J."]);
    });

    it("a blank or repeated typed name is reviewed once", () => {
        const p = wvFdMovePlan([], lists({ followed: ["Zed, Q.", " ", "Zed,  Q."] }));
        expect(p.create).to.deep.equal(["Zed, Q."]);
    });
    it("every form is tried, and a form that does not fit takes nothing away", () => {
        const recs = [
            rec("p1", "Yarvell", "A. L.", { lines: [form("Quist, Ann"), form("Yarvell, Alaric L.")] }),
            rec("p2", "Smith", "John", { lines: [form("Quist, John")] }),
            rec("p3", "Sandvik", "Ingrid", { lines: [form("Moen, Ingrid")] }),
        ];
        const p = wvFdMovePlan(recs, lists({ followed: ["Alaric L. Yarvell", "Smith, J.", "Moen, I."] }));
        expect(p.follow).to.deep.equal([{ name: "Alaric L. Yarvell", id: "p1" }]);
        expect(p.ask).to.deep.equal([{ name: "Smith, J.", ids: ["p2"] }, { name: "Moen, I.", ids: ["p3"] }]);
        expect(p.create).to.deep.equal([]);
    });
    it("a record starred, made or completed since the Review is not done again", () => {
        const me = rec("p9", "Thoranel", "Mette-Jane", { self: true });
        const recs = [rec("p1", "Birrel", "Jamis C."), rec("p2", "Lostrel", "Dorvin"), me];
        const p = wvFdMovePlan(recs, lists({ followed: ["Lostrel, Dorvin", "Zed, Quentel"], myNames: ["Thoranel, M."] }));
        recs[1].followed = true;
        recs.push(rec("p5", "Zed", "Quentel"));
        me.lines!.push(Object.assign(form("Thoranel, M.", "chosen"), { source: "me" }));
        const m = wvFdMoveApply(recs, p, MOVE.at, () => "pn");
        expect([m.starred, m.created, m.forms]).to.deep.equal([["p5"], [], []]);
        expect(recs.filter((r) => r.last === "Zed").map((r) => [r.id, r.followed])).to.deep.equal([["p5", true]]);
        expect(me.lines).to.have.length(1);
    });
    it("the ★ and the To check marks go to the records of the plan", () => {
        const recs = [rec("p1", "Birrel", "Jamis C."), rec("p2", "Lostrel", "Dorvin"), rec("p3", "Josserel", "Cristan"), rec("p4", "Josserel", "Cristan")];
        const m = wvFdMoveApply(recs, wvFdMovePlan(recs, lists({ followed: ["Lostrel, Dorvin", "Josserel, Cristan"] })), MOVE.at, () => "pn");
        expect([m.starred, m.checked]).to.deep.equal([["p2"], ["p3", "p4"]]);
        expect(recs.map((r) => r.followed)).to.deep.equal([false, true, false, false]);
        expect(recs.map((r) => r.check === true)).to.deep.equal([false, false, true, true]);
    });
    it("two spellings of one typed name are one; a name in both lists is noted once", () => {
        const recs: WvFdFollowRec[] = [];
        const p = wvFdMovePlan(recs, lists({ followed: ["Zed, Quentel", "Quentel Zed"], myNames: ["Zed, Quentel"] }));
        expect(p.create).to.deep.equal(["Zed, Quentel"]);
        expect(wvFdMoveApply(recs, p, MOVE.at, () => "pn").seen).to.deep.equal(["Zed, Quentel"]);
    });
    it("a form rejected on This Is Me is not offered back", () => {
        const me = rec("p9", "Thoranel", "Mette-Jane", { self: true, lines: [form("Thoranel, M.", "rejected")] });
        expect(wvFdMovePlan([me], lists({ myNames: ["Thoranel, M."] })).forms).to.deep.equal([]);
    });
});

describe("lib/feeds-follow -- Undo", () => {
    it("un-stars what the move starred, removes the records it made unless edited since, drops its forms", () => {
        const at = MOVE.at;
        const recs = [
            rec("p1", "Lostrel", "Dorvin", { followed: true, modified: at }),
            rec("p2", "Zed", "Quentel", { followed: true, modified: at }),
            rec("p3", "Ash", "Ann", { followed: true, modified: "2026-12-17T09:00:00.000Z" }),
            // The move writes its forms as the user's own ("me", chosen).
            rec("p9", "Thoranel", "Mette-Jane", { self: true, lines: [Object.assign(form("Thoranel, M.", "chosen"), { source: "me" })] }),
        ];
        const move = Object.assign({}, MOVE, { starred: ["p1"], created: ["p2", "p3", "p404"], forms: [{ id: "p9", value: "Thoranel, M." }] });
        const u = wvFdMoveUndoPlan(recs, move);
        expect(u.unstar).to.deep.equal(["p1", "p3"]);
        expect(u.remove).to.deep.equal(["p2"]);
        expect(u.forms).to.deep.equal([{ id: "p9", value: "Thoranel, M." }]);
    });
    it("Undo takes off the ★, the form and the check mark, and names each changed record once", () => {
        const mine = Object.assign(form("Lostrel, D.", "chosen"), { source: "me" });
        const recs = [
            rec("p1", "Lostrel", "Dorvin", { followed: true, check: true, lines: [mine] }),
            rec("p3", "Ash", "Ann", { followed: true, modified: "2026-12-17T09:00:00.000Z" }),
        ];
        const m = Object.assign({}, MOVE, { starred: ["p1", "p3"], created: ["p3"], forms: [{ id: "p1", value: "Lostrel, D." }], checked: ["p1"] });
        const u = wvFdMoveUndo(recs, m);
        expect(u.changed.map((r) => r.id)).to.deep.equal(["p1", "p3"]);
        expect(u.removed).to.deep.equal([]);
        expect([recs[0].followed, recs[0].check, recs[0].lines, recs[1].followed]).to.deep.equal([false, false, [], false]);
    });
    it("nothing to undo where the user did it already, or where the record is gone", () => {
        const recs = [
            rec("p1", "Lostrel", "Dorvin", { check: false }),
            rec("p2", "Zed", "Quentel", { followed: true, check: true, modified: MOVE.at }),
            rec("p9", "Thoranel", "Mette-Jane", { self: true }),
        ];
        const m = Object.assign({}, MOVE, { starred: ["p1", "p404"], created: ["p2"], forms: [{ id: "p9", value: "Thoranel, M." }], checked: ["p1", "p2", "p404"] });
        expect(wvFdMoveUndoPlan(recs, m)).to.deep.equal({ unstar: [], remove: ["p2"], forms: [], uncheck: [] });
    });
});

describe("lib/feeds-follow -- down and up again (master 2026-12-16 02:43)", () => {
    // A user goes back to 1.3.x and edits a Feeds list: its _wvFdSettingsSet writes the five
    // lists only, so `move` is gone. At the next upgrade the move is offered again and must be
    // safe: what is ★ stays ★, no second record for a name, no second form line, the names
    // typed meanwhile included; and its Undo gives back only what it did itself.
    let seq = 0;
    const mkId = () => "pn" + (++seq);

    it("a second move after the mark was lost stars nothing twice and makes nothing twice", () => {
        const me = rec("p9", "Thoranel", "Mette-Jane", { self: true });
        const recs: WvFdFollowRec[] = [rec("p1", "Lostrel", "Dorvin"), me];
        const s1 = lists({ followed: ["Lostrel, Dorvin", "Zed, Quentel"], myNames: ["Thoranel, M."] });
        const m1 = wvFdMoveApply(recs, wvFdMovePlan(recs, s1), "2026-12-16T02:00:00.000Z", mkId);
        expect(m1.starred).to.deep.equal(["p1"]);
        expect(m1.created).to.have.length(1);
        const zed = m1.created[0];
        expect(recs.find((r) => r.id === zed)).to.include({ last: "Zed", first: "Quentel", followed: true });
        expect(m1.forms).to.deep.equal([{ id: "p9", value: "Thoranel, M." }]);
        // 1.3.x: the mark is gone, a name was typed meanwhile.
        const s2 = lists({ followed: ["Lostrel, Dorvin", "Zed, Quentel", "Birrel, Jamis C."], myNames: ["Thoranel, M."] });
        expect(wvFdMoved(s2)).to.equal(false);
        const p2 = wvFdMovePlan(recs, s2);
        expect(p2.already.map((x) => x.name)).to.deep.equal(["Lostrel, Dorvin", "Zed, Quentel"]);
        expect(p2.follow).to.deep.equal([]);
        expect(p2.create).to.deep.equal(["Birrel, Jamis C."]);
        expect(p2.forms).to.deep.equal([]);
        const m2 = wvFdMoveApply(recs, p2, "2026-12-20T10:00:00.000Z", mkId);
        expect(recs.filter((r) => r.last === "Zed")).to.have.length(1);
        expect(me.lines!.filter((l) => l.value === "Thoranel, M.")).to.have.length(1);
        expect(m2.starred).to.deep.equal([]);
        expect(m2.forms).to.deep.equal([]);
        // Its Undo: only Birrel, made by the second move; Lostrel, Zed and the form stay.
        const u = wvFdMoveUndoPlan(recs, m2);
        expect(u.unstar).to.deep.equal([]);
        expect(u.remove).to.deep.equal(m2.created);
        expect(u.forms).to.deep.equal([]);
        wvFdMoveUndo(recs, m2);
        expect(recs.find((r) => r.id === "p1")!.followed).to.equal(true);
        expect(recs.find((r) => r.id === zed)!.followed).to.equal(true);
        expect(recs.some((r) => r.last === "Birrel")).to.equal(false);
        expect(me.lines!.filter((l) => l.value === "Thoranel, M.")).to.have.length(1);
    });

    it("no typed lists = switched over; names typed later (old Weavero, an import) are offered, not skipped", () => {
        const recs = [rec("p1", "Lostrel", "Dorvin", { followed: true })];
        expect(wvFdMoved(lists())).to.equal(true);
        const later = lists({ followed: ["Birrel, Jamis C."] });
        expect(wvFdMoved(later)).to.equal(false);
        expect(wvFdMovePlan(recs, later).create).to.deep.equal(["Birrel, Jamis C."]);
    });

    it("with the mark kept, a typed name it never reviewed counts as a plain name and is offered", () => {
        const recs = [rec("p1", "Lostrel", "Dorvin", { followed: true })];
        const move = Object.assign({}, MOVE, { seen: ["Lostrel, Dorvin"] });
        const s = lists({ followed: ["Lostrel, Dorvin", "Birrel, Jamis C."], move });
        expect(wvFdMoved(s)).to.equal(true);
        expect(wvFdUnreviewed(s)).to.deep.equal({ followed: ["Birrel, Jamis C."], myNames: [] });
        expect(wvFdFollows(recs, s).map((f) => [f.id, f.name])).to.deep.equal([["p1", "Lostrel, Dorvin"], [null, "Birrel, Jamis C."]]);
        expect(wvFdMovePlan(recs, s).create).to.deep.equal(["Birrel, Jamis C."]);
        expect(wvFdMovePlan(recs, s).already.map((x) => x.name)).to.deep.equal([]);
    });

    it("Undo after the user edited a record the move made keeps the record, un-starred", () => {
        const recs: WvFdFollowRec[] = [];
        const m = wvFdMoveApply(recs, wvFdMovePlan(recs, lists({ followed: ["Zed, Quentel"] })), "2026-12-16T02:00:00.000Z", mkId);
        recs[0].modified = "2026-12-17T08:00:00.000Z";
        wvFdMoveUndo(recs, m);
        expect(recs).to.have.length(1);
        expect(recs[0].followed).to.equal(false);
    });
    it("a second Review adds to the first mark; its Undo removes the record the second one made", () => {
        const recs = [rec("p1", "Lostrel", "Dorvin", { lines: [form("Moen, Dorvin")] })];
        const prev = Object.assign({}, MOVE, { starred: ["p1"], seen: ["Lostrel, Dorvin"] });
        const s = lists({ followed: ["Lostrel, Dorvin", "Moen, Dorvin", "Zed, Quentel"], move: prev });
        const m = wvFdMoveApply(recs, wvFdMovePlan(recs, s), "2026-12-20T10:00:00.000Z", () => "pz", prev);
        expect([m.at, m.starred, m.created]).to.deep.equal([MOVE.at, ["p1"], ["pz"]]);
        const u = wvFdMoveUndoPlan(recs, m);
        expect([u.unstar, u.remove]).to.deep.equal([["p1"], ["pz"]]);
    });
});

describe("lib/feeds-follow -- stored shapes", () => {
    it("the move mark is read whole or not at all", () => {
        expect(wvFdMoveNorm(null)).to.equal(null);
        expect(wvFdMoveNorm({ v: 1 })).to.equal(null);
        expect(wvFdMoveNorm({ v: 1, at: "2026-12-16T02:00:00.000Z", starred: ["p1", 3], created: "x", forms: [{ id: "p9", value: "A, B" }, { id: 1 }], ask: ["N, M"] }))
            .to.deep.equal({ v: 1, at: "2026-12-16T02:00:00.000Z", starred: ["p1"], created: [], forms: [{ id: "p9", value: "A, B" }], ask: ["N, M"], seen: [] });
    });

    it("the follow signature moves with a ★, a form, This Is Me; not with a note", () => {
        const a = [rec("p1", "Lostrel", "Dorvin", { followed: true }), rec("p2", "Birrel", "Jamis")];
        const base = wvFdFollowSig(a);
        const b = JSON.parse(JSON.stringify(a)); b[1].followed = true;
        const c = JSON.parse(JSON.stringify(a)); c[0].lines = [form("Lostrel, D.")];
        const d = JSON.parse(JSON.stringify(a)); d[1].self = true;
        const e = JSON.parse(JSON.stringify(a)); e[0].notes = "seminar 2026"; e[1].notes = "x";
        expect(wvFdFollowSig(b)).to.not.equal(base);
        expect(wvFdFollowSig(c)).to.not.equal(base);
        expect(wvFdFollowSig(d)).to.not.equal(base);
        expect(wvFdFollowSig(e)).to.equal(base);
    });

    // The master's review of slice 1 (2026-12-16 03:03, point 1): once this version ranked by the ★ records,
    // names typed later (an import, a 1.3.x edit) never take their place.
    it("the empty mark: switched over with nothing to undo; names typed after it are plain names, the ★ still count", () => {
        const m = wvFdMoveEmpty("2026-12-16T03:10:00.000Z");
        expect(wvFdMoveNorm(m)).to.deep.equal(m);
        expect(m).to.deep.equal({ v: 1, at: "2026-12-16T03:10:00.000Z", starred: [], created: [], forms: [], ask: [], seen: [] });
        const recs = [rec("p1", "Lostrel", "Dorvin", { followed: true })];
        const s = lists({ followed: ["Birrel, Jamis C."], move: m });
        expect(wvFdMoved(s)).to.equal(true);
        expect(wvFdFollows(recs, s).map((f) => [f.id, f.name])).to.deep.equal([["p1", "Lostrel, Dorvin"], [null, "Birrel, Jamis C."]]);
        expect(wvFdMoveUndoPlan(recs, m)).to.deep.include({ unstar: [], remove: [], forms: [] });
    });
    it("the signature: not a plain record's name, but a ★ record that becomes This Is Me; a mark of another version is none", () => {
        const a = [rec("p1", "Lostrel", "Dorvin", { followed: true }), rec("p2", "Birrel", "Jamis")];
        const base = wvFdFollowSig(a);
        expect(wvFdFollowSig([a[0], rec("p2", "Birrel", "Jim")])).to.equal(base);
        expect(wvFdFollowSig([Object.assign({}, a[0], { self: true }), a[1]])).to.not.equal(base);
        expect(wvFdMoveNorm(Object.assign({}, MOVE, { v: 2 }))).to.equal(null);
    });
});

// The Relevance Features switches of the Feeds right-click (DEC-48 Q5 "S-E", page state SE1): each takes its
// signal out of the ranking only; the lists themselves are untouched (the alerts file still names them).
describe("lib/feeds-follow -- the Relevance Features switches", () => {
    const s0 = lists({ followed: ["Lostrel, Dorvin"], myNames: ["Thoranel, M.-J."], alerts: ["drop impact"], watched: ["10.1/x"], citedPersons: ["Birrel, J."] });
    const follows = [{ id: null, name: "Lostrel, Dorvin", forms: [] }];
    const ALL = { followed: true, mine: true, alerts: true };

    it("every switch on: the very same lists (no new signature for anyone)", () => {
        const v = wvFdRankView(s0, follows, ["Thoranel, M.-J."], ALL);
        expect(v.s).to.equal(s0);
        expect(v.follows).to.equal(follows);
        expect(v.mine).to.deep.equal(["Thoranel, M.-J."]);
    });

    it("Followed Researchers off: nobody followed, typed or ★; the rest as it was", () => {
        const v = wvFdRankView(s0, follows, ["Thoranel, M.-J."], Object.assign({}, ALL, { followed: false }));
        expect(v.follows).to.deep.equal([]);
        expect(v.s.followed).to.deep.equal([]);
        expect(v.s.alerts).to.deep.equal(["drop impact"]);
        expect(v.mine).to.deep.equal(["Thoranel, M.-J."]);
        expect(s0.followed).to.deep.equal(["Lostrel, Dorvin"], "the stored lists untouched");
    });

    it("Your Papers off: no own-paper names; Keyword Alerts off: no alert", () => {
        const v = wvFdRankView(s0, follows, ["Thoranel, M.-J."], { followed: true, mine: false, alerts: false });
        expect(v.mine).to.deep.equal([]);
        expect(v.s.myNames).to.deep.equal([]);
        expect(v.s.alerts).to.deep.equal([]);
        expect(v.follows).to.equal(follows);
        expect(v.s.watched).to.deep.equal(["10.1/x"], "the lists no switch reads stay");
        expect(v.s.citedPersons).to.deep.equal(["Birrel, J."]);
    });
});

// Follow on an author's right-click (DEC-48 Q1 "A", Q3, Q7; page FA1 / FA2).
describe("lib/feeds-follow -- Follow on an author", () => {
    const m = (id: string, match: "exact" | "initials", followed = false) => ({ rec: { id, followed }, match });

    it("no researcher of that name: Follow makes the record and follows it", () => {
        expect(wvFdAuthorFollow([])).to.deep.equal({ kind: "new" });
    });

    it("one exact match: Follow or Unfollow on it, initials-only namesakes aside (Q3)", () => {
        expect(wvFdAuthorFollow([m("p1", "exact")])).to.deep.equal({ kind: "toggle", id: "p1", followed: false });
        expect(wvFdAuthorFollow([m("p2", "initials", true), m("p1", "exact", true)])).to.deep.equal({ kind: "toggle", id: "p1", followed: true });
    });

    it("several exact matches: Follow ▸, one entry per match (Q7)", () => {
        expect(wvFdAuthorFollow([m("p1", "exact"), m("p2", "initials"), m("p3", "exact", true)])).to.deep.equal({ kind: "pick", ids: ["p1", "p3"] });
    });

    it("initials-only matches: Follow ▸ with them, never a ★ on a guess", () => {
        expect(wvFdAuthorFollow([m("p2", "initials"), m("p2", "initials")])).to.deep.equal({ kind: "pick", ids: ["p2"] });
    });
});

// The live line under the alert box of the "Keyword Alerts and Watched Papers" window (DEC-48 Q8: a placeholder
// `words "a phrase" -excluded` + a live line as the user types: a count, or what is wrong).
describe("lib/feed-score -- an alert as it is typed", () => {
    it("words, a phrase, an exclusion: an alert that can match", () => {
        const c = wvFdAlertCheck('bubble "drop impact" -review');
        expect([c.ok, c.why]).to.deep.equal([true, ""]);
        expect(c.alert && c.alert.phrases).to.deep.equal([["drop", "impact"]]);
    });
    it("a quotation mark not closed: said, never counted", () => {
        expect(wvFdAlertCheck('bubble "drop impact')).to.deep.equal({ ok: false, alert: null, why: "quote" });
    });
    it("only exclusions: nothing to find, said (it would match nothing)", () => {
        expect(wvFdAlertCheck("-review -\"large eddy\"")).to.deep.equal({ ok: false, alert: null, why: "nothing" });
    });
    it("an empty box: nothing to say", () => {
        expect(wvFdAlertCheck("   ")).to.deep.equal({ ok: false, alert: null, why: "empty" });
    });
});

describe("lib/feed-score -- Watch for Citations on an item (DEC-48 Q12)", () => {
    it("the line an item adds: its DOI then its title, or its title alone", () => {
        expect(wvFdWatchedLine("10.1234/AB.1", "Drop impact")).to.equal("10.1234/AB.1 Drop impact");
        expect(wvFdWatchedLine("", "  Drop   impact ")).to.equal("Drop impact");
        expect(wvFdWatchedLine("10.1234/ab.1", "")).to.equal("10.1234/ab.1");
    });
    it("an item is watched when a line holds its DOI (any case) or is its title", () => {
        const lines = ["Something else", "10.1234/AB.1 Old title", "drop impact on films"];
        expect(wvFdWatchedAt(lines, "10.1234/ab.1", "New title")).to.equal(1);
        expect(wvFdWatchedAt(lines, "", "Drop  impact on Films")).to.equal(2);
        expect(wvFdWatchedAt(["10.9/x Drop impact on films"], "", "Drop impact on films")).to.equal(0, "a line with a DOI then the title");
        expect(wvFdWatchedAt(lines, "10.1234/zz.9", "Unknown")).to.equal(-1);
        expect(wvFdWatchedAt(lines, "", "")).to.equal(-1, "an item with neither is never watched");
    });
    // rev-feeds 1 (2026-12-23): the ranking's own rule (wvFdWatchedIs), two DOIs are two papers.
    it("the same title under another DOI is another paper: a preprint, another Editorial", () => {
        const lines = ["10.1017/jfm.9 Drop impact on thin liquid films", "10.5555/ed.1 Editorial"];
        expect(wvFdWatchedAt(lines, "10.48550/arXiv.9", "Drop impact on thin liquid films")).to.equal(-1);
        expect(wvFdWatchedAt(lines, "10.5555/ed.2", "Editorial")).to.equal(-1);
        expect(wvFdWatchedAt(lines, "10.1017/JFM.9", "Drop impact on thin liquid films")).to.equal(0);
        expect(wvFdWatchedAt(lines, "", "Drop impact on thin liquid films")).to.equal(0, "an item without a DOI: by its title");
    });
    it("a DOI is not found inside a longer one", () => {
        expect(wvFdWatchedAt(["10.1234/ab.12 A paper"], "10.1234/ab.1", "")).to.equal(-1);
    });
});

// The master's review of 3b (2026-12-16 03:52): the Review names who moves, folded; the You line
// says what counts; Researchers off says the ★ still count (Q4 + 15:26); Apply runs the plan shown.
describe("lib/feeds-follow -- what Settings -> Feeds says (review of 3b)", () => {
    it("the Review's signature moves when a record is ★ or made, and only then", () => {
        const recs = [rec("p1", "Lostrel", "Dorvin"), rec("p2", "Birrel", "Jamis C.")];
        const s = lists({ followed: ["Lostrel, Dorvin"] });
        const a = wvFdMovePlanSig(wvFdMovePlan(recs, s));
        expect(wvFdMovePlanSig(wvFdMovePlan(recs, s))).to.equal(a, "the same records, the same Review");
        const notes = recs.map((r) => Object.assign({}, r, { modified: "2026-12-16T03:00:00.000Z" }));
        expect(wvFdMovePlanSig(wvFdMovePlan(notes, s))).to.equal(a, "an edit that moves nothing");
        const starred = [recs[0], Object.assign({}, recs[1], { followed: true })];
        expect(wvFdMovePlanSig(wvFdMovePlan(starred, s))).to.not.equal(a, "a ★ added: it joins");
        expect(wvFdMovePlanSig(wvFdMovePlan([...recs, rec("p3", "Lostrel", "Dorvin")], s))).to.not.equal(a, "a namesake made: to pick");
    });

    it("You: what counts now -- the typed names before the move, This Is Me after it", () => {
        const me = rec("p9", "Thoranel", "Mette-Jane", { self: true });
        expect(wvFdYou([me], lists({ myNames: ["Thoranel, M.-J."], followed: ["Lostrel, D."] }))).to.deep.equal({ kind: "typed", names: ["Thoranel, M.-J."] }, "before the move: the typed names count, not the record");
        expect(wvFdYou([me], lists({ followed: ["Lostrel, D."] }))).to.deep.equal({ kind: "self-later", name: "Thoranel, Mette-Jane" }, "before the move with no typed name: nothing counts yet");
        expect(wvFdYou([], lists({ followed: ["Lostrel, D."] }))).to.deep.equal({ kind: "none" });
        expect(wvFdYou([me], lists({ move: MOVE }))).to.deep.equal({ kind: "self", name: "Thoranel, Mette-Jane" });
        expect(wvFdYou([], lists({ move: MOVE }))).to.deep.equal({ kind: "none" }, "after the move, no This Is Me: no own-paper boost (Q9)");
        expect(wvFdYou([], lists({ move: MOVE, myNames: ["Thoranel, M."] }))).to.deep.equal({ kind: "typed", names: ["Thoranel, M."] }, "a Your name typed after the move counts as typed");
    });

    it("Researchers off: the ★ records that still count, or nothing when none is followed (Q4, 15:26)", () => {
        const recs = [rec("p1", "Lostrel", "Dorvin", { followed: true }), rec("p2", "Birrel", "Jamis C.", { followed: true }), rec("p3", "Zed", "Q.")];
        const moved = lists({ move: MOVE });
        expect(wvFdOffFollowed(recs, moved, false)).to.equal(2);
        expect(wvFdOffFollowed(recs, moved, true)).to.equal(0, "Researchers on: nothing to say");
        expect(wvFdOffFollowed([recs[2]], moved, false)).to.equal(0, "nobody followed: nothing to say");
        expect(wvFdOffFollowed(recs, lists({ followed: ["Lostrel, D."] }), false)).to.equal(0, "before the move no record counts");
    });
});

describe("lib/feeds-follow -- Which one? (DEC-48 Q3; master 2026-12-16 04:3x, point B)", () => {
    // MJT 2026-12-11 14:51, "Follow none, ask me (Recommended)": a typed name that several records
    // may be goes to To check as "Which one?" and keeps counting as a plain name until MJT picks.
    const ids = (rs: WvFdFollowRec[]) => rs.map((r) => r.id);

    it("the candidates: the exact namesakes, else the records that fit by initials", () => {
        const recs = [rec("p1", "Smith", "John"), rec("p2", "Smith", "Jane"), rec("p3", "Smith", "J."), rec("p4", "Jones", "John")];
        expect(ids(wvFdAskCands(recs, "Smith, John"))).to.deep.equal(["p1"]);
        expect(ids(wvFdAskCands(recs.filter((r) => r.id !== "p1"), "Smith, John"))).to.deep.equal(["p3"]);
        expect(ids(wvFdAskCands(recs, "Smith, J."))).to.deep.equal(["p3"]);
        expect(ids(wvFdAskCands([rec("p1", "Smith", "John"), rec("p2", "Smith", "Jane")], "Smith, J."))).to.deep.equal(["p1", "p2"]);
        expect(wvFdAskCands(recs, "Nobody, N.")).to.deep.equal([]);
    });

    it("an initials ★ settles the name: \"Smith, J.\" and a ★ \"Smith, John\" count once, not twice (master's hole)", () => {
        const john = rec("p1", "Smith", "John"), jane = rec("p2", "Smith", "Jane");
        const move = Object.assign({}, MOVE, { ask: ["Smith, J."], seen: ["Smith, J."] });
        expect(wvFdFollows([john, jane], lists({ move })).map((f) => [f.id, f.name])).to.deep.equal([[null, "Smith, J."]]);
        expect(wvFdAskSettled([john, jane], "Smith, J.")).to.equal(false);
        john.followed = true;
        expect(wvFdAskSettled([john, jane], "Smith, J.")).to.equal(true);
        expect(wvFdFollows([john, jane], lists({ move })).map((f) => [f.id, f.name])).to.deep.equal([["p1", "Smith, John"]]);
    });

    it("before the move the typed lines count as the dev line counted them: never merged by name key (review, Minor 5)", () => {
        const s = lists({ followed: ["Smith, John", "John Smith"], myNames: ["Thoranel, Mette-Jane", "Mette-Jane Thoranel"] });
        expect(wvFdFollows([], s).map((f) => f.name)).to.deep.equal(["Smith, John", "John Smith"]);
        expect(wvFdIdentity([], s)).to.deep.equal(["Thoranel, Mette-Jane", "Mette-Jane Thoranel"]);
    });

    it("the move marks the candidates To check, notes only those it marked, and its Undo takes them off", () => {
        const a = rec("p1", "Lostrel", "Dorvin"), b = rec("p2", "Lostrel", "Dorvin", { check: true });
        const recs = [a, b];
        const m = wvFdMoveApply(recs, wvFdMovePlan(recs, lists({ followed: ["Lostrel, Dorvin"] })), "2026-12-16T04:40:00.000Z", () => "pn");
        expect(m.ask).to.deep.equal(["Lostrel, Dorvin"]);
        expect(a.check).to.equal(true);
        expect(m.checked).to.deep.equal(["p1"], "p2 was To check already");
        const u = wvFdMoveUndo(recs, m);
        expect(a.check).to.equal(false);
        expect(b.check).to.equal(true, "never one it did not mark");
        expect(u.changed.map((r) => r.id)).to.deep.equal(["p1"]);
    });

    it("a candidate already ★ when the move runs: the name is the user's pick (already), nothing marked", () => {
        const recs = [rec("p1", "Smith", "John", { followed: true }), rec("p2", "Smith", "Jane")];
        const p = wvFdMovePlan(recs, lists({ followed: ["Smith, J."] }));
        expect(p.ask).to.deep.equal([]);
        expect(p.already).to.deep.equal([{ name: "Smith, J.", id: "p1" }]);
        const twins = [rec("p3", "Birrel", "Jamis", { followed: true }), rec("p4", "Birrel", "Jamis", { followed: true })];
        expect(wvFdMovePlan(twins, lists({ followed: ["Birrel, Jamis"] })).already).to.deep.equal([{ name: "Birrel, Jamis", id: "p3" }]);
    });

    it("Follow This One: the name leaves ask, the To check marks it set come off", () => {
        const a = rec("p1", "Lostrel", "Dorvin", { check: true }), b = rec("p2", "Lostrel", "Dorvin", { check: true });
        const m = Object.assign({}, MOVE, { ask: ["Lostrel, Dorvin"], seen: ["Lostrel, Dorvin"], checked: ["p1", "p2"] });
        expect(wvFdAskSettle([a, b], m).changed).to.equal(false, "nothing answered yet");
        b.followed = true;
        const st = wvFdAskSettle([a, b], m);
        expect(st.changed).to.equal(true);
        expect(st.move.ask).to.deep.equal([]);
        expect(st.move.seen).to.deep.equal(["Lostrel, Dorvin"], "still reviewed: no plain name any more");
        expect(st.uncheck).to.deep.equal(["p1", "p2"]);
        expect(st.move.checked || []).to.deep.equal([]);
    });

    it("None of Them: its own name only; a mark another open name needs stays", () => {
        // "Smith, J." may be John or Jane; "Smith, Jo." only John (initials both): John is shared.
        const john = rec("p1", "Smith", "John", { check: true }), jane = rec("p2", "Smith", "Jane", { check: true });
        const m = Object.assign({}, MOVE, { ask: ["Smith, J.", "Smith, John A."], checked: ["p1", "p2"] });
        expect(ids(wvFdAskCands([john, jane], "Smith, John A."))).to.deep.equal(["p1"]);
        const st = wvFdAskSettle([john, jane], m, "Smith, J.");
        expect(st.move.ask).to.deep.equal(["Smith, John A."]);
        expect(st.uncheck).to.deep.equal(["p2"], "Jane: no open name needs her");
        expect(st.move.checked).to.deep.equal(["p1"], "John: still asked by the other name");
    });

    it("two names that share a candidate: its ★ settles both (the rule written in the lib)", () => {
        const john = rec("p1", "Smith", "John", { check: true, followed: true }), jane = rec("p2", "Smith", "Jane", { check: true });
        const m = Object.assign({}, MOVE, { ask: ["Smith, J.", "Smith, John A."], checked: ["p1", "p2"] });
        const st = wvFdAskSettle([john, jane], m);
        expect(st.move.ask).to.deep.equal([]);
        expect(st.uncheck).to.deep.equal(["p1", "p2"]);
    });

    it("a name with no candidate left stays open, asked nowhere but listed (a record removed or renamed)", () => {
        const m = Object.assign({}, MOVE, { ask: ["Gone, Name"], checked: ["p9"] });
        expect(wvFdAskOpen([rec("p1", "Other", "One")], m)).to.deep.equal([{ name: "Gone, Name", ids: [] }]);
        const st = wvFdAskSettle([rec("p1", "Other", "One")], m);
        expect(st.move.ask).to.deep.equal(["Gone, Name"]);
        expect(st.move.checked || []).to.deep.equal([], "the removed record's id is dropped");
        expect(st.uncheck).to.deep.equal([]);
        expect(wvFdFollows([], lists({ move: m })).map((f) => f.name)).to.deep.equal(["Gone, Name"], "it keeps counting as a plain name");
    });

    it("the mark reads its check marks, and a mark written before them reads none", () => {
        expect(wvFdMoveNorm(Object.assign({}, MOVE, { checked: ["p1", 3, "p1"] }))!.checked).to.deep.equal(["p1"]);
        expect(wvFdMoveNorm(MOVE)!.checked || []).to.deep.equal([]);
        expect(wvFdMoveEmpty("2026-12-16T04:40:00.000Z").checked || []).to.deep.equal([]);
    });
    it("a mark the user took off is not taken off again; You is the record marked, wherever it stands", () => {
        const a = rec("p1", "Lostrel", "Dorvin", { check: false }), b = rec("p2", "Lostrel", "Dorvin", { check: true, followed: true });
        const m = Object.assign({}, MOVE, { ask: ["Lostrel, Dorvin"], checked: ["p1", "p2"] });
        expect(wvFdAskSettle([a, b], m).uncheck).to.deep.equal(["p2"]);
        const me = rec("p9", "Thoranel", "Mette-Jane", { self: true });
        expect(wvFdYou([a, me], lists({ move: MOVE }))).to.deep.equal({ kind: "self", name: "Thoranel, Mette-Jane" });
        expect(wvFdYou([a], lists({ move: MOVE }))).to.deep.equal({ kind: "none" });
    });
});

describe("lib/feeds-follow -- Undo offered once a typed name was reviewed (master 2026-12-16 04:4x)", () => {
    it("the mark of an empty switch-over: no Undo; a move that reviewed a name: Undo", () => {
        expect(wvFdMoveCanUndo(null)).to.equal(false);
        expect(wvFdMoveCanUndo(wvFdMoveEmpty("2026-12-16T04:50:00.000Z"))).to.equal(false);
        expect(wvFdMoveCanUndo(Object.assign({}, MOVE, { seen: ["Smith, J."] }))).to.equal(true);
        expect(wvFdMoveCanUndo(Object.assign({}, MOVE, { seen: ["Lostrel, Dorvin"], starred: ["p1"] }))).to.equal(true);
    });

    it("one ambiguous name, None of Them: nothing of the move's own left, Undo still offered; after Undo a plain name again, the Review due", () => {
        const recs = [rec("p1", "Lostrel", "Dorvin"), rec("p2", "Lostrel", "Dorvin")];
        const s = lists({ followed: ["Lostrel, Dorvin"] });
        const m = wvFdMoveApply(recs, wvFdMovePlan(recs, s), "2026-12-16T04:50:00.000Z", () => "pn");
        expect(m.ask).to.deep.equal(["Lostrel, Dorvin"]);
        const st = wvFdAskSettle(recs, m, "Lostrel, Dorvin");
        for (const id of st.uncheck) recs.find((r) => r.id === id)!.check = false;
        const answered = st.move;
        expect([answered.ask, answered.starred, answered.created, answered.forms, answered.checked || []]).to.deep.equal([[], [], [], [], []]);
        expect(answered.seen).to.deep.equal(["Lostrel, Dorvin"]);
        expect(wvFdFollows(recs, lists({ followed: s.followed, move: answered }))).to.deep.equal([], "answered: not counted");
        expect(wvFdMoveCanUndo(answered)).to.equal(true);
        wvFdMoveUndo(recs, answered);
        const back = lists({ followed: s.followed, move: null });
        expect(wvFdMoved(back)).to.equal(false, "the Review is due again");
        expect(wvFdFollows(recs, back).map((f) => [f.id, f.name])).to.deep.equal([[null, "Lostrel, Dorvin"]]);
    });
});

describe("lib/feeds-follow -- wvFdRefusalOf(): why a move, its Undo or an answer was refused, for the interface's own words", () => {
    it("each flag of modules/feeds.ts; any other failure is none", () => {
        const of = (o: object) => wvFdRefusalOf(Object.assign(new Error("English, for the log"), o));
        expect(of({ wvFdPeopleReadOnly: "newer" })).to.deep.equal({ why: "newer", file: "" });
        for (const w of ["io-error", "missing"]) expect(of({ wvFdPeopleReadOnly: w }), w).to.deep.equal({ why: "unreadable", file: "" });
        expect(of({ wvFdWriteFailed: "people.json" })).to.deep.equal({ why: "write", file: "people.json" });
        expect(of({ wvFdNotCand: true })).to.deep.equal({ why: "gone", file: "" });
        for (const e of [new Error("x"), of, null, undefined, "x"]) expect(wvFdRefusalOf(e)).to.equal(null);
    });
});

describe("feeds-follow -- a followed person typed by initials", () => {
    it("is told as already followed only, not as joining too", () => {
        const rec = (id: string, last: string, first: string) => ({ id, last, first, followed: true, lines: [] }) as unknown as Parameters<typeof wvFdMovePlan>[0][0];
        const p = wvFdMovePlan([rec("p1", "Tamsen", "Orvil"), rec("p2", "Quill", "Ada")], { myNames: [], followed: ["Tamsen, O."] });
        expect([p.already, p.joins]).to.deep.equal([[{ name: "Tamsen, O.", id: "p1" }], ["p2"]]);
    });
});
