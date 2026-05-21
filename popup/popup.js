async function getActiveTab() {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  return tabs[0];
}

function renderThirdParty(list, container) {
  container.innerHTML = "";
  if (!list.length) {
    container.innerHTML = "<li>Nenhuma conexao de terceira parte detectada.</li>";
    return;
  }
  list.forEach((entry) => {
    const item = document.createElement("li");
    item.textContent = `${entry.domain} (${entry.types.join(", ")})`;
    container.appendChild(item);
  });
}

function renderCookies(cookies, supercookies, container, superContainer) {
  container.innerHTML = "";
  const rows = [
    { label: "Primeira parte", value: cookies.firstParty },
    { label: "Terceira parte", value: cookies.thirdParty },
    { label: "Sessao", value: cookies.session },
    { label: "Persistentes", value: cookies.persistent }
  ];
  rows.forEach((row) => {
    const div = document.createElement("div");
    div.className = "data-row";
    div.innerHTML = `<span>${row.label}</span><strong>${row.value}</strong>`;
    container.appendChild(div);
  });

  const superFlags = [];
  if (supercookies.hsts) superFlags.push("HSTS");
  if (supercookies.etag) superFlags.push("ETag");
  superContainer.textContent = superFlags.length
    ? `Supercookies detectadas: ${superFlags.join(", ")}`
    : "Sem supercookies detectadas.";
  superContainer.className = "note";
}

function renderStorage(storage, container) {
  const lines = [];
  lines.push(`localStorage: ${storage.localStorage.length} chave(s)`);
  lines.push(`sessionStorage: ${storage.sessionStorage.length} chave(s)`);
  lines.push(`IndexedDB: ${storage.indexedDB.length} banco(s)`);
  container.innerHTML = lines.map((line) => `<div class="data-row"><span>${line}</span></div>`).join("");
}

function renderFingerprinting(fp, container) {
  container.innerHTML = `
    <div class="data-row"><span>Canvas</span><strong>${fp.canvas}</strong></div>
    <div class="data-row"><span>WebGL</span><strong>${fp.webgl}</strong></div>
    <div class="data-row"><span>AudioContext</span><strong>${fp.audio}</strong></div>
  `;
}

function renderHijacking(hijacking, container) {
  container.innerHTML = "";
  if (hijacking.redirects.length === 0 && hijacking.suspiciousScripts.length === 0) {
    container.textContent = "Nenhuma atividade suspeita observada.";
    container.className = "note";
    return;
  }
  if (hijacking.redirects.length > 0) {
    const redirect = document.createElement("div");
    redirect.className = "note";
    redirect.textContent = `Redirecionamentos suspeitos: ${hijacking.redirects.length}`;
    container.appendChild(redirect);
  }
  if (hijacking.suspiciousScripts.length > 0) {
    const script = document.createElement("div");
    script.className = "note";
    script.textContent = `Scripts suspeitos: ${hijacking.suspiciousScripts.length}`;
    container.appendChild(script);
  }
}

function updateScore(score, element) {
  element.textContent = `Score: ${score}`;
  element.className = "badge";
}

async function init() {
  const tab = await getActiveTab();
  if (!tab) return;
  const report = await browser.runtime.sendMessage({
    type: "get_report",
    tabId: tab.id
  });
  if (!report) return;

  updateScore(report.privacyScore, document.getElementById("score"));
  renderThirdParty(report.thirdPartyRequests, document.getElementById("third-party"));
  renderCookies(report.cookies, report.supercookies, document.getElementById("cookies"), document.getElementById("supercookies"));
  renderStorage(report.storage, document.getElementById("storage"));
  renderFingerprinting(report.fingerprinting, document.getElementById("fingerprinting"));
  renderHijacking(report.hijacking, document.getElementById("hijacking"));
}

init();
