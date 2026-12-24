// Is src/prefs.html well formed? Zotero reads the page as an XML fragment, XUL its default namespace and `html:` HTML's:
// one tag too many, or a named entity other than XML's five, and the whole Settings page is refused.
// xmlFault says the first fault with its line, as an XML parser would find it; a parser is not among our packages.
// Used by check-prefs-html.mjs (prebuild) and test/unit/prefs-html.unit.ts.

const NAME = "[A-Za-z_][\\w.-]*(?::[A-Za-z_][\\w.-]*)?";
const OPEN = new RegExp(`<(${NAME})`, "y"), CLOSE = new RegExp(`</(${NAME})\\s*>`, "y");
const ATTR = new RegExp(`(\\s*)(${NAME})\\s*=\\s*("[^"]*"|'[^']*')`, "y"), END = /\s*(\/?)>/y;
const ENTITY = /&(?:(?:amp|lt|gt|quot|apos)|#(\d{1,7})|#x([\da-fA-F]{1,6}));/y;

const isChar = (c) => c === 9 || c === 10 || c === 13 || (c >= 32 && c < 0xd800) || (c >= 0xe000 && c < 0xfffe) || (c >= 0x10000 && c < 0x110000);

/** The first fault of the fragment `text`, or null. */
export function xmlFault(text) {
    const at = (re, i) => { re.lastIndex = i; return re.exec(text); };
    const fault = (i, what) => ({ line: text.slice(0, i).split("\n").length, what });
    /** The first bad "&" or character of text[from, to), or null. */
    const badText = (from, to) => {
        for (let i = from; i < to; i++) {
            const c = text.codePointAt(i);
            if (!isChar(c)) return fault(i, "a character XML does not allow (" + c + ")");
            if (c > 0xffff) i++;
            if (c !== 38) continue;
            const m = at(ENTITY, i);
            if (!m || (m[1] && !isChar(Number(m[1]))) || (m[2] && !isChar(parseInt(m[2], 16)))) return fault(i, `"${text.slice(i, i + 10).split("\n")[0]}": not one of XML's five names nor a number`);
        }
        return null;
    };
    const prefixed = (name, i) => (name.includes(":") && !/^(?:html|xml):/.test(name) ? fault(i, `the prefix of ${name} is not declared`) : null);
    const open = [];
    for (let i = 0; i < text.length;) {
        if (text[i] !== "<") {
            const next = text.indexOf("<", i), to = next < 0 ? text.length : next;
            const bad = badText(i, to), end = text.indexOf("]]>", i);
            if (bad) return bad;
            if (end >= 0 && end < to) return fault(end, '"]]>" in a text');
            i = to;
            continue;
        }
        if (text.startsWith("<!--", i)) {
            const end = text.indexOf("--", i + 4);
            if (end < 0) return fault(i, "a comment that does not end");
            if (text[end + 2] !== ">") return fault(end, '"--" inside a comment');
            i = end + 3;
            continue;
        }
        const close = at(CLOSE, i);
        if (close) {
            const last = open.pop();
            if (!last) return fault(i, `</${close[1]}> closes nothing`);
            if (last.name !== close[1]) return fault(i, `</${close[1]}> where <${last.name}> of line ${fault(last.i, "").line} is open`);
            i = CLOSE.lastIndex;
            continue;
        }
        const tag = at(OPEN, i);
        if (!tag) return fault(i, '"<" that opens no tag');
        const had = new Set();
        let pos = OPEN.lastIndex;
        for (let a; (a = at(ATTR, pos)); pos = ATTR.lastIndex) {
            const from = pos + a[0].length - a[3].length + 1, to = from + a[3].length - 2;
            if (!a[1]) return fault(pos, `no space before ${a[2]}`);
            if (had.has(a[2])) return fault(pos + a[1].length, `${a[2]} twice in <${tag[1]}>`);
            had.add(a[2]);
            if (a[3].includes("<")) return fault(from, `"<" in the value of ${a[2]}`);
            const bad = badText(from, to) || prefixed(a[2], pos + a[1].length);
            if (bad) return bad;
        }
        const end = at(END, pos);
        if (!end) return fault(pos, `<${tag[1]}> does not read`);
        const bad = prefixed(tag[1], i);
        if (bad) return bad;
        if (!end[1]) open.push({ name: tag[1], i });
        i = END.lastIndex;
    }
    const left = open.pop();
    return left ? fault(left.i, `<${left.name}> is never closed`) : null;
}
