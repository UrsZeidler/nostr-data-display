// ============================================================
// RENDERERS – Kind-spezifische Render-Funktionen
// ============================================================

window.NA = window.NA || {};

(function (NA) {
  "use strict";

  // ============================================================
  // SHARED SUB-RENDERERS
  // ============================================================

  function renderEventMeta(event) {
    var note = NA.neventLink(event);
    return '' +
      '<div class="card-meta">' +
        '<span title="Event-ID">🆔 ' + NA.shortHex(event.id, 10, 6) + "</span>" +
        "<span>🕐 " + NA.formatTimestamp(event.created_at) + "</span>" +
        (note ? "<span>🔗 " + note + "</span>" : "") +
      "</div>";
  }

  function renderContent(event, opts) {
    opts = opts || {};
    var parseLinks = opts.parseLinks !== false;
    var stripImages = opts.stripImages !== false;
    var text = event.content || "";
    if (stripImages) {
      var imgs = NA.extractImageUrls(event);
      if (imgs.length) text = NA.stripImageUrlsFromText(text);
    }
    if (!text.trim()) return "";
    text = NA.resolveLegacyMentions(text, event.tags);
    var escaped = NA.escapeHtml(text);
    var html = parseLinks ? NA.renderNostrLinks(escaped) : escaped;
    return '<div class="card-content text-wrap">' + html.replace(/\n/g, "<br>") + "</div>";
  }

  /**
   * Gemeinsame Medien-Sektion: Bild-Galerie (mit imeta-Fallbacks) + Ressourcen-Liste.
   */
  function renderMediaSection(event) {
    var images = NA.extractImageUrls(event);
    var imetaMap = NA.buildImetaMap(event);
    var gallery = images.length ? NA.renderImageGallery(images, imetaMap) : "";
    var resources = NA.renderResources(event);
    return gallery + resources;
  }

  /**
   * Repost-Renderer (NIP-18, kind 6 & 16): löst das referenzierte Event über
   * den letzten e-Tag auf und rendert es verschachtelt in der Karte.
   */
  function renderRepost(event, cssClass) {
    var author = NA.getAuthorInfo(event.pubkey);
    var eTags = NA.getTags(event, "e");
    var aTags = NA.getTags(event, "a");
    var pTags = NA.getTags(event, "p");
    // NIP-18: letzter e-Tag = repostetes Event, letzter p-Tag = dessen Autor
    var targetId = eTags.length ? eTags[eTags.length - 1][1] : null;
    var targetAddr = aTags.length ? aTags[aTags.length - 1][1] : null;
    var targetPubkey = pTags.length ? pTags[pTags.length - 1][1] : null;
    var targetKind = NA.getTagValue(event, "k");
    var url = NA.getTagValue(event, "r") || NA.getTagValue(event, "url");

    // Versuche, das repostete Event aufzulösen. NIP-18 kind 6: das Original-Event
    // steckt als stringifiziertes JSON im content-Feld. Danach e-Tag/a-Tag im Index.
    var reposted = null;
    try {
      var parsed = JSON.parse(event.content || "");
      if (parsed && parsed.id && parsed.kind !== undefined && parsed.pubkey) {
        reposted = parsed; // vollständiges Event im content
      }
    } catch (e) { /* content ist kein JSON-Event */ }
    if (!reposted && targetId && NA.findEventById) reposted = NA.findEventById(targetId);
    if (!reposted && targetAddr && NA.findEventByAddress) reposted = NA.findEventByAddress(targetAddr);

    // content nur als Text anzeigen, wenn es nicht das eingebettete JSON-Event ist
    var showContent = event.content && !reposted;
    var headerInfo =
      (targetId ? "<div>Event: <code>" + NA.shortHex(targetId) + "</code></div>" : "") +
      (targetAddr ? "<div>Adresse: <code>" + NA.escapeHtml(targetAddr) + "</code></div>" : "") +
      (targetKind ? "<div>Kind: " + NA.escapeHtml(String(targetKind)) + " (" + NA.escapeHtml(NA.getKindName(targetKind)) + ")</div>" : "") +
      (targetPubkey ? "<div>Autor: <code>" + NA.shortHex(targetPubkey) + "</code></div>" : "") +
      (url ? '<div>URL: <a href="' + NA.escapeHtml(url) + '" target="_blank" rel="noopener">' + NA.escapeHtml(url) + "</a></div>" : "") +
      (showContent ? '<div class="muted">„' + NA.escapeHtml(event.content) + '“</div>' : "");

    // Verschachteltes Event rendern, falls gefunden
    var nested = "";
    if (reposted) {
      var inner = NA.renderEventByKind(reposted);
      nested = '<div class="repost-nested">' + inner + "</div>";
    } else if (targetId || targetAddr) {
      nested = '<div class="repost-missing muted">⚠️ Repostetes Event nicht in den geladenen Daten gefunden (<code>' + NA.escapeHtml(targetId || targetAddr) + "</code>)</div>";
    }

    return '' +
      '<div class="event-card ' + cssClass + '">' +
        NA.renderAuthorHeader(author, '<span class="kind-badge">🔁 Repost</span>') +
        '<div class="card-content">' + headerInfo + "</div>" +
        nested +
        renderEventMeta(event) +
      "</div>";
  }

  function renderThreadContext(event) {
    var t = NA.getThreadMarkers(event);
    var parts = [];
    if (t.root) parts.push("🧵 Root: <code>" + NA.shortHex(t.root) + "</code>");
    if (t.reply) parts.push("↩ Antwort auf: <code>" + NA.shortHex(t.reply) + "</code>");
    if (t.mentions.length) parts.push("💬 erwähnt: " + t.mentions.length + " Event(s)");
    return parts.length ? '<div class="reply-context">' + parts.join(" &middot; ") + "</div>" : "";
  }

  function renderTagChips(event, tagName, label, max) {
    max = max || 10;
    var vals = NA.getTagValues(event, tagName);
    if (!vals.length) return "";
    var chips = vals.slice(0, max).map(function (v) {
      return '<span class="chip">' + NA.escapeHtml((label ? label + " " : "") + v) + "</span>";
    }).join("");
    var more = vals.length > max ? ' <span class="chip-more">+' + (vals.length - max) + "</span>" : "";
    return '<div class="chip-row">' + chips + more + "</div>";
  }

  function formatBytes(bytes) {
    if (!bytes || isNaN(bytes)) return "";
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  /**
   * Sehr einfacher Markdown-Renderer für NIP-23 Content.
   */
  function renderMarkdown(text) {
    if (!text) return "";
    var html = NA.escapeHtml(text);
    html = html.replace(/```([\s\S]*?)```/g, function (_, code) {
      return '<pre class="md-code-block"><code>' + code.trim() + "</code></pre>";
    });
    html = html.replace(/`([^`]+)`/g, '<code class="md-inline-code">$1</code>');
    html = html.replace(/^### (.+)$/gm, "<h5>$1</h5>");
    html = html.replace(/^## (.+)$/gm, "<h4>$1</h4>");
    html = html.replace(/^# (.+)$/gm, "<h3>$1</h3>");
    html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    html = html.replace(/\[([^\]]+)\]\((https?:[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    html = NA.renderNostrLinks(html);
    html = html.replace(/\n/g, "<br>");
    return html;
  }

  function renderVideo(event) {
    var author = NA.getAuthorInfo(event.pubkey);
    var videoUrls = NA.extractVideoUrls(event);
    var thumb = NA.getTagValue(event, "thumb") || NA.getTagValue(event, "image");
    var title = NA.getTagValue(event, "title") || "Video";
    var duration = NA.getTagValue(event, "duration");
    var imetaMap = NA.buildImetaMap(event);
    var videos = videoUrls.map(function (u) {
      var im = imetaMap[u];
      var fallbacks = im && im.fallback && im.fallback.length ? im.fallback : [];
      return '<video controls preload="metadata" class="event-video"><source src="' + NA.escapeHtml(u) + '" onerror="NA._videoFallback(this, ' + JSON.stringify(fallbacks) + ')"></video>';
    }).join("");
    var thumbFallbacks = thumb && imetaMap[thumb] ? (imetaMap[thumb].fallback || []) : [];
    return '' +
      '<div class="event-card kind-video">' +
        NA.renderAuthorHeader(author) +
        '<h4 class="card-title">' + NA.escapeHtml(title) + "</h4>" +
        videos +
        (!videoUrls.length && thumb ? '<img src="' + NA.escapeHtml(thumb) + '" class="article-cover" alt="" onerror="NA._imgFallback(this, ' + JSON.stringify(thumbFallbacks) + ')">' : "") +
        (duration ? '<div class="muted">⏱ ' + NA.escapeHtml(duration) + "s</div>" : "") +
        renderContent(event) +
        NA.renderResources(event) +
        renderEventMeta(event) +
      "</div>";
  }

  // ============================================================
  // KIND RENDERERS
  // ============================================================

  var renderers = {

    // Kind 0: Profile Metadata (NIP-01/NIP-05, NIP-92 imeta für picture/banner)
    0: function (event) {
      var author = NA.getAuthorInfo(event.pubkey);
      var meta = {};
      try { meta = JSON.parse(event.content || "{}"); } catch (e) { /* leer */ }
      var rows = [
        meta.name && "<div><strong>Name:</strong> " + NA.escapeHtml(meta.name) + "</div>",
        meta.display_name && "<div><strong>Display:</strong> " + NA.escapeHtml(meta.display_name) + "</div>",
        meta.about && '<div class="about">' + NA.escapeHtml(meta.about) + "</div>",
        meta.nip05 && "<div><strong>NIP-05:</strong> " + NA.escapeHtml(meta.nip05) + "</div>",
        meta.lud16 && "<div><strong>⚡ Lightning:</strong> " + NA.escapeHtml(meta.lud16) + "</div>",
        meta.website && '<div><strong>Web:</strong> <a href="' + NA.escapeHtml(meta.website) + '" target="_blank" rel="noopener">' + NA.escapeHtml(meta.website) + "</a></div>"
      ].filter(Boolean).join("");
      var imetaMap = NA.buildImetaMap(event);
      var bannerFallbacks = meta.banner && imetaMap[meta.banner] ? (imetaMap[meta.banner].fallback || []) : [];
      var picFallbacks = meta.picture && imetaMap[meta.picture] ? (imetaMap[meta.picture].fallback || []) : [];
      var banner = meta.banner ? '<img src="' + NA.escapeHtml(meta.banner) + '" class="profile-banner" alt="" onerror="NA._imgFallback(this, ' + JSON.stringify(bannerFallbacks) + ')">' : "";
      return '' +
        '<div class="event-card kind-0">' +
          banner +
          NA.renderAuthorHeader(author) +
          (meta.picture ? NA.renderImageGallery([meta.picture], imetaMap) : "") +
          '<div class="profile-fields">' + (rows || '<em class="muted">Keine Metadaten</em>') + "</div>" +
          NA.renderResources(event) +
          renderEventMeta(event) +
        "</div>";
    },

    // Kind 1: Short Text Note (NIP-10)
    1: function (event) {
      var author = NA.getAuthorInfo(event.pubkey);
      return '' +
        '<div class="event-card kind-1">' +
          NA.renderAuthorHeader(author) +
          renderThreadContext(event) +
          renderContent(event) +
          renderMediaSection(event) +
          renderTagChips(event, "t", "#") +
          renderTagChips(event, "p", "@", 5) +
          renderEventMeta(event) +
        "</div>";
    },

    // Kind 3: Follows (NIP-02)
    3: function (event) {
      var author = NA.getAuthorInfo(event.pubkey);
      var pTags = NA.getTags(event, "p");
      var count = pTags.length;
      var preview = pTags.slice(0, 12).map(function (tag) {
        var pk = tag[1] || "";
        var petname = tag[3] || "";
        var info = NA.getAuthorInfo(pk);
        var label = petname || (info.name !== "Unbekannter Autor" ? info.name : NA.shortHex(pk));
        return '<span class="chip follow-chip" title="' + NA.escapeHtml(pk) + '">' + NA.escapeHtml(label) + "</span>";
      }).join("");
      var more = count > 12 ? '<span class="chip-more">+' + (count - 12) + " weitere</span>" : "";
      return '' +
        '<div class="event-card kind-3">' +
          NA.renderAuthorHeader(author) +
          '<p class="follow-count">Folgt <strong>' + count + "</strong> Account(s)</p>" +
          '<div class="chip-row">' + preview + more + "</div>" +
          renderEventMeta(event) +
        "</div>";
    },

    // Kind 5: Deletion Request (NIP-09)
    5: function (event) {
      var author = NA.getAuthorInfo(event.pubkey);
      var eIds = NA.getTagValues(event, "e");
      var aAddrs = NA.getTagValues(event, "a");
      var reason = event.content || "";
      var ePreview = eIds.slice(0, 3).map(function (id) { return "<code>" + NA.shortHex(id) + "</code>"; }).join(", ");
      return '' +
        '<div class="event-card kind-5">' +
          NA.renderAuthorHeader(author) +
          '<div class="card-content">🗑️ <strong>Löschanfrage</strong>' +
            (eIds.length ? "<div>" + eIds.length + " Event(s): " + ePreview + (eIds.length > 3 ? " …" : "") + "</div>" : "") +
            (aAddrs.length ? "<div>" + aAddrs.length + " adressierbare(s) Event(s)</div>" : "") +
            (reason ? '<div class="muted">„' + NA.escapeHtml(reason) + '“</div>' : "") +
          "</div>" +
          renderEventMeta(event) +
        "</div>";
    },

    // Kind 6: Repost (NIP-18, legacy) – rendert das repostete Event inline
    6: function (event) {
      return renderRepost(event, "kind-6");
    },

    // Kind 7: Reaction (NIP-25 + NIP-30)
    7: function (event) {
      var author = NA.getAuthorInfo(event.pubkey);
      var content = event.content || "+";
      var eTags = NA.getTags(event, "e");
      var pTags = NA.getTags(event, "p");
      var targetId = eTags.length ? eTags[eTags.length - 1][1] : null;
      var targetPubkey = pTags.length ? pTags[pTags.length - 1][1] : null;
      var targetKind = NA.getTagValue(event, "k");
      var emojiTag = NA.getTags(event, "emoji")[0];
      var reactionDisplay;
      if (content === "+" || content === "") reactionDisplay = "👍 Like";
      else if (content === "-") reactionDisplay = "👎 Dislike";
      else if (emojiTag) {
        reactionDisplay = '<img src="' + NA.escapeHtml(emojiTag[2]) + '" class="custom-emoji" alt="' + NA.escapeHtml(content) + '" title="' + NA.escapeHtml(content) + '" onerror="this.outerHTML=\'' + NA.escapeHtml(content) + '\'"> ' + NA.escapeHtml(content);
      } else reactionDisplay = NA.escapeHtml(content);
      return '' +
        '<div class="event-card kind-7">' +
          NA.renderAuthorHeader(author) +
          '<div class="card-content"><span class="reaction-emoji">' + reactionDisplay + "</span>" +
            (targetId ? "<div>auf: <code>" + NA.shortHex(targetId) + "</code>" + (targetKind ? " (Kind " + NA.escapeHtml(String(targetKind)) + ")" : "") + "</div>" : "") +
            (targetPubkey ? "<div>von: <code>" + NA.shortHex(targetPubkey) + "</code></div>" : "") +
          "</div>" +
          renderEventMeta(event) +
        "</div>";
    },

    // Kind 16: Generic Repost (NIP-18) – rendert das repostete Event inline, falls gefunden
    16: function (event) {
      return renderRepost(event, "kind-16");
    },

    // Kind 20: Picture (NIP-68)
    20: function (event) {
      var author = NA.getAuthorInfo(event.pubkey);
      var title = NA.getTagValue(event, "title");
      return '' +
        '<div class="event-card kind-20">' +
          NA.renderAuthorHeader(author) +
          (title ? '<h4 class="card-title">' + NA.escapeHtml(title) + "</h4>" : "") +
          renderMediaSection(event) +
          renderContent(event) +
          renderTagChips(event, "t", "#") +
          renderEventMeta(event) +
        "</div>";
    },

    // Kind 21/22/23: Video (NIP-71)
    21: renderVideo,
    22: renderVideo,
    23: renderVideo,

    // Kind 40/41/42: Channels (NIP-28)
    40: function (event) {
      var author = NA.getAuthorInfo(event.pubkey);
      var meta = {};
      try { meta = JSON.parse(event.content || "{}"); } catch (e) { /* leer */ }
      return '' +
        '<div class="event-card kind-40">' +
          NA.renderAuthorHeader(author) +
          '<div class="card-content">📢 <strong>Channel erstellt:</strong> ' + NA.escapeHtml(meta.name || "Unbenannt") +
            (meta.about ? '<div class="muted">' + NA.escapeHtml(meta.about) + "</div>" : "") +
          "</div>" +
          (meta.picture ? NA.renderImageGallery([meta.picture]) : "") +
          renderEventMeta(event) +
        "</div>";
    },

    41: function (event) {
      var author = NA.getAuthorInfo(event.pubkey);
      var meta = {};
      try { meta = JSON.parse(event.content || "{}"); } catch (e) { /* leer */ }
      return '' +
        '<div class="event-card kind-41">' +
          NA.renderAuthorHeader(author) +
          (meta.picture ? NA.renderImageGallery([meta.picture]) : "") +
          '<div class="card-content">📢 <strong>' + NA.escapeHtml(meta.name || "Unbenannt") + "</strong>" +
            (meta.about ? '<div class="muted">' + NA.escapeHtml(meta.about) + "</div>" : "") +
          "</div>" +
          renderEventMeta(event) +
        "</div>";
    },

    42: function (event) {
      var author = NA.getAuthorInfo(event.pubkey);
      var rootTag = NA.getTags(event, "e").filter(function (t) { return t[3] === "root"; })[0];
      return '' +
        '<div class="event-card kind-42">' +
          NA.renderAuthorHeader(author) +
          (rootTag ? '<div class="reply-context">📢 Channel: <code>' + NA.shortHex(rootTag[1]) + "</code></div>" : "") +
          renderThreadContext(event) +
          renderContent(event) +
          renderMediaSection(event) +
          renderEventMeta(event) +
        "</div>";
    },

    // Kind 1063: File Metadata (NIP-94)
    1063: function (event) {
      var author = NA.getAuthorInfo(event.pubkey);
      var url = NA.getTagValue(event, "url");
      var mime = NA.getTagValue(event, "m");
      var size = NA.getTagValue(event, "size");
      var name = NA.getTagValue(event, "name") || NA.getTagValue(event, "filename") || "unbenannt";
      var isImg = (mime && mime.indexOf("image/") === 0) || NA.isImageUrl(url);
      return '' +
        '<div class="event-card kind-1063">' +
          NA.renderAuthorHeader(author) +
          '<div class="card-content">📎 <strong>' + NA.escapeHtml(name) + "</strong>" +
            (mime ? '<div class="muted">Typ: ' + NA.escapeHtml(mime) + "</div>" : "") +
            (size ? '<div class="muted">Größe: ' + formatBytes(Number(size)) + "</div>" : "") +
          "</div>" +
          (isImg && url ? NA.renderImageGallery([url]) : "") +
          (url ? '<div class="card-content"><a href="' + NA.escapeHtml(url) + '" target="_blank" rel="noopener noreferrer" class="file-link">📥 Datei öffnen</a></div>' : "") +
          renderEventMeta(event) +
        "</div>";
    },

    // Kind 1111: Comment (NIP-22)
    1111: function (event) {
      var author = NA.getAuthorInfo(event.pubkey);
      var ck = NA.getCommentKinds(event);
      var t = NA.getThreadMarkers(event);
      var kindInfo = ck.parentKind
        ? "Kommentar auf Kind " + NA.escapeHtml(ck.parentKind) + (ck.rootKind && ck.rootKind !== ck.parentKind ? " (Root: Kind " + NA.escapeHtml(ck.rootKind) + ")" : "")
        : "Kommentar";
      return '' +
        '<div class="event-card kind-1111">' +
          NA.renderAuthorHeader(author) +
          '<div class="reply-context">💬 ' + kindInfo + (t.reply ? " &middot; <code>" + NA.shortHex(t.reply) + "</code>" : "") + "</div>" +
          renderContent(event) +
          renderMediaSection(event) +
          renderEventMeta(event) +
        "</div>";
    },

    // Kind 9734/9735: Zaps (NIP-57)
    9734: function (event) {
      var author = NA.getAuthorInfo(event.pubkey);
      var amount = NA.getTagValue(event, "amount");
      var recipient = NA.getTagValue(event, "p");
      var targetEvent = NA.getTagValue(event, "e");
      var relaysList = NA.getTagValues(event, "relays");
      var comment = event.content || "";
      return '' +
        '<div class="event-card kind-9734">' +
          NA.renderAuthorHeader(author) +
          '<div class="card-content">⚡ <strong>Zap-Anfrage:</strong> ' + (amount ? (Number(amount) / 1000) + " sats" : "?") +
            (recipient ? "<div>an: <code>" + NA.shortHex(recipient) + "</code></div>" : "") +
            (targetEvent ? "<div>für Event: <code>" + NA.shortHex(targetEvent) + "</code></div>" : "") +
            (relaysList.length ? '<div class="muted">Relays: ' + relaysList.length + "</div>" : "") +
            (comment ? '<div class="muted">„' + NA.escapeHtml(comment) + '“</div>' : "") +
          "</div>" +
          renderEventMeta(event) +
        "</div>";
    },

    9735: function (event) {
      var author = NA.getAuthorInfo(event.pubkey);
      var amountTag = NA.getTagValue(event, "amount");
      var bolt11 = NA.getTagValue(event, "bolt11");
      var recipient = NA.getTagValue(event, "p");
      var sender = NA.getTagValue(event, "P");
      var targetEvent = NA.getTagValue(event, "e");
      var desc = NA.getTagValue(event, "description");
      var preimage = NA.getTagValue(event, "preimage");
      var amountStr = "?";
      if (amountTag) amountStr = (Number(amountTag) / 1000) + " sats";
      else if (bolt11) amountStr = "bolt11: " + NA.shortHex(bolt11, 16, 8);
      return '' +
        '<div class="event-card kind-9735">' +
          NA.renderAuthorHeader(author) +
          '<div class="card-content">⚡ <strong>Zap erhalten:</strong> ' + NA.escapeHtml(amountStr) +
            (recipient ? "<div>Empfänger: <code>" + NA.shortHex(recipient) + "</code></div>" : "") +
            (sender ? "<div>Absender: <code>" + NA.shortHex(sender) + "</code></div>" : "") +
            (targetEvent ? "<div>Event: <code>" + NA.shortHex(targetEvent) + "</code></div>" : "") +
            (preimage ? '<div class="muted">Preimage: <code>' + NA.shortHex(preimage) + "</code></div>" : "") +
            (desc ? '<div class="muted">„' + NA.escapeHtml(desc).slice(0, 120) + '“</div>' : "") +
          "</div>" +
          renderEventMeta(event) +
        "</div>";
    },

    // Kind 10000: Mute List (NIP-51)
    10000: function (event) {
      var author = NA.getAuthorInfo(event.pubkey);
      var sections = [];
      var pks = NA.getTagValues(event, "p");
      var hashtags = NA.getTagValues(event, "t");
      var words = NA.getTagValues(event, "word");
      var eIds = NA.getTagValues(event, "e");
      var aAddrs = NA.getTagValues(event, "a");
      if (pks.length) sections.push("<div><strong>👤 Nutzer (" + pks.length + "):</strong> " + pks.slice(0, 5).map(function (p) { return "<code>" + NA.shortHex(p) + "</code>"; }).join(" ") + (pks.length > 5 ? " …" : "") + "</div>");
      if (hashtags.length) sections.push('<div><strong># Hashtags (' + hashtags.length + "):</strong> " + hashtags.map(function (h) { return '<span class="chip">#' + NA.escapeHtml(h) + "</span>"; }).join(" ") + "</div>");
      if (words.length) sections.push("<div><strong>🚫 Wörter (" + words.length + "):</strong> " + words.slice(0, 8).map(NA.escapeHtml).join(", ") + "</div>");
      if (eIds.length) sections.push("<div><strong>📝 Events (" + eIds.length + ")</strong></div>");
      if (aAddrs.length) sections.push("<div><strong>📄 Addressable (" + aAddrs.length + ")</strong></div>");
      return '' +
        '<div class="event-card kind-10000">' +
          NA.renderAuthorHeader(author) +
          '<div class="card-content">' + (sections.join("") || '<em class="muted">Leere Mute-Liste</em>') + "</div>" +
          renderEventMeta(event) +
        "</div>";
    },

    // Kind 10002: Relay List (NIP-65)
    10002: function (event) {
      var author = NA.getAuthorInfo(event.pubkey);
      var rTags = NA.getTags(event, "r");
      var rows = rTags.map(function (tag) {
        var url = tag[1] || "";
        var marker = tag[2] || "";
        var label = marker === "read" ? "📖 read" : marker === "write" ? "✍️ write" : "📖✍️ read+write";
        return '<div class="relay-entry"><code>' + NA.escapeHtml(url) + "</code><small>" + label + "</small></div>";
      }).join("");
      return '' +
        '<div class="event-card kind-10002">' +
          NA.renderAuthorHeader(author) +
          '<p class="card-content">📡 <strong>Relay-Liste (' + rTags.length + "):</strong></p>" +
          '<div class="relay-list">' + (rows || '<em class="muted">Keine Relays</em>') + "</div>" +
          renderEventMeta(event) +
        "</div>";
    },

    // Kind 30023: Long-form Content (NIP-23)
    30023: function (event) {
      var author = NA.getAuthorInfo(event.pubkey);
      var dTag = NA.getTagValue(event, "d") || "";
      var title = NA.getTagValue(event, "title") || "Ohne Titel";
      var summary = NA.getTagValue(event, "summary");
      var image = NA.getTagValue(event, "image");
      var publishedAt = NA.getTagValue(event, "published_at");
      var topics = NA.getTagValues(event, "t");
      var pubDate = publishedAt ? NA.formatTimestamp(Number(publishedAt)) : NA.formatTimestamp(event.created_at);
      var allImages = NA.extractImageUrls(event).filter(function (u) { return u !== image; });
      var imetaMap = NA.buildImetaMap(event);
      var body = renderMarkdown(event.content || "");
      var topicChips = topics.length ? '<div class="chip-row">' + topics.map(function (t) { return '<span class="chip">#' + NA.escapeHtml(t) + "</span>"; }).join(" ") + "</div>" : "";
      return '' +
        '<div class="event-card kind-30023 article-card">' +
          NA.renderAuthorHeader(author) +
          (image ? '<img src="' + NA.escapeHtml(image) + '" class="article-cover" alt="" loading="lazy" onerror="NA._imgFallback(this, ' + JSON.stringify((imetaMap[image] && imetaMap[image].fallback) || []) + ')">' : "") +
          '<h3 class="article-title">' + NA.escapeHtml(title) + "</h3>" +
          (dTag ? '<div class="muted article-d">📄 d: <code>' + NA.escapeHtml(dTag) + "</code></div>" : "") +
          (summary ? '<p class="article-summary">' + NA.escapeHtml(summary) + "</p>" : "") +
          '<div class="article-body">' + body + "</div>" +
          NA.renderImageGallery(allImages, imetaMap) +
          NA.renderResources(event) +
          topicChips +
          '<div class="card-meta"><span>📅 Veröffentlicht: ' + pubDate + "</span></div>" +
          renderEventMeta(event) +
        "</div>";
    },

    // Kind 1984: Reporting (NIP-56)
    1984: function (event) {
      var author = NA.getAuthorInfo(event.pubkey);
      var pTag = NA.getTags(event, "p")[0];
      var eTag = NA.getTags(event, "e")[0];
      var reportType = (pTag && pTag[2]) || (eTag && eTag[2]) || event.content || "";
      return '' +
        '<div class="event-card kind-1984">' +
          NA.renderAuthorHeader(author) +
          '<div class="card-content">🚩 <strong>Meldung:</strong> ' + NA.escapeHtml(String(reportType)) + "</div>" +
          renderEventMeta(event) +
        "</div>";
    }
  };

  // ============================================================
  // FALLBACK (unbekannte Kinds)
  // ============================================================

  function renderFallback(event) {
    var kind = Number(event.kind);
    var author = NA.getAuthorInfo(event.pubkey);
    var tagPreview = (event.tags || []).slice(0, 6).map(function (t) {
      var parts = t.map(function (x) {
        return (typeof x === "string" && x.length > 40) ? x.slice(0, 40) + "…" : String(x);
      });
      return '<code class="tag-code">[' + NA.escapeHtml(parts.join(", ")) + "]</code>";
    }).join(" ");
    return '' +
      '<div class="event-card kind-fallback" data-kind="' + kind + '">' +
        NA.renderAuthorHeader(author, '<span class="kind-badge">Kind ' + kind + "</span>") +
        renderContent(event) +
        renderMediaSection(event) +
        (tagPreview ? '<div class="tag-preview">' + tagPreview + "</div>" : "") +
        renderEventMeta(event) +
      "</div>";
  }

  // ============================================================
  // DISPATCH
  // ============================================================

  NA.renderEventByKind = function (event) {
    var kind = Number(event.kind);
    var fn = renderers[kind] || renderFallback;
    return fn(event);
  };

})(window.NA);
