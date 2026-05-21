function safeSize(value) {
  if (value === null || value === undefined) return 0;
  return String(value).length;
}

function collectStorage() {
  const localData = [];
  const sessionData = [];

  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    localData.push({
      key,
      size: safeSize(localStorage.getItem(key)),
      domain: location.hostname
    });
  }

  for (let i = 0; i < sessionStorage.length; i += 1) {
    const key = sessionStorage.key(i);
    sessionData.push({
      key,
      size: safeSize(sessionStorage.getItem(key)),
      domain: location.hostname
    });
  }

  return { localStorage: localData, sessionStorage: sessionData };
}

async function collectIndexedDB() {
  if (!indexedDB.databases) return [];
  try {
    const dbs = await indexedDB.databases();
    return dbs.map((db) => ({
      name: db.name || "(sem nome)",
      version: db.version || 0,
      domain: location.hostname
    }));
  } catch (err) {
    return [];
  }
}

async function reportStorage() {
  const storage = collectStorage();
  const indexedDBEntries = await collectIndexedDB();
  const payload = {
    localStorage: storage.localStorage,
    sessionStorage: storage.sessionStorage,
    indexedDB: indexedDBEntries
  };
  browser.runtime.sendMessage({ type: "storage_report", payload });
}

function injectScript() {
  const script = document.createElement("script");
  script.src = browser.runtime.getURL("injected.js");
  script.async = false;
  (document.head || document.documentElement).appendChild(script);
  script.remove();
}

window.addEventListener("message", (event) => {
  if (event.source !== window) return;
  const data = event.data;
  if (!data || !data.type) return;

  if (data.type === "pm_fingerprint") {
    browser.runtime.sendMessage({
      type: "fingerprint_event",
      payload: { kind: data.kind }
    });
  }

  if (data.type === "pm_suspicious_script") {
    browser.runtime.sendMessage({
      type: "suspicious_script",
      payload: data.payload
    });
  }
});

function scanScripts() {
  const scripts = Array.from(document.scripts || []);
  scripts.forEach((script) => {
    const src = script.src || "";
    if (!src) return;
    try {
      const scriptHost = new URL(src).hostname;
      const pageHost = location.hostname;
      if (scriptHost && scriptHost !== pageHost) {
        const lowerSrc = src.toLowerCase();
        if (lowerSrc.includes("beef") || lowerSrc.includes("hook") || lowerSrc.includes("xss")) {
          browser.runtime.sendMessage({
            type: "suspicious_script",
            payload: {
              src,
              reason: "script externo com padrao suspeito"
            }
          });
        }
      }
    } catch (err) {
      // Ignore invalid URLs.
    }
  });
}

injectScript();
reportStorage();
scanScripts();
