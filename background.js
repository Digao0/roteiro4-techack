const tabState = new Map();

function getRegistrableDomain(hostname) {
  if (!hostname) return "";
  const parts = hostname.split(".").filter(Boolean);
  if (parts.length <= 2) return hostname;
  return parts.slice(-2).join(".");
}

function ensureTabState(tabId, url) {
  if (!tabState.has(tabId)) {
    tabState.set(tabId, {
      topLevelUrl: url || "",
      topLevelHost: url ? new URL(url).hostname : "",
      thirdPartyRequests: {},
      cookies: {
        firstParty: 0,
        thirdParty: 0,
        session: 0,
        persistent: 0
      },
      supercookies: {
        hsts: false,
        etag: false
      },
      storage: {
        localStorage: [],
        sessionStorage: [],
        indexedDB: []
      },
      fingerprinting: {
        canvas: 0,
        webgl: 0,
        audio: 0
      },
      hijacking: {
        suspiciousScripts: [],
        redirects: []
      }
    });
  }
  return tabState.get(tabId);
}

function resetTabState(tabId, url) {
  tabState.set(tabId, {
    topLevelUrl: url || "",
    topLevelHost: url ? new URL(url).hostname : "",
    thirdPartyRequests: {},
    cookies: {
      firstParty: 0,
      thirdParty: 0,
      session: 0,
      persistent: 0
    },
    supercookies: {
      hsts: false,
      etag: false
    },
    storage: {
      localStorage: [],
      sessionStorage: [],
      indexedDB: []
    },
    fingerprinting: {
      canvas: 0,
      webgl: 0,
      audio: 0
    },
    hijacking: {
      suspiciousScripts: [],
      redirects: []
    }
  });
}

function isThirdParty(requestHost, topLevelHost) {
  if (!requestHost || !topLevelHost) return false;
  return getRegistrableDomain(requestHost) !== getRegistrableDomain(topLevelHost);
}

function addThirdPartyRequest(state, url, type) {
  try {
    const requestHost = new URL(url).hostname;
    if (!isThirdParty(requestHost, state.topLevelHost)) return;
    if (!state.thirdPartyRequests[requestHost]) {
      state.thirdPartyRequests[requestHost] = new Set();
    }
    state.thirdPartyRequests[requestHost].add(type || "other");
  } catch (err) {
    // Ignore invalid URLs.
  }
}

browser.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === "loading") {
    resetTabState(tabId, tab.url || "");
  }
  if (changeInfo.status === "complete" && tab.url) {
    ensureTabState(tabId, tab.url);
  }
});

browser.tabs.onRemoved.addListener((tabId) => {
  tabState.delete(tabId);
});

browser.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (details.tabId < 0) return;
    const state = ensureTabState(details.tabId, details.originUrl || details.documentUrl || "");
    if (details.type === "main_frame") return;
    addThirdPartyRequest(state, details.url, details.type);
  },
  { urls: ["<all_urls>"] }
);

browser.webRequest.onBeforeRedirect.addListener(
  (details) => {
    if (details.tabId < 0) return;
    const state = ensureTabState(details.tabId, details.documentUrl || details.initiator || "");
    if (details.type !== "main_frame") return;
    const fromUrl = details.url;
    const toUrl = details.redirectUrl;
    if (!fromUrl || !toUrl) return;
    const fromHost = new URL(fromUrl).hostname;
    const toHost = new URL(toUrl).hostname;
    if (getRegistrableDomain(fromHost) !== getRegistrableDomain(toHost)) {
      state.hijacking.redirects.push({
        from: fromUrl,
        to: toUrl
      });
    }
  },
  { urls: ["<all_urls>"] }
);

browser.webRequest.onHeadersReceived.addListener(
  (details) => {
    if (details.tabId < 0) return;
    const state = ensureTabState(details.tabId, details.documentUrl || details.initiator || "");
    for (const header of details.responseHeaders || []) {
      const name = header.name.toLowerCase();
      if (name === "strict-transport-security") {
        state.supercookies.hsts = true;
      }
      if (name === "etag") {
        state.supercookies.etag = true;
      }
    }
  },
  { urls: ["<all_urls>"] },
  ["responseHeaders"]
);

browser.webNavigation.onCompleted.addListener(async (details) => {
  if (details.tabId < 0 || details.frameId !== 0) return;
  const tabId = details.tabId;
  const state = ensureTabState(tabId, details.url || "");
  state.topLevelUrl = details.url;
  state.topLevelHost = details.url ? new URL(details.url).hostname : "";
  try {
    const cookies = await browser.cookies.getAll({ url: details.url });
    const topHost = state.topLevelHost;
    let firstParty = 0;
    let thirdParty = 0;
    let session = 0;
    let persistent = 0;
    cookies.forEach((cookie) => {
      const cookieHost = (cookie.domain || "").replace(/^\./, "");
      const isThird = isThirdParty(cookieHost, topHost);
      if (isThird) {
        thirdParty += 1;
      } else {
        firstParty += 1;
      }
      if (cookie.session) {
        session += 1;
      } else {
        persistent += 1;
      }
    });
    state.cookies = { firstParty, thirdParty, session, persistent };
  } catch (err) {
    // Ignore cookie read errors.
  }
});

browser.runtime.onMessage.addListener((message, sender) => {
  const tabId = sender.tab ? sender.tab.id : null;
  if (!tabId) return;
  const state = ensureTabState(tabId, sender.tab.url || "");

  if (message.type === "storage_report") {
    state.storage = message.payload;
  }

  if (message.type === "fingerprint_event") {
    const kind = message.payload.kind;
    if (state.fingerprinting[kind] !== undefined) {
      state.fingerprinting[kind] += 1;
    }
  }

  if (message.type === "suspicious_script") {
    state.hijacking.suspiciousScripts.push(message.payload);
  }
});

function calculatePrivacyScore(state) {
  let score = 100;
  const thirdPartyCount = Object.keys(state.thirdPartyRequests).length;
  score -= Math.min(thirdPartyCount * 4, 40);
  score -= Math.min(state.cookies.thirdParty * 2, 20);
  score -= Math.min(state.cookies.persistent, 10);
  score -= Math.min(state.fingerprinting.canvas * 2 + state.fingerprinting.webgl * 2 + state.fingerprinting.audio * 2, 20);
  if (state.supercookies.hsts || state.supercookies.etag) {
    score -= 10;
  }
  if (state.hijacking.redirects.length > 0 || state.hijacking.suspiciousScripts.length > 0) {
    score -= 10;
  }
  return Math.max(score, 0);
}

browser.runtime.onMessage.addListener((message) => {
  if (message.type === "get_report") {
    const tabId = message.tabId;
    const state = tabState.get(tabId);
    if (!state) return Promise.resolve(null);
    const report = {
      topLevelUrl: state.topLevelUrl,
      thirdPartyRequests: Object.entries(state.thirdPartyRequests).map(([domain, types]) => ({
        domain,
        types: Array.from(types)
      })),
      cookies: state.cookies,
      supercookies: state.supercookies,
      storage: state.storage,
      fingerprinting: state.fingerprinting,
      hijacking: state.hijacking,
      privacyScore: calculatePrivacyScore(state)
    };
    return Promise.resolve(report);
  }
});
