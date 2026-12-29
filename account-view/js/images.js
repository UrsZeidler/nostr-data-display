// ============================================================
// IMAGES – NIP-92 imeta, Bild-Extraktion & Galerie-Rendering
// ============================================================

import { escapeHtml, getTags, getTagValues } from "./helpers.js";

const IMAGE_EXT_REGEX = /\.(jpe?g|png|gif|webp|avif|bmp|svg)(\?[^\s<>"']*)?$/i;
const IMAGE_HOST_REGEX = /^https?:\/\/(?:[^/]*\.)?(?:nostr\.build|imgur\.com|i\.ibb\.co|media\.tenor\.com|pbs\.twimg\.com)\//i;
const URL_REGEX = /https?:\/\/[^\s<>"']+/gi;

export function isImageUrl(url) {
  if (!url || typeof url !== "string") return false;
  const cleaned = url.replace(/[),.;!?]+$/, "");
  return IMAGE_EXT_REGEX.test(cleaned) || IMAGE_HOST_REGEX.test(cleaned);
}

/**
 * Sammelt Bild-URLs aus einem Event:
 * - image / thumb Tags
 * - imeta Tags (NIP-92): ["imeta", "url <url>", "m <mime>", "blurhash <…>", "dim <WxH>", …]
 * - url / r Tags, falls Bild
 * - URLs im Content
 */
export function extractImageUrls(event) {
  const urls = new Set();

  getTagValues(event, "image").forEach((u) => u && urls.add(u));
  getTagValues(event, "thumb").forEach((u) => u && urls.add(u));

  // NIP-92 imeta
  getTags(event, "imeta").forEach((tag) => {
    for (const part of tag.slice(1)) {
      if (typeof part === "string" && part.startsWith("url ")) {
        const u = part.slice(4).trim();
        if (u) urls.add(u);
      }
    }
  });

  getTagValues(event, "url").forEach((u) => { if (isImageUrl(u)) urls.add(u); });
  getTagValues(event, "r").forEach((u) => { if (isImageUrl(u)) urls.add(u); });

  const content = event.content || "";
  const matches = content.match(URL_REGEX) || [];
  for (const u of matches) {
    const cleaned = u.replace(/[),.;!?]+$/, "");
    if (isImageUrl(cleaned)) urls.add(cleaned);
  }

  return Array.from(urls);
}

/** Rendert eine Bild-Galerie als HTML. */
export function renderImageGallery(urls) {
  if (!urls || urls.length === 0) return "";
  const imgs = urls
    .map(
      (url) => `
      <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="event-image-link">
        <img src="${escapeHtml(url)}" alt="" loading="lazy" class="event-image"
             onerror="this.closest('.event-image-link').style.display='none'">
      </a>`
    )
    .join("");
  return `<div class="event-image-gallery">${imgs}</div>`;
}

/** Entfernt Bild-URLs aus dem Text (damit sie nicht doppelt erscheinen). */
export function stripImageUrlsFromText(text) {
  if (!text) return text;
  return text
    .replace(URL_REGEX, (u) => {
      const cleaned = u.replace(/[),.;!?]+$/, "");
      return isImageUrl(cleaned) ? "" : u;
    })
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Extrahiert Video-URLs (NIP-71/kind 21/22 oder url-Tag mit video-MIME).
 */
export function extractVideoUrls(event) {
  const urls = new Set();
  getTagValues(event, "url").forEach((u) => u && urls.add(u));
  getTagValues(event, "r").forEach((u) => u && urls.add(u));

  // imeta mit video/* MIME
  getTags(event, "imeta").forEach((tag) => {
    let url = null, mime = null;
    for (const part of tag.slice(1)) {
      if (typeof part !== "string") continue;
      if (part.startsWith("url ")) url = part.slice(4).trim();
      if (part.startsWith("m ")) mime = part.slice(2).trim();
    }
    if (url && mime && mime.startsWith("video/")) urls.add(url);
  });

  return Array.from(urls).filter((u) => /\.(mp4|webm|mov|m3u8)(\?[^\s<>"']*)?$/i.test(u.replace(/[),.;!?]+$/, "")) || getTagValues(event, "m").some((m) => m.startsWith("video/")));
}
