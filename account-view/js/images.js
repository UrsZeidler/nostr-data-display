// ============================================================
// IMAGES – NIP-92 imeta, Bild-Extraktion & Galerie-Rendering
// ============================================================

window.NA = window.NA || {};

(function (NA) {
  "use strict";

  var IMAGE_EXT_REGEX = /\.(jpe?g|png|gif|webp|avif|bmp|svg)(\?[^\s<>"']*)?$/i;
  var IMAGE_HOST_REGEX = /^https?:\/\/(?:[^/]*\.)?(?:nostr\.build|imgur\.com|i\.ibb\.co|media\.tenor\.com|pbs\.twimg\.com)\//i;
  var URL_REGEX = /https?:\/\/[^\s<>"']+/gi;

  NA.isImageUrl = function (url) {
    if (!url || typeof url !== "string") return false;
    var cleaned = url.replace(/[),.;!?]+$/, "");
    return IMAGE_EXT_REGEX.test(cleaned) || IMAGE_HOST_REGEX.test(cleaned);
  };

  /**
   * Sammelt Bild-URLs aus einem Event (NIP-92 imeta, image/thumb/url/r Tags, Content).
   */
  NA.extractImageUrls = function (event) {
    var urls = new Set();

    NA.getTagValues(event, "image").forEach(function (u) { if (u) urls.add(u); });
    NA.getTagValues(event, "thumb").forEach(function (u) { if (u) urls.add(u); });

    // NIP-92 imeta
    NA.getTags(event, "imeta").forEach(function (tag) {
      for (var i = 1; i < tag.length; i++) {
        var part = tag[i];
        if (typeof part === "string" && part.indexOf("url ") === 0) {
          var u = part.slice(4).trim();
          if (u) urls.add(u);
        }
      }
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

  NA.renderImageGallery = function (urls) {
    if (!urls || urls.length === 0) return "";
    var imgs = urls.map(function (url) {
      return '' +
        '<a href="' + NA.escapeHtml(url) + '" target="_blank" rel="noopener noreferrer" class="event-image-link">' +
          '<img src="' + NA.escapeHtml(url) + '" alt="" loading="lazy" class="event-image" ' +
               'onerror="this.closest(\'.event-image-link\').style.display=\'none\'">' +
        "</a>";
    }).join("");
    return '<div class="event-image-gallery">' + imgs + "</div>";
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

  /**
   * Extrahiert Video-URLs (url/r Tags + imeta mit video/* MIME).
   */
  NA.extractVideoUrls = function (event) {
    var urls = new Set();
    NA.getTagValues(event, "url").forEach(function (u) { if (u) urls.add(u); });
    NA.getTagValues(event, "r").forEach(function (u) { if (u) urls.add(u); });

    NA.getTags(event, "imeta").forEach(function (tag) {
      var url = null, mime = null;
      for (var i = 1; i < tag.length; i++) {
        var part = tag[i];
        if (typeof part !== "string") continue;
        if (part.indexOf("url ") === 0) url = part.slice(4).trim();
        if (part.indexOf("m ") === 0) mime = part.slice(2).trim();
      }
      if (url && mime && mime.indexOf("video/") === 0) urls.add(url);
    });

    var videoExt = /\.(mp4|webm|mov|m3u8)(\?[^\s<>"']*)?$/i;
    var mimes = NA.getTagValues(event, "m");
    var hasVideoMime = mimes.some(function (m) { return m.indexOf("video/") === 0; });
    return Array.from(urls).filter(function (u) {
      return videoExt.test(u.replace(/[),.;!?]+$/, "")) || hasVideoMime;
    });
  };

})(window.NA);
