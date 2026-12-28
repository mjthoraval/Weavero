/// <reference types="zotero-types" />
// (Before these: a later declaration is tried first.)
//
// Where zotero-types, generated from Firefox's interface files, says "may be null" or "may not be null" and Firefox's
// own code says otherwise. Types only, for the checks: nothing here is in the built add-on.
// Each was read in mozilla-firefox/firefox on 2026-12-26.

interface Window {
    /**
     * Never null: for a window that is gone it throws (dom/base/nsGlobalWindowInner.cpp, FORWARD_TO_OUTER_OR_THROW).
     * The second parameter is not `string | null` as in the generated types: an identical declaration is dropped, with
     * its place in the order, on `document.defaultView` (`Window & typeof globalThis`).
     */
    getComputedStyle(elt: Element, pseudoElt?: string): CSSStyleDeclaration;
    /** Never null: the same (ENSURE_ACTIVE_DOCUMENT). Generic for the same reason. */
    matchMedia<Q extends string>(query: Q): MediaQueryList;
}

declare namespace IOUtils {
    /** A stat fills every one of them but the creation time (xpcom/ioutils/IOUtils.cpp, ToJSValue of InternalFileInfo). */
    function stat(path: string): Promise<FileInfo & { size: number; lastModified: number }>;
}

interface nsIWindowMediator {
    /** null: the windows of every type (xpfe/appshell/nsIWindowMediator.idl). */
    getEnumerator(aWindowType: string | null): nsISimpleEnumerator;
    /** null: the topmost window of any type (the same file); none is open: null. */
    getMostRecentWindow(aWindowType: string | null): mozIDOMWindowProxy;
}

interface nsIIOService {
    /** null: no charset, no base address (netwerk/base/nsIIOService.idl: both are optional). */
    newURI(aSpec: string, aOriginCharset?: string | null, aBaseURI?: nsIURI | null): nsIURI;
}

interface nsIWindowWatcher {
    /** null: no parent, no arguments (toolkit/components/windowwatcher/nsIWindowWatcher.idl). */
    openWindow(aParent: mozIDOMWindowProxy | null, aUrl: string, aName: string, aFeatures: string, aArguments: nsISupports | null): mozIDOMWindowProxy;
}

interface nsIPromptService {
    /** null: no parent window, no third button, no checkbox (toolkit/components/windowwatcher/nsIPromptService.idl). */
    confirmEx(aParent: mozIDOMWindowProxy | null, aDialogTitle: string, aText: string, aButtonFlags: number, aButton0Title: string | null,
        aButton1Title: string | null, aButton2Title: string | null, aCheckMsg: string | null, aCheckState: InOutParam<boolean>): number;
}
/** Services.prompt with its constants: the generated type makes each BUTTON_... optional, the interface always has them. */
type WvPromptService = Required<nsIPromptService>;

interface nsIPropertyBag {
    /** As nsIURI's below. */
    QueryInterface<T extends nsIID>(aIID: T): nsQIResult<T>;
}
interface nsIURI {
    /** Every XPCOM object has it (xpcom/base/nsISupports.idl): the generated type says it may be missing. */
    QueryInterface<T extends nsIID>(aIID: T): nsQIResult<T>;
}
