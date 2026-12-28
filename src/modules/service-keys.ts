// The user's own service keys, kept by Zotero's key store (keystore141, MJT 2026-12-24: "as Zotero does for its own sync
// key"). The rules: lib/key-vault.ts; the services: lib/key-services.ts. THE door: nothing else reads or writes the two
// prefs of a key.
//
// Zotero.OSKeyStore (xpcom/osKeyStore.js) is in every Zotero Weavero runs on (10.0.10 and later). What it does when it
// fails, read there: `encrypt` and `decrypt` throw a Zotero.Error whose message is one of Zotero's own strings, and only
// "os-keystore-read-unrecoverable" means that the store works and the text is not one of its. Asking the store again to
// find out would make a locked keyring ask for its password again.
//
// When it is opened: at the start on Windows and macOS. On Linux at the first need (a request to that service, or its
// field in Settings shown): a locked keyring makes the desktop ask for its password, never at a start the user did not
// ask anything of.
import { WV_KEY_SERVICES, WV_KEY_SERVICE_IDS, WvKeyService } from "../lib/key-services";
import { WvKeyVault, WvKvState } from "../lib/key-vault";
import { WV_CR_MAIL_PREF } from "../lib/crossref-mail";
import { wvStr } from "../lib/l10n";
import { wvOaKeyClean } from "../lib/openalex";
import { wvSleep } from "../lib/timers";

interface ZoteroKeyStore { encrypt(text: string): Promise<string>; decrypt(value: string): Promise<string>; confirmUnencryptedFallback(): boolean }
const store = (): ZoteroKeyStore => (Zotero as unknown as { OSKeyStore: ZoteroKeyStore }).OSKeyStore;
const zoteroSays = (id: string): string => { try { return String((Zotero as unknown as { getString(id: string): string }).getString(id) || ""); } catch (e) { return ""; } };

/** What Settings redraws when a key is opened, stored or refused. */
const watchers = new Set<(s: string) => void>();

const vault = new WvKeyVault<WvKeyService>({
    get: (name) => Services.prefs.getStringPref("extensions.zotero." + name, ""),
    set: (name, value) => { Services.prefs.setStringPref("extensions.zotero." + name, value); },
    encrypt: (text) => store().encrypt(text),
    decrypt: async (value) => {
        try { return await store().decrypt(value); }
        catch (e) {
            const lost = zoteroSays("os-keystore-read-unrecoverable");
            // A state, never the store's own words.
            throw Object.assign(new Error("key store"), { lost: !!lost && (e as { message?: unknown } | null)?.message === lost });
        }
    },
    askClear: () => store().confirmUnencryptedFallback(),
    changed: (s) => {
        const st = vault.state(s as WvKeyService);
        if (st === "lost" || st === "shut" || st === "clear" || st === "session") Zotero.debug("[Weavero] " + WV_KEY_SERVICES[s as WvKeyService].name + " key: " + st);
        for (const fn of watchers) { try { fn(s); } catch (e) { Zotero.debug("[Weavero] a key's line in Settings not redrawn"); } }
    },
    sleep: wvSleep,
}, WV_KEY_SERVICES);

/** `service`'s key to send, "" for none, for one that cannot be a key, or for one not opened (yet). */
export function wvServiceKey(service: WvKeyService): string { return wvOaKeyClean(vault.text(service)); }
/** Has the user a key for `service`? One not opened yet counts. */
export function wvServiceKeyed(service: WvKeyService): boolean {
    const st = vault.state(service);
    return st === "closed" || (vault.has(service) && !!wvServiceKey(service));
}
/** Before a request that takes the key (lib/key-vault.ts `ready`). */
export function wvServiceKeyReady(service: WvKeyService): Promise<void> { return vault.ready(service); }

class _ServiceKeysMixin {
    /** At each start, with the other defaults (index.ts _wvRegisterDefaultPrefs): the keys' prefs, "" by default, and a key
     *  typed in a test build of 1.4.0 moved from Weavero's branch to its place beside it (lib/openalex.ts WV_OA_KEY_PREF).
     *  The old name is cleared only when the new one holds a key. */
    _wvKeyPlaces(): void {
        const ZP = "extensions.zotero.", all = Services.prefs;
        // The address for Crossref has its place there too, as text: it is no secret, but in no backup or export.
        try { all.getDefaultBranch(ZP).setStringPref(WV_CR_MAIL_PREF, ""); }
        catch (e) { Zotero.debug("[Weavero] the address for Crossref: its setting not prepared"); }
        for (const s of WV_KEY_SERVICE_IDS) {
            const row = WV_KEY_SERVICES[s];
            try {
                for (const name of [row.clear, row.sealed]) all.getDefaultBranch(ZP).setStringPref(name, "");
                if (!all.prefHasUserValue(ZP + row.first)) continue;
                const now = () => all.getStringPref(ZP + row.clear, "") || all.getStringPref(ZP + row.sealed, "");
                const old = all.getStringPref(ZP + row.first, "");
                if (!now() && old) all.setStringPref(ZP + row.clear, old);
                if (now() || !old) all.clearUserPref(ZP + row.first);
            }
            catch (e) { Zotero.debug("[Weavero] " + row.name + " key: its setting not prepared"); }
        }
    }

    /** At each start, after `_wvKeyPlaces`: open the keys (the head of this file says when). Zotero closing waits, 3 s at
     *  most, for a key being stored: one listener for the session, Zotero has no way to take it off. */
    _wvKeysStart(linux = !!Zotero.isLinux): void {
        try {
            const z = Zotero as unknown as { _wvKeysSettled?: () => Promise<void>; addShutdownListener?(fn: () => Promise<unknown> | undefined): void };
            const first = !z._wvKeysSettled;
            z._wvKeysSettled = () => vault.settled();
            if (first && z.addShutdownListener) z.addShutdownListener(() => (z._wvKeysSettled ? Promise.race([z._wvKeysSettled(), wvSleep(3000)]) : undefined));
        }
        catch (e) { Zotero.debug("[Weavero] keys: closing will not wait for them"); }
        if (!linux) for (const s of WV_KEY_SERVICE_IDS) void vault.open(s);   // ignored: it never rejects, `state` tells
    }

    /** What the field in Settings shows: the key as typed, "" for none known. */
    _wvKeyText(service: WvKeyService): string { return vault.text(service); }
    _wvKeyState(service: WvKeyService): WvKvState { return vault.state(service); }
    _wvKeyHas(service: WvKeyService): boolean { return wvServiceKeyed(service); }
    /** The field is shown, or the user asks again (`again`): the store is asked. */
    _wvKeyUnlock(service: WvKeyService, again = false): Promise<void> { return vault.open(service, again); }
    /** A key typed in Settings; "" removes it. */
    _wvKeyPut(service: WvKeyService, text: string): Promise<void> { return vault.put(service, text); }
    /** `fn(service)` at each change; returns the way to end it. */
    _wvKeyWatch(fn: (s: string) => void): () => void { watchers.add(fn); return () => { watchers.delete(fn); }; }

    /** The line under a key that is not kept as it should be, "" otherwise: Zotero's own words where it has them. */
    _wvKeyKeptText(service: WvKeyService): string {
        const st = vault.state(service);
        if (st === "shut") return zoteroSays("os-keystore-read-failed");
        if (st === "clear") return zoteroSays("os-keystore-migrate-failed");
        return st === "lost" || st === "session" ? wvStr("weavero-key-kept", { state: st }, null) : "";
    }
}

export const serviceKeyMethods = Object.getOwnPropertyDescriptors(_ServiceKeysMixin.prototype);
delete (serviceKeyMethods as { constructor?: unknown }).constructor;
