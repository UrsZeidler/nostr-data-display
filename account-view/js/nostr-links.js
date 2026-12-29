// ============================================================
// NIP-21 / NIP-27 – nostr: Links im Content parsen und rendern
// ============================================================

window.NA = window.NA || {};

(function (NA) {
  "use strict";

  var NOSTR_URI_REGEX = /nostr:(npub1|note1|nevent1|nprofile1|naddr1)[a-z0-9]+/gi;

  /**
   * Wandelt nostr:-URIs (NIP-21) in anklickbare, gekürzte Links um.
   */
  NA.renderNostrLinks = function (text) {
    if (!text) return "";
    return text.replace(NOSTR_URI_REGEX, function (match) {
      var label;
      if (match.indexOf("nostr:npub1") === 0) label = "👤 " + NA.shortHex(match.slice(7));
      else if (match.indexOf("nostr:nprofile1") === 0) label = "👤 " + NA.shortHex(match.slice(12));
      else if (match.indexOf("nostr:naddr1") === 0) label = "📄 " + NA.shortHex(match.slice(10));
      else label = "📝 " + NA.shortHex(match.slice(8));
      return '<a href="https://nostr.band/' + NA.escapeHtml(match.slice(6)) + '" target="_blank" rel="noopener noreferrer" class="nostr-link">' + label + "</a>";
    });
  };

  /**
   * Ersetzt NIP-08 #[index] Mentions durch die entsprechenden p/e-Tags.
   */
  NA.resolveLegacyMentions = function (content, tags) {
    if (!content || content.indexOf("#[") === -1) return content;
    return content.replace(/#\[(\d+)\]/g, function (full, idx) {
      var i = parseInt(idx, 10);
      var tag = (tags || [])[i];
      if (!tag) return full;
      if (tag[0] === "p") return "@" + NA.shortHex(tag[1]);
      if (tag[0] === "e") return "↳ " + NA.shortHex(tag[1]);
      return full;
    });
  };

})(window.NA);
