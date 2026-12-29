// A formatted bibliography entry (citeproc-js's HTML, parsed by a DOMParser) reduced to what a
// citation style writes, before it is imported into a window's document: the elements and the
// inline styles of citeproc.js's html output (CSL.Output.Formats.html, and the layout
// Zotero.Cite.makeFormattedBibliography adds to a hanging or numbered entry). By allow-list: an
// element or an attribute added later is left out until it is named here.

/** Elements kept, each with the attributes it may carry. */
const KEEP: Record<string, string[]> = {
    div: ["class", "style"], span: ["class", "style"], a: ["href"],
    i: [], em: [], b: [], strong: [], sup: [], sub: [], u: [], br: [],
};

/** Elements left out with what they hold; any other unknown one leaves its text in place. */
const DROP = new Set(["script", "style", "template", "iframe", "frame", "object", "embed", "svg", "math", "link", "meta", "base",
    "form", "input", "button", "select", "textarea", "audio", "video", "source", "picture", "img", "noscript", "title", "head"]);

/** The declarations a style writes: names and plain values only (no url(), no function, no comment). */
const STYLE_NAMES = new Set(["font-style", "font-variant", "font-weight", "text-decoration", "vertical-align", "white-space", "display",
    "float", "clear", "text-align", "text-indent", "line-height", "width", "margin", "margin-left", "margin-right", "margin-top", "margin-bottom",
    "padding", "padding-left", "padding-right"]);

/** The part of an inline style that is kept, "" for none. */
export function wvCslStyle(style: string | null | undefined): string {
    const out: string[] = [];
    for (const d of String(style || "").split(";")) {
        const i = d.indexOf(":");
        if (i < 0) continue;
        const k = d.slice(0, i).trim().toLowerCase(), v = d.slice(i + 1).trim();
        if (STYLE_NAMES.has(k) && v.length < 60 && /^[-\w.% ]+$/.test(v)) out.push(k + ": " + v);
    }
    return out.join("; ");
}

/** The class names that are kept: the style's own, and the two marks a title may carry. */
export function wvCslClass(cls: string | null | undefined): string {
    return String(cls || "").split(/\s+/).filter((c) => /^csl-[\w-]+$/.test(c) || c === "nocase" || c === "nodecor").join(" ");
}

/** Reduce everything under `root` (in place) and `root`'s own attributes. */
export function wvCslClean(root: Element): void {
    attrs(root);
    // A list taken first: unwrapping moves nodes. Each element is met once, before what it holds.
    for (const el of Array.from(root.querySelectorAll("*"))) {
        const name = el.localName;
        if (DROP.has(name)) { el.remove(); continue; }
        if (!Object.prototype.hasOwnProperty.call(KEEP, name)) { el.replaceWith(...Array.from(el.childNodes)); continue; }
        attrs(el);
    }
}

function attrs(el: Element): void {
    const may = KEEP[el.localName] || [];
    for (const a of Array.from(el.attributes)) {
        const v = !may.includes(a.name) ? "" : a.name === "style" ? wvCslStyle(a.value) : a.name === "class" ? wvCslClass(a.value) : a.value;
        if (!v) el.removeAttribute(a.name);
        else if (v !== a.value) el.setAttribute(a.name, v);
    }
}

/** The address of a link in a citation style's output. Zotero hands citeproc a DOI already escaped, and citeproc escapes it
 *  again in the link it writes: "%2523" for "#", a page doi.org does not have (2026-12-28). One escape is taken off a
 *  doi.org address that has two; any other address is left as written. */
export function wvStyleHref(href: string): string {
    return /^https?:\/\/(?:dx\.)?doi\.org\//i.test(href) ? href.replace(/%25([0-9a-f]{2})/gi, "%$1") : href;
}
