// ============================================================
// IMAGES & MEDIA – NIP-92 imeta, NIP-94 file metadata
// ============================================================

window.NA = window.NA || {};

(function (NA) {
  "use strict";

  var IMAGE_EXT_REGEX = /\.(jpe?g|png|gif|webp|avif|bmp|svg)(\?[^\s<>"']*)?$/i;
  var IMAGE_HOST_REGEX = /^https?:\/\/(?:[^/]*\.)?(?:nostr\.build|imgur\.com|i\.ibb\.co|media\.tenor\.com|pbs\.twimg\.com)\//i;
  var VIDEO_EXT_REGEX = /\.(mp4|webm|mov|m3u8|ogv)(\?[^\s<>"']*)?$/i;
  var URL_REGEX = /https?:\/\/[^\s<>"']+/gi;

  NA.isImageUrl = function (url) {
    if (!url || typeof url !== "string") return false;
    var cleaned = url.replace(/[),.;!?]+$/, "");
    return IMAGE_EXT_REGEX.test(cleaned) || IMAGE_HOST_REGEX.test(cleaned);
  };

  NA.isVideoUrl = function (url) {
    if (!url || typeof url !== "string") return false;
    var cleaned = url.replace(/[),.;!?]+$/, "");
    return VIDEO_EXT_REGEX.test(cleaned);
  };

  // ============================================================
  // NIP-92 imeta PARSER
  // ============================================================

  /**
   * Parst alle imeta-Tags eines Events in strukturierte Objekte.
   * Jedes imeta-Tag ist variadic: ["imeta", "url <url>", "m <mime>", "x <hash>", ...]
   * Rückgabe: [{ url, m, x, ox, size, dim, blurhash, alt, magnet, i, thumb, image, summary, service, fallback: [] }]
   */
  NA.parseImetaTags = function (event) {
    var results = [];
    NA.getTags(event, "imeta").forEach(function (tag) {
      var entry = { fallback: [] };
      for (var i = 1; i < tag.length; i++) {
        var part = tag[i];
        if (typeof part !== "string") continue;
        var sp = part.indexOf(" ");
        if (sp === -1) continue;
        var key = part.slice(0, sp);
        var val = part.slice(sp + 1).trim();
        if (!val) continue;
        if (key === "fallback") {
          entry.fallback.push(val);
        } else if (key === "dim") {
          entry.dim = val;
          var m = val.match(/^(\d+)x(\d+)$/);
          if (m) { entry.width = Number(m[1]); entry.height = Number(m[2]); }
        } else {
          entry[key] = val;
        }
      }
      if (entry.url) results.push(entry);
    });
    return results;
  };

  /**
   * Bestimmt den Medientyp anhand MIME oder URL-Endung.
   */
  NA.mediaType = function (url, mime) {
    if (mime) {
      if (mime.indexOf("image/") === 0) return "image";
      if (mime.indexOf("video/") === 0) return "video";
      if (mime.indexOf("audio/") === 0) return "audio";
      return "file";
    }
    if (NA.isImageUrl(url)) return "image";
    if (NA.isVideoUrl(url)) return "video";
    return "file";
  };

  NA.mediaIcon = function (type) {
    return { image: "🖼️", video: "🎬", audio: "🎵", file: "📎" }[type] || "📎";
  };

  // ============================================================
  // URL-Extraktion aus Event (Tags + Content)
  // ============================================================

  NA.extractImageUrls = function (event) {
    var urls = new Set();
    NA.getTagValues(event, "image").forEach(function (u) { if (u) urls.add(u); });
    NA.getTagValues(event, "thumb").forEach(function (u) { if (u) urls.add(u); });
    NA.parseImetaTags(event).forEach(function (im) {
      if (NA.mediaType(im.url, im.m) === "image") urls.add(im.url);
    });
    NA.getTagValues(event, "url").forEach(function (u) { if (NA.isImageUrl(u)) urls.add(u); });
    NA.getTagValues(event, "r").forEach(function (u) { if (NA.isImageUrl(u)) urls.add(u); });
    var content = event.content || "";
    var matches = content.match(URL_REGEX) || [];
    for (var j = 0; j < matches.length; j++) {
      var cleaned = matches[j].replace(/[),.;!?]+$/, "");
      if (NA.isImageUrl(cleaned)) urls.add(cleaned);
    }
    return Array.from(urls);
  };

  NA.extractVideoUrls = function (event) {
    var urls = new Set();
    NA.getTagValues(event, "url").forEach(function (u) { if (u) urls.add(u); });
    NA.getTagValues(event, "r").forEach(function (u) { if (u) urls.add(u); });
    NA.parseImetaTags(event).forEach(function (im) {
      if (NA.mediaType(im.url, im.m) === "video") urls.add(im.url);
    });
    var mimes = NA.getTagValues(event, "m");
    var hasVideoMime = mimes.some(function (m) { return m.indexOf("video/") === 0; });
    return Array.from(urls).filter(function (u) {
      return NA.isVideoUrl(u) || hasVideoMime;
    });
  };

  NA.stripImageUrlsFromText = function (text) {
    if (!text) return text;
    return text
      .replace(URL_REGEX, function (u) {
        var cleaned = u.replace(/[),.;!?]+$/, "");
        return NA.isImageUrl(cleaned) ? "" : u;
      })
      .replace(/\s{2,}/g, " ")
      .trim();
  };

  // ============================================================
  // RENDERING
  // ============================================================

  /**
   * Rendert eine Bild-Galerie. Unterstützt NIP-92 fallback-URLs:
   * wenn das Primärbild nicht lädt, werden die Fallbacks versucht.
   */
  NA.renderImageGallery = function (urls, imetaMap) {
    if (!urls || urls.length === 0) return "";
    imetaMap = imetaMap || {};
    var imgs = urls.map(function (url) {
      var im = imetaMap[url];
      var fallbacks = im && im.fallback && im.fallback.length ? im.fallback : [];
      // onerror: versuche Fallbacks, dann ausblenden
      var onerror = "NA._imgFallback(this, " + JSON.stringify(fallbacks) + ")";
      var alt = im && im.alt ? NA.escapeHtml(im.alt) : "";
      return '' +
        '<a href="' + NA.escapeHtml(url) + '" target="_blank" rel="noopener noreferrer" class="event-image-link">' +
          '<img src="' + NA.escapeHtml(url) + '" alt="' + alt + '" loading="lazy" class="event-image" onerror="' + onerror + '">' +
        "</a>";
    }).join("");
    return '<div class="event-image-gallery">' + imgs + "</div>";
  };

  /**
   * Globaler Bild-Fallback-Handler (NIP-92): versucht fallback-URLs der Reihe nach.
   */
  NA._imgFallback = function (imgEl, fallbacks) {
    if (!fallbacks || !fallbacks.length) {
      var link = imgEl.closest(".event-image-link");
      if (link) link.style.display = "none";
      else imgEl.style.display = "none";
      return;
    }
    var next = fallbacks.shift();
    imgEl.onerror = function () { NA._imgFallback(imgEl, fallbacks); };
    imgEl.src = next;
  };

  /**
   * Video-Fallback-Handler: versucht fallback-URLs im <source>-Element.
   */
  NA._videoFallback = function (sourceEl, fallbacks) {
    if (!fallbacks || !fallbacks.length) return;
    var video = sourceEl.closest("video");
    if (!video) return;
    var next = fallbacks.shift();
    sourceEl.onerror = function () { NA._videoFallback(sourceEl, fallbacks); };
    sourceEl.src = next;
    video.load();
  };

  function formatBytes(bytes) {
    if (!bytes || isNaN(bytes)) return "";
    bytes = Number(bytes);
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + " MB";
    return (bytes / (1024 * 1024 * 1024)).toFixed(2) + " GB";
  }
  NA.formatBytes = formatBytes;

  /**
   * Rendert die Ressourcen-Sektion (NIP-92 imeta + NIP-94 Tags).
   * Zeigt alle Medien mit ihren Metadaten: Typ, MIME, Dimensionen, Größe,
   * SHA-256, blurhash, alt-Text, magnet, Fallbacks, Service.
   */
  NA.renderResources = function (event) {
    var imetas = NA.parseImetaTags(event);
    // Auch NIP-94 Tags (url, m, x, size, dim, ...) als Ressource erfassen
    var urlTag = NA.getTagValue(event, "url");
    var hasNip94 = urlTag && (NA.getTagValue(event, "m") || NA.getTagValue(event, "x") || NA.getTagValue(event, "size"));
    var rows = [];

    imetas.forEach(function (im) {
      rows.push(renderResourceRow(im));
    });

    if (hasNip94 && !imetas.some(function (i) { return i.url === urlTag; })) {
      rows.push(renderResourceRow({
        url: urlTag,
        m: NA.getTagValue(event, "m"),
        x: NA.getTagValue(event, "x"),
        ox: NA.getTagValue(event, "ox"),
        size: NA.getTagValue(event, "size"),
        dim: NA.getTagValue(event, "dim"),
        blurhash: NA.getTagValue(event, "blurhash"),
        alt: NA.getTagValue(event, "alt"),
        magnet: NA.getTagValue(event, "magnet"),
        i: NA.getTagValue(event, "i"),
        thumb: NA.getTagValue(event, "thumb"),
        image: NA.getTagValue(event, "image"),
        summary: NA.getTagValue(event, "summary"),
        service: NA.getTagValue(event, "service"),
        fallback: NA.getTagValues(event, "fallback")
      }));
    }

    if (!rows.length) return "";
    return '<div class="resources-section"><h4 class="resources-title">📦 Ressourcen (' + rows.length + ")</h4>" + rows.join("") + "</div>";
  };

  function renderResourceRow(im) {
    var type = NA.mediaType(im.url, im.m);
    var icon = NA.mediaIcon(type);
    var lines = [];
    lines.push('<div class="resource-row">');
    lines.push('<div class="resource-head">' + icon + ' <a href="' + NA.escapeHtml(im.url) + '" target="_blank" rel="noopener noreferrer" class="resource-url">' + NA.escapeHtml(NA.shortHex(im.url, 40, 10)) + "</a>");
    if (im.m) lines.push('<span class="resource-mime">' + NA.escapeHtml(im.m) + "</span>");
    lines.push("</div>");

    var meta = [];
    if (im.dim) meta.push("📐 " + NA.escapeHtml(im.dim));
    if (im.size) meta.push("💾 " + formatBytes(im.size));
    if (im.x) meta.push('🔒 x: <code title="' + NA.escapeHtml(im.x) + '">' + NA.shortHex(im.x, 10, 6) + "</code>");
    if (im.ox) meta.push('🔒 ox: <code title="' + NA.escapeHtml(im.ox) + '">' + NA.shortHex(im.ox, 10, 6) + "</code>");
    if (im.blurhash) meta.push('🌫️ blurhash: <code title="' + NA.escapeHtml(im.blurhash) + '">' + NA.shortHex(im.blurhash, 8, 4) + "</code>");
    if (im.magnet) meta.push('🧲 magnet: <code>' + NA.shortHex(im.magnet, 16, 8) + "</code>");
    if (im.i) meta.push("🧲 infohash: <code>" + NA.escapeHtml(im.i) + "</code>");
    if (im.service) meta.push("⚙️ service: " + NA.escapeHtml(im.service));
    if (im.thumb) meta.push('🖼️ thumb: <a href="' + NA.escapeHtml(im.thumb) + '" target="_blank" rel="noopener noreferrer">' + NA.shortHex(im.thumb, 20, 6) + "</a>");
    if (im.image && im.image !== im.url) meta.push('🖼️ preview: <a href="' + NA.escapeHtml(im.image) + '" target="_blank" rel="noopener noreferrer">' + NA.shortHex(im.image, 20, 6) + "</a>");
    if (im.summary) meta.push("📝 " + NA.escapeHtml(im.summary));
    if (im.alt) meta.push('♿ alt: <em>' + NA.escapeHtml(im.alt) + "</em>");
    if (im.fallback && im.fallback.length) {
      meta.push('🔄 fallback (' + im.fallback.length + "): " + im.fallback.map(function (f) {
        return '<a href="' + NA.escapeHtml(f) + '" target="_blank" rel="noopener noreferrer">' + NA.shortHex(f, 20, 6) + "</a>";
      }).join(" "));
    }
    if (meta.length) lines.push('<div class="resource-meta">' + meta.join(" &middot; ") + "</div>");
    lines.push("</div>");
    return lines.join("");
  }

  /**
   * Baut eine Map url → imeta-Eintrag für Fallback-Handling in der Galerie.
   */
  NA.buildImetaMap = function (event) {
    var map = {};
    NA.parseImetaTags(event).forEach(function (im) { map[im.url] = im; });
    return map;
  };

})(window.NA);
