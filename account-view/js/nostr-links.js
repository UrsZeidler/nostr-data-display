// ============================================================
// NIP-21 / NIP-27 – nostr: Links im Content parsen und rendern
// ============================================================

import { escapeHtml, shortHex } from "./helpers.js";

const NOSTR_URI_REGEX = /nostr:(npub1|note1|nevent1|nprofile1|naddr1)[a-z0-9]+/gi;

/**
 * Wandelt nostr:-URIs (NIP-21) in anklickbare, gekürzte Links um.
 * - nostr:npub1…   → Profil-Link
 * - nostr:note1…   → Event-Link
 * - nostr:nevent1…  → Event-Link (mit Metadaten)
 * - nostr:nprofile1… → Profil-Link
 * - nostr:naddr1…  → Addressable-Event-Link
 */
export function renderNostrLinks(text) {
  if (!text) return "";
  return text.replace(NOSTR_URI_REGEX, (match) => {
    const prefix = match.slice(0, match.indexOf("1") + 1); // z. B. "nostr:npub1"
    const label = match.startsWith("nostr:npub1")
      ? `👤 ${shortHex(match.slice(7))}`
      : match.startsWith("nostr:nprofile1")
        ? `👤 ${shortHex(match.slice(12))}`
        : match.startsWith("nostr:naddr1")
          ? `📄 ${shortHex(match.slice(10))}`
          : `📝 ${shortHex(match.slice(8))}`;
    return `<a href="https://nostr.band/${escapeHtml(match.slice(6))}" target="_blank" rel="noopener noreferrer" class="nostr-link">${label}</a>`;
  });
}

/**
 * Ersetzt NIP-08 #[index] Mentions durch die entsprechenden p/e-Tags.
 * (Legacy-Support für alte kind:1 Notes.)
 */
export function resolveLegacyMentions(content, tags) {
  if (!content || !content.includes("#[")) return content;
  return content.replace(/#\[(\d+)\]/g, (full, idx) => {
    const i = parseInt(idx, 10);
    const tag = (tags || [])[i];
    if (!tag) return full;
    if (tag[0] === "p") return `@${shortHex(tag[1])}`;
    if (tag[0] === "e") return `↳ ${shortHex(tag[1])}`;
    return full;
  });
}
