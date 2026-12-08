// @ts-nocheck -- the add-on lifecycle shim: Zotero calls these four functions by
// name, and src/bootstrap.js declares the same global names (the typecheck
// sees both files as one global scope). The driver's logic is in driver.js,
// which is typechecked.
//
// The driver of the update-path test (test/upgrade/run.mjs): a second add-on
// installed beside Weavero in a THROWAWAY profile. At each Zotero start it
// reads the plan the launcher wrote (pref extensions.wvupgrade.plan), runs that
// session's phases and quits Zotero. Without the pref it does nothing.
// driver.js, loaded into this scope, defines the global wvUpgradeDriver.

function install() {}

function startup({ rootURI }) {
    let planPath = "";
    try { planPath = Services.prefs.getStringPref("extensions.wvupgrade.plan", ""); } catch (e) {}
    if (!planPath) return;
    Services.scriptloader.loadSubScript(rootURI + "driver.js");
    wvUpgradeDriver.start(rootURI, planPath);
}

function shutdown() {
    try { if (wvUpgradeDriver) wvUpgradeDriver.stop(); } catch (e) {}
}

function uninstall() {}
