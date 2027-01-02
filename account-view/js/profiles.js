// ============================================================
// PROFILES – Profile Cache & Relay-Abfrage (kind 0, NIP-01/NIP-05)
// ============================================================

window.NA = window.NA || {};

(function (NA) {
  "use strict";

  NA.relays = [
    "wss://relay.damus.io",
    "wss://nostr.wine",
    "wss://nostr.mom",
    "wss://relay.primal.net",
    "wss://nos.lol"
  ];

  var profileCache = new Map();

  NA.collectMentionedPublicKeys = function (data) {
    var pks = new Set();
    Object.values(data.notUserDataByKind || {}).forEach(function (events) {
      if (Array.isArray(events)) events.forEach(function (e) { if (e && e.pubkey) pks.add(e.pubkey); });
    });
    Object.values(data.userDataByKind || {}).forEach(function (events) {
      if (Array.isArray(events)) events.forEach(function (e) { if (e && e.pubkey) pks.add(e.pubkey); });
    });
    return Array.from(pks);
  };

  NA.fetchProfiles = async function (publicKeys, onProgress) {
    if (!publicKeys || publicKeys.length === 0) return 0;
    if (!window.NostrTools || !window.NostrTools.SimplePool) return 0;

    var pool = new window.NostrTools.SimplePool();
    var BATCH = 200;          // Autoren pro Relay-Abfrage (große Filter hängen sonst)
    var TIMEOUT_MS = 15000;    // pro Batch hartes Timeout

    var batches = [];
    for (var i = 0; i < publicKeys.length; i += BATCH) {
      batches.push(publicKeys.slice(i, i + BATCH));
    }

    for (var b = 0; b < batches.length; b++) {
      try {
        var events = await Promise.race([
          pool.querySync(NA.relays, { kinds: [0], authors: batches[b] }),
          new Promise(function (_, reject) {
            setTimeout(function () { reject(new Error("Timeout")); }, TIMEOUT_MS);
          })
        ]);
        for (var j = 0; j < events.length; j++) {
          var ev = events[j];
          if (!ev || !ev.pubkey) continue;
          try {
            profileCache.set(ev.pubkey, JSON.parse(ev.content));
          } catch (e) { /* invalid JSON */ }
        }
      } catch (err) {
        console.warn("Profil-Batch " + (b + 1) + "/" + batches.length + " fehlgeschlagen:", err.message || err);
      }
      if (onProgress) onProgress(b + 1, batches.length);
    }
    return profileCache.size;
  };

  NA.getProfileCount = function () {
    return profileCache.size;
  };

  NA.getAuthorInfo = function (pubkey) {
    var p = profileCache.get(pubkey);
    if (p) {
      return {
        name: p.display_name || p.name || "Unbekannt",
        picture: p.picture || null,
        nip05: p.nip05 || null,
        pubkeyShort: pubkey.slice(0, 8) + "…" + pubkey.slice(-4)
      };
    }
    return {
      name: "Unbekannter Autor",
      picture: null,
      nip05: null,
      pubkeyShort: pubkey.slice(0, 8) + "…" + pubkey.slice(-4)
    };
  };

  NA.renderAuthorHeader = function (author, extraMeta) {
    extraMeta = extraMeta || "";
    var avatar = author.picture
      ? '<img src="' + NA.escapeHtml(author.picture) + '" alt="" class="avatar-circle" loading="lazy" onerror="this.style.display=\'none\'">'
      : '<div class="avatar-placeholder">' + NA.escapeHtml((author.name || "?").slice(0, 1).toUpperCase()) + "</div>";
    var nip05 = author.nip05 ? '<small class="nip05">' + NA.escapeHtml(author.nip05) + "</small>" : "";
    return '' +
      '<div class="event-card-header">' +
        avatar +
        '<div class="author-info">' +
          "<strong>" + NA.escapeHtml(author.name) + "</strong>" +
          nip05 +
          '<small class="pubkey-short">' + NA.escapeHtml(author.pubkeyShort) + "</small>" +
        "</div>" +
        extraMeta +
      "</div>";
  };

})(window.NA);
