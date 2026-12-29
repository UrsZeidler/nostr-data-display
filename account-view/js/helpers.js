// ============================================================
// HELPERS – Formatierung, Escaping, Tag-Zugriff (NIP-01)
// ============================================================

export function escapeHtml(unsafe) {
  return String(unsafe)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function formatTimestamp(ts) {
  try {
    return new Date(ts * 1000).toLocaleString("de-DE");
  } catch {
    return "Ungültige Zeit";
  }
}

export function shortHex(hex, head = 8, tail = 4) {
  if (!hex || hex.length <= head + tail + 1) return hex || "";
  return `${hex.slice(0, head)}…${hex.slice(-tail)}`;
}

// ============================================================
// TAG HELPERS (NIP-01)
// ============================================================

/** Alle Tags mit einem bestimmten Namen. */
export function getTags(event, tagName) {
  return (event.tags || []).filter((t) => t[0] === tagName);
}

/** Erster Wert eines Tag-Typs an Position `index` (Default 1). */
export function getTagValue(event, tagName, index = 1) {
  const tag = getTags(event, tagName)[0];
  return tag ? tag[index] : undefined;
}

/** Alle Werte eines Tag-Typs als Array. */
export function getTagValues(event, tagName, index = 1) {
  return getTags(event, tagName).map((t) => t[index]).filter(Boolean);
}

// ============================================================
// NIP-10 – Thread-Marker aus e-Tags
// ============================================================

/**
 * Extrahiert root/reply/mention aus e-Tags.
 * Bevorzugt markierte Form: ["e", <id>, <relay>, "root"|"reply"|"mention", <pubkey>]
 * Fallback: deprecated positional (1 e-tag = reply, 2 = root+reply).
 */
export function getThreadMarkers(event) {
  const eTags = getTags(event, "e");
  const marked = eTags.filter((t) => t.length >= 4 && ["root", "reply", "mention"].includes(t[3]));

  if (marked.length > 0) {
    return {
      root: (marked.find((t) => t[3] === "root") || [])[1] || null,
      reply: (marked.find((t) => t[3] === "reply") || [])[1] || null,
      mentions: marked.filter((t) => t[3] === "mention").map((t) => t[1]),
    };
  }

  // Deprecated positional
  if (eTags.length === 1) return { root: null, reply: eTags[0][1], mentions: [] };
  if (eTags.length >= 2) {
    return { root: eTags[0][1], reply: eTags[eTags.length - 1][1], mentions: eTags.slice(1, -1).map((t) => t[1]) };
  }
  return { root: null, reply: null, mentions: [] };
}

// ============================================================
// NIP-22 – Comment (kind 1111) K/k Tags
// ============================================================

/**
 * Extrahiert Uppercase-K (root kind) und lowercase-k (reply kind) aus einem
 * NIP-22 Comment (kind 1111). K = kind des Root-Events, k = kind des Parent.
 */
export function getCommentKinds(event) {
  return {
    rootKind: getTagValue(event, "K"),
    parentKind: getTagValue(event, "k"),
  };
}

// ============================================================
// Replaceable / Addressable Dedup (NIP-01)
// ============================================================

/** Kinds 10000–19999, 0 und 3 sind replaceable (neuestes pro pubkey gewinnt). */
export function isReplaceableKind(kind) {
  const k = Number(kind);
  return k === 0 || k === 3 || (k >= 10000 && k < 20000);
}

/** Kinds 30000–39999 sind addressable (neuestes pro pubkey+d-tag gewinnt). */
export function isAddressableKind(kind) {
  const k = Number(kind);
  return k >= 30000 && k < 40000;
}

/**
 * Dedupliziert Events: replaceable → neuestes pro pubkey,
 * addressable → neuestes pro pubkey+d-tag.
 */
export function dedupeEvents(events) {
  const map = new Map();
  for (const ev of events) {
    if (!ev || !ev.pubkey) continue;
    const kind = Number(ev.kind);
    const key = isAddressableKind(kind)
      ? `${ev.pubkey}:${getTagValue(ev, "d") || ""}`
      : ev.pubkey;
    const existing = map.get(key);
    if (!existing || ev.created_at > existing.created_at) {
      map.set(key, ev);
    }
  }
  return Array.from(map.values());
}

/** Prüft, ob ein Event zu den replaceable/addressable Kinds gehört. */
export function needsDedup(kind) {
  return isReplaceableKind(kind) || isAddressableKind(kind);
}

// ============================================================
// NIP-19 – bech32 Encoding (für Event-Links)
// ============================================================

export function nip19Shorten(bech) {
  if (!bech || typeof bech !== "string" || bech.length <= 12) return bech;
  return `${bech.slice(0, 8)}…${bech.slice(-6)}`;
}

export function neventLink(event) {
  try {
    if (window.NostrTools?.nip19?.neventEncode) {
      const encoded = window.NostrTools.nip19.neventEncode({
        author: event.pubkey,
        id: event.id,
        kind: event.kind,
      });
      return `<a href="https://nostr.band/${encoded}" target="_blank" rel="noopener noreferrer" class="nevent-link" title="${escapeHtml(encoded)}">${nip19Shorten(encoded)}</a>`;
    }
  } catch { /* noop */ }
  return "";
}
