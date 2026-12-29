// ============================================================
// HELPERS – Formatierung, Escaping, Tag-Zugriff (NIP-01)
// Globales Namespace-Muster (window.NA) für file:// Kompatibilität
// ============================================================

window.NA = window.NA || {};

(function (NA) {
  "use strict";

  NA.escapeHtml = function (unsafe) {
    return String(unsafe)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  };

  NA.formatTimestamp = function (ts) {
    try {
      return new Date(ts * 1000).toLocaleString("de-DE");
    } catch (e) {
      return "Ungültige Zeit";
    }
  };

  NA.shortHex = function (hex, head, tail) {
    head = head || 8;
    tail = tail || 4;
    if (!hex || hex.length <= head + tail + 1) return hex || "";
    return hex.slice(0, head) + "…" + hex.slice(-tail);
  };

  // ============================================================
  // TAG HELPERS (NIP-01)
  // ============================================================

  NA.getTags = function (event, tagName) {
    return (event.tags || []).filter(function (t) { return t[0] === tagName; });
  };

  NA.getTagValue = function (event, tagName, index) {
    index = index === undefined ? 1 : index;
    var tag = NA.getTags(event, tagName)[0];
    return tag ? tag[index] : undefined;
  };

  NA.getTagValues = function (event, tagName, index) {
    index = index === undefined ? 1 : index;
    return NA.getTags(event, tagName).map(function (t) { return t[index]; }).filter(Boolean);
  };

  // ============================================================
  // NIP-10 – Thread-Marker aus e-Tags
  // ============================================================

  NA.getThreadMarkers = function (event) {
    var eTags = NA.getTags(event, "e");
    var marked = eTags.filter(function (t) {
      return t.length >= 4 && ["root", "reply", "mention"].indexOf(t[3]) !== -1;
    });

    if (marked.length > 0) {
      var rootTag = marked.filter(function (t) { return t[3] === "root"; })[0];
      var replyTag = marked.filter(function (t) { return t[3] === "reply"; })[0];
      return {
        root: rootTag ? rootTag[1] : null,
        reply: replyTag ? replyTag[1] : null,
        mentions: marked.filter(function (t) { return t[3] === "mention"; }).map(function (t) { return t[1]; })
      };
    }

    // Deprecated positional
    if (eTags.length === 1) return { root: null, reply: eTags[0][1], mentions: [] };
    if (eTags.length >= 2) {
      return {
        root: eTags[0][1],
        reply: eTags[eTags.length - 1][1],
        mentions: eTags.slice(1, -1).map(function (t) { return t[1]; })
      };
    }
    return { root: null, reply: null, mentions: [] };
  };

  // ============================================================
  // NIP-22 – Comment (kind 1111) K/k Tags
  // ============================================================

  NA.getCommentKinds = function (event) {
    return {
      rootKind: NA.getTagValue(event, "K"),
      parentKind: NA.getTagValue(event, "k")
    };
  };

  // ============================================================
  // Replaceable / Addressable Dedup (NIP-01)
  // ============================================================

  NA.isReplaceableKind = function (kind) {
    var k = Number(kind);
    return k === 0 || k === 3 || (k >= 10000 && k < 20000);
  };

  NA.isAddressableKind = function (kind) {
    var k = Number(kind);
    return k >= 30000 && k < 40000;
  };

  NA.dedupeEvents = function (events) {
    var map = new Map();
    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      if (!ev || !ev.pubkey) continue;
      var kind = Number(ev.kind);
      var key = NA.isAddressableKind(kind)
        ? ev.pubkey + ":" + (NA.getTagValue(ev, "d") || "")
        : ev.pubkey;
      var existing = map.get(key);
      if (!existing || ev.created_at > existing.created_at) {
        map.set(key, ev);
      }
    }
    return Array.from(map.values());
  };

  NA.needsDedup = function (kind) {
    return NA.isReplaceableKind(kind) || NA.isAddressableKind(kind);
  };

  // ============================================================
  // NIP-19 – bech32 Encoding (für Event-Links)
  // ============================================================

  NA.nip19Shorten = function (bech) {
    if (!bech || typeof bech !== "string" || bech.length <= 12) return bech;
    return bech.slice(0, 8) + "…" + bech.slice(-6);
  };

  NA.neventLink = function (event) {
    try {
      if (window.NostrTools && window.NostrTools.nip19 && window.NostrTools.nip19.neventEncode) {
        var encoded = window.NostrTools.nip19.neventEncode({
          author: event.pubkey,
          id: event.id,
          kind: event.kind
        });
        return '<a href="https://nostr.band/' + NA.escapeHtml(encoded) + '" target="_blank" rel="noopener noreferrer" class="nevent-link" title="' + NA.escapeHtml(encoded) + '">' + NA.nip19Shorten(encoded) + "</a>";
      }
    } catch (e) { /* noop */ }
    return "";
  };

})(window.NA);
