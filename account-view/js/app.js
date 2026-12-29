// ============================================================
// APP – Render-Pipeline: Overview, Events, Dedup (NIP-01)
// ============================================================

import { getKindName, getKindIcon } from "./kinds.js";
import { dedupeEvents, needsDedup } from "./helpers.js";
import { renderEventByKind } from "./renderers.js";
import { collectMentionedPublicKeys, fetchProfiles, getProfileCount } from "./profiles.js";

let jsonData = null;

// ============================================================
// JSON LOADING
// ============================================================

export async function loadJsonData(file) {
  const text = await file.text();
  jsonData = JSON.parse(text);

  // Account-ID anzeigen
  updateAccountIdDisplay(jsonData.accountId);

  // Pubkeys sammeln & Profile laden
  const pks = collectMentionedPublicKeys(jsonData);
  document.getElementById("collectedKeysCount").textContent = pks.length;
  const count = await fetchProfiles(pks);
  document.getElementById("fetchedProfilesCount").textContent = count ?? getProfileCount();

  // Render
  renderKindOverview();
  renderEvents();
}

function updateAccountIdDisplay(accountId) {
  const el = document.getElementById("accountIdDisplay");
  if (accountId && accountId !== "null") {
    el.hidden = false;
    document.getElementById("accountPublicKey").textContent = accountId;
  } else {
    el.hidden = true;
  }
}

// ============================================================
// KIND OVERVIEW
// ============================================================

export function renderKindOverview() {
  const container = document.getElementById("kindCountContainer");
  container.innerHTML = "";
  const source = getEventsForDisplay();

  const stats = {};
  for (const [kind, events] of Object.entries(source)) {
    if (!Array.isArray(events)) continue;
    const filtered = needsDedup(Number(kind)) ? dedupeEvents(events) : events;
    stats[kind] = filtered.length;
  }

  const sorted = Object.keys(stats).sort((a, b) => Number(a) - Number(b));
  for (const kind of sorted) {
    const div = document.createElement("a");
    div.href = `#kind-section-${kind}`;
    div.className = "kind-stat-card";
    div.innerHTML = `
      <span class="kind-icon">${getKindIcon(kind)}</span>
      <span class="kind-count">${stats[kind]}</span>
      <span class="kind-label">kind ${kind}</span>
      <span class="kind-name">${getKindName(kind)}</span>
    `;
    container.appendChild(div);
  }
}

// ============================================================
// EVENT RENDERING
// ============================================================

function getEventsForDisplay() {
  const isUserData = document.getElementById("dataSwitch").checked;
  if (!jsonData) return {};
  return isUserData ? (jsonData.userDataByKind || {}) : (jsonData.notUserDataByKind || {});
}

export function renderEvents() {
  const container = document.getElementById("events-container");
  container.innerHTML = "";
  const dataByKind = getEventsForDisplay();
  const sortedKinds = Object.keys(dataByKind).sort((a, b) => Number(a) - Number(b));

  if (sortedKinds.length === 0) {
    container.innerHTML = '<div class="placeholder">Keine Events im gewählten Abschnitt.</div>';
    return;
  }

  for (const kind of sortedKinds) {
    const kindNum = Number(kind);
    const raw = dataByKind[kind];
    if (!Array.isArray(raw)) continue;

    const deduped = needsDedup(kindNum) ? dedupeEvents(raw) : raw;
    const removed = raw.length - deduped.length;
    const sorted = deduped.sort((a, b) => b.created_at - a.created_at);

    const header = document.createElement("div");
    header.className = "kind-section-header";
    header.id = `kind-section-${kind}`;
    header.innerHTML = `
      <span class="kind-icon">${getKindIcon(kind)}</span>
      <h3>Kind ${kind} – ${getKindName(kind)} <span class="event-count">(${sorted.length})</span></h3>
      ${removed > 0 ? `<small class="muted">${removed} ältere Version(en) ausgeblendet</small>` : ""}
    `;
    container.appendChild(header);

    const grid = document.createElement("div");
    grid.className = "event-grid";
    for (const event of sorted) {
      const wrapper = document.createElement("div");
      wrapper.innerHTML = renderEventByKind(event);
      grid.appendChild(wrapper.firstElementChild);
    }
    container.appendChild(grid);
  }
}

export function hasData() {
  return jsonData !== null;
}
