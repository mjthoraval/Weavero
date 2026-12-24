// The user's own keys (OpenAlex, Semantic Scholar): asking the service whether a key is right, and the way back to its
// field (keycheck140; MJT 2026-12-22 16:46: "There should be some kind of information telling me that the key I have put
// was correct or not"). What an answer means: lib/key-check.ts. Settings' lines: prefs/index.ts bindServiceKey.
//
// One request, only to the key's own service, when the key was pasted or changed, or on Check: never when Settings
// opens. The key goes in a header (lib/openalex.ts, lib/s2-key.ts), never in the URL, a log line, an error or a tooltip;
// the answer's words are not shown nor logged.
import { WV_KEY_CHECKS_PREF, WV_KEY_NAMES, WV_KEY_URLS, WvKeyAnswer, WvKeyService, WvKeyState, WvKeyVerdict, wvKeyAnswer, wvKeyKeep, wvKeyKept } from "../lib/key-check";
import { wvHtmlEl } from "../lib/dom";
import { wvAccelAny } from "../lib/keys";
import { wvStr } from "../lib/l10n";
import { wvLivePlugin } from "../lib/live";
import { WV_OA_KEY_PREF, WV_OA_KEY_PREF_FIRST, wvOaHeaders, wvOaKeyClean } from "../lib/openalex";
import { WV_PP_RETRY_KEY, wvPpRetryWait } from "../lib/people-sources";
import { WV_S2_KEY_PREF, WV_S2_KEY_PREF_FIRST, wvS2Headers } from "../lib/s2-key";
import { wvNetOn, wvNetRequest } from "../lib/net-gate";
import { wvTimeout } from "../lib/timers";

const PREFS: Record<WvKeyService, string> = { openalex: WV_OA_KEY_PREF, s2: WV_S2_KEY_PREF };
const FIRST: Record<WvKeyService, string> = { openalex: WV_OA_KEY_PREF_FIRST, s2: WV_S2_KEY_PREF_FIRST };
const FIELDS: Record<WvKeyService, string> = { openalex: "#wv-oa-key", s2: "#wv-s2-key" };

/** What this file calls on the plugin. */
interface KcHost {
    _wvS2Wait(url: string): Promise<string>;
    _wvS2PauseFor(ms: number): void;
    _wvPeopleRenderAll(): void;
    _wvOaHold?: { kind: string } | null;
}
type KcLive = KcHost & _KeyCheckMixin;
const live = (): KcLive | null => wvLivePlugin() as KcLive | null;
const keyOf = (s: WvKeyService): string => { try { return wvOaKeyClean(Zotero.Prefs.get(PREFS[s])); } catch (e) { return ""; } };
const checks = (): unknown => { try { return Zotero.Prefs.get(WV_KEY_CHECKS_PREF); } catch (e) { return ""; } };

class _KeyCheckMixin {
    /** At each start, with the other defaults (index.ts _wvRegisterDefaultPrefs): the keys' prefs, "" by default, and a key
     *  typed in a test build of 1.4.0 moved from Weavero's branch to its place beside it (lib/openalex.ts WV_OA_KEY_PREF).
     *  The old name is cleared only when the new one holds a key. */
    _wvKeyPlaces(): void {
        const ZP = "extensions.zotero.", all = Services.prefs;
        for (const s of ["openalex", "s2"] as const) {
            try {
                all.getDefaultBranch(ZP).setStringPref(PREFS[s], "");
                if (!all.prefHasUserValue(ZP + FIRST[s])) continue;
                const now = () => all.getStringPref(ZP + PREFS[s], "");
                const old = all.getStringPref(ZP + FIRST[s], "");
                if (!now() && old) all.setStringPref(ZP + PREFS[s], old);
                if (now() || !old) all.clearUserPref(ZP + FIRST[s]);
            }
            catch (e) { Zotero.debug("[Weavero] " + WV_KEY_NAMES[s] + " key: its setting not prepared"); }
        }
    }

    /** Ask `service` whether the key in Settings is right: one request, asked again while the service is busy (the waits of
     *  WV_PP_RETRY_KEY; `onWait` is told each, in ms), until `stopped`. The service's word is kept with its time; a key
     *  changed meanwhile: "stopped". */
    async _wvKeyCheck(service: WvKeyService, onWait?: (ms: number) => void, stopped?: () => boolean): Promise<WvKeyAnswer> {
        const P = this as unknown as KcLive;
        const key = keyOf(service), url = WV_KEY_URLS[service];
        const other = () => !live() || keyOf(service) !== key;
        const over = () => other() || !!(stopped && stopped());
        const none: WvKeyAnswer = { state: "stopped", left: null };
        // Not of a service turned off in Settings (netset141).
        if (!key || !wvNetOn(service)) return none;
        for (let i = 0, waited = 0; ; i++) {
            if (service === "s2") await P._wvS2Wait(url);
            if (over()) return none;
            let a: WvKeyAnswer = { state: "unreachable", left: null }, status = 0, after: number | null = null;
            try {
                const base = { Accept: "application/json" };
                const opts = {
                    headers: service === "s2" ? wvS2Headers(url, key, base) : wvOaHeaders(url, key, base),
                    followRedirects: false, responseType: "json" as const, anon: true, timeout: 20000, errorDelayMax: 0,
                    // Any status is an answer: nothing is thrown, so no failure's words either.
                    successCodes: false as const,
                };
                const xhr = await wvNetRequest("GET", url, opts) as { status?: number; response?: unknown; getResponseHeader?(n: string): string | null } | null;
                const head = (n: string) => (xhr && xhr.getResponseHeader ? xhr.getResponseHeader(n) : null);
                status = Number(xhr && xhr.status) || 0;
                const ra = head("Retry-After");
                after = ra !== null && /^\d+$/.test(ra.trim()) ? Number(ra) : null;
                a = wvKeyAnswer(service, status, xhr && xhr.response, head("X-RateLimit-Remaining"), after);
            }
            catch (e) { Zotero.debug("[Weavero] key check: " + WV_KEY_NAMES[service] + " not reached"); }
            // An answer that came is kept, also after a Stop.
            if (other()) return none;
            const ms = a.state === "busy" ? wvPpRetryWait(status, after, i, waited, WV_PP_RETRY_KEY) : null;
            if (ms === null) { P._wvKeyNote(service, key, a.state); return a; }
            waited += ms;
            if (service === "s2") P._wvS2PauseFor(ms);
            if (onWait) onWait(ms);
            const end = Date.now() + ms;
            for (let left = ms; left > 0; left = end - Date.now()) {
                await new Promise<void>((r) => { wvTimeout(r, Math.min(left, 200)); });
                if (over()) return none;
            }
        }
    }

    /** `service`'s word on `key`, kept for Settings: from a check, or from a lookup it refused. A key it takes ends the
     *  stop its refusal had put on OpenAlex's requests (people.ts _wvOaHold). */
    _wvKeyNote(service: WvKeyService, key: string, state: WvKeyState) {
        const was = checks(), now = wvKeyKeep(was, service, key, state, Date.now());
        if (now !== was) { try { Zotero.Prefs.set(WV_KEY_CHECKS_PREF, now); } catch (e) { Zotero.debug("[Weavero] key check: not kept"); } }
        const P = live();
        if (P && service === "openalex" && state === "ok" && P._wvOaHold && P._wvOaHold.kind === "key") { P._wvOaHold = null; P._wvPeopleRenderAll(); }
    }

    /** The last word on the key in Settings now, and when. */
    _wvKeyLast(service: WvKeyService): { at: number; state: WvKeyVerdict } | null { return wvKeyKept(checks(), service, keyOf(service)); }

    /** "Key refused by OpenAlex: check that you copied it whole.": the same words in Settings and where a lookup failed. */
    _wvKeyRefusedText(service: WvKeyService): string { return wvStr("weavero-key-refused", { service: WV_KEY_NAMES[service] }, null); }

    /** A link to `service`'s field in Settings, as the last words of `parent`: check the key there, or add one when there
     *  is none. `focus`: its data-wv-pp-focus, where a researcher's page keeps the keyboard's place. */
    _wvKeyLink(parent: Element, service: WvKeyService, focus?: string): HTMLElement {
        parent.append(" ");
        const a = wvHtmlEl(parent.ownerDocument, "span", "wv-pp-ds-link wv-key-link", wvStr(keyOf(service) ? "weavero-key-open" : "weavero-people-s2-addkey", null, null), parent) as HTMLElement;
        a.setAttribute("role", "link");
        a.setAttribute("tabindex", "0");
        a.setAttribute("data-wv-key-link", service);
        if (focus) a.setAttribute("data-wv-pp-focus", focus);
        // Drawn on several surfaces, each with its own sheet (a researcher's page, the item pane): its look goes with it.
        a.style.color = "var(--wv-link-http, LinkText)";
        a.style.cursor = "pointer";
        const go = (e: Event) => { e.preventDefault(); e.stopPropagation(); const lp = live(); if (lp) lp._wvKeyOpen(service); };
        a.addEventListener("click", go);
        a.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter" && !wvAccelAny(e)) go(e); });
        return a;
    }

    /** Settings > Weavero > Researchers, at `service`'s key (its folds opened: index.ts wvDeepReveal). */
    _wvKeyOpen(service: WvKeyService) {
        try {
            const pane = ((Zotero.PreferencePanes as unknown as { pluginPanes?: Array<{ id: string; pluginID: string }> }).pluginPanes || []).find((p) => p && p.pluginID === "weavero@mjthoraval");
            if (pane) (Zotero.Utilities.Internal as unknown as { openPreferences(id: string, o: { scrollTo: string }): unknown }).openPreferences(pane.id, { scrollTo: FIELDS[service] });
        }
        catch (e) { Zotero.debug("[Weavero] key settings err: " + (e instanceof Error ? e.message : "?")); }
    }
}

export const keyCheckMethods = Object.getOwnPropertyDescriptors(_KeyCheckMixin.prototype);
delete (keyCheckMethods as { constructor?: unknown }).constructor;
