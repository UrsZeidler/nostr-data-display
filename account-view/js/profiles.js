// ============================================================
// PROFILES – Profile Cache & Relay-Abfrage (kind 0, NIP-01/NIP-05)
// ============================================================

import { escapeHtml } from "./helpers.js";

export const relays = [
  "wss://relay.damus.io",
  "wss://nostr.wine",
  "wss://nostr.mom",
  "wss://relay.primal.net",
  "wss://nos.lol",
];

const profileCache = new Map();

/** Sammelt alle Pubkeys aus den Event-Daten. */
export function collectMentionedPublicKeys(data) {
  const pks = new Set();
  for (const events of Object.values(data.notUserDataByKind || {})) {
    if (Array.isArray(events)) events.forEach((e) => e?.pubkey && pks.add(e.pubkey));
  }
  for (const events of Object.values(data.userDataByKind || {})) {
    if (Array.isArray(events)) events.forEach((e) => e?.pubkey && pks.add(e.pubkey));
  }
  return Array.from(pks);
}

/** Holt kind:0 Profile für die gegebenen Pubkeys von Relays. */
export async function fetchProfiles(publicKeys) {
  if (!publicKeys || publicKeys.length === 0) return;

  try {
    const pool = new window.NostrTools.SimplePool();
    const events = await pool.querySync(relays, {
      kinds: [0],
      authors: publicKeys,
    });

    for (const ev of events) {
      if (!ev?.pubkey) continue;
      try {
        profileCache.set(ev.pubkey, JSON.parse(ev.content));
      } catch {
        // invalid JSON – ignorieren
      }
    }
  } catch (err) {
    console.warn("Profil-Abfrage fehlgeschlagen:", err);
  }

  return profileCache.size;
}

/** Gibt die zwischengespeicherten Profil-Anzahl zurück. */
export function getProfileCount() {
  return profileCache.size;
}

/**
 * Autoren-Info für die Anzeige: Name, Avatar, gekürzter Pubkey.
 */
export function getAuthorInfo(pubkey) {
  const p = profileCache.get(pubkey);
  if (p) {
    return {
      name: p.display_name || p.name || "Unbekannt",
      picture: p.picture || null,
      nip05: p.nip05 || null,
      pubkeyShort: `${pubkey.slice(0, 8)}…${pubkey.slice(-4)}`,
    };
  }
  return {
    name: "Unbekannter Autor",
    picture: null,
    nip05: null,
    pubkeyShort: `${pubkey.slice(0, 8)}…${pubkey.slice(-4)}`,
  };
}

/** Baut den Autor-Header für eine Event-Karte. */
export function renderAuthorHeader(author, extraMeta = "") {
  const avatar = author.picture
    ? `<img src="${escapeHtml(author.picture)}" alt="" class="avatar-circle" loading="lazy" onerror="this.style.display='none'">`
    : `<div class="avatar-placeholder">${escapeHtml((author.name || "?").slice(0, 1).toUpperCase())}</div>`;
  const nip05 = author.nip05 ? `<small class="nip05">${escapeHtml(author.nip05)}</small>` : "";
  return `
    <div class="event-card-header">
      ${avatar}
      <div class="author-info">
        <strong>${escapeHtml(author.name)}</strong>
        ${nip05}
        <small class="pubkey-short" title="${escapeHtml(author.pubkeyShort)}">${escapeHtml(author.pubkeyShort)}</small>
      </div>
      ${extraMeta}
    </div>`;
}
