// ============================================================
// RENDERERS – Kind-spezifische Render-Funktionen
// ============================================================

import {
  escapeHtml,
  formatTimestamp,
  shortHex,
  getTags,
  getTagValue,
  getTagValues,
  getThreadMarkers,
  getCommentKinds,
  neventLink,
} from "./helpers.js";
import { renderNostrLinks, resolveLegacyMentions } from "./nostr-links.js";
import { getAuthorInfo, renderAuthorHeader } from "./profiles.js";
import { extractImageUrls, renderImageGallery, stripImageUrlsFromText, extractVideoUrls, isImageUrl } from "./images.js";
import { getKindName } from "./kinds.js";

// ============================================================
// SHARED SUB-RENDERERS
// ============================================================

function renderEventMeta(event) {
  const note = neventLink(event);
  return `
    <div class="card-meta">
      <span title="Event-ID">🆔 ${shortHex(event.id, 10, 6)}</span>
      <span>🕐 ${formatTimestamp(event.created_at)}</span>
      ${note ? `<span>🔗 ${note}</span>` : ""}
    </div>`;
}

function renderContent(event, { parseLinks = true, stripImages = true } = {}) {
  let text = event.content || "";
  if (stripImages) {
    const imgs = extractImageUrls(event);
    if (imgs.length) text = stripImageUrlsFromText(text);
  }
  if (!text.trim()) return "";
  text = resolveLegacyMentions(text, event.tags);
  const escaped = escapeHtml(text);
  const html = parseLinks ? renderNostrLinks(escaped) : escaped;
  return `<div class="card-content text-wrap">${html.replace(/\n/g, "<br>")}</div>`;
}

function renderThreadContext(event) {
  const t = getThreadMarkers(event);
  const parts = [];
  if (t.root) parts.push(`🧵 Root: <code>${shortHex(t.root)}</code>`);
  if (t.reply) parts.push(`↩ Antwort auf: <code>${shortHex(t.reply)}</code>`);
  if (t.mentions.length) parts.push(`💬 erwähnt: ${t.mentions.length} Event(s)`);
  return parts.length ? `<div class="reply-context">${parts.join(" &middot; ")}</div>` : "";
}

function renderTagChips(event, tagName, label, max = 10) {
  const vals = getTagValues(event, tagName);
  if (!vals.length) return "";
  const chips = vals
    .slice(0, max)
    .map((v) => `<span class="chip">${escapeHtml(label ? `${label}: ` : "")}${escapeHtml(v)}</span>`)
    .join("");
  const more = vals.length > max ? ` <span class="chip-more">+${vals.length - max}</span>` : "";
  return `<div class="chip-row">${chips}${more}</div>`;
}

// ============================================================
// DISPATCH
// ============================================================

export function renderEventByKind(event) {
  const kind = Number(event.kind);
  const fn = renderers[kind] || renderFallback;
  return fn(event);
}

// ============================================================
// KIND RENDERERS
// ============================================================

const renderers = {
  // --- Kind 0: Profile Metadata (NIP-01/NIP-05) ---
  0(event) {
    const author = getAuthorInfo(event.pubkey);
    let meta = {};
    try { meta = JSON.parse(event.content || "{}"); } catch { /* leer */ }
    const rows = [
      meta.name && `<div><strong>Name:</strong> ${escapeHtml(meta.name)}</div>`,
      meta.display_name && `<div><strong>Display:</strong> ${escapeHtml(meta.display_name)}</div>`,
      meta.about && `<div class="about">${escapeHtml(meta.about)}</div>`,
      meta.nip05 && `<div><strong>NIP-05:</strong> ${escapeHtml(meta.nip05)}</div>`,
      meta.lud16 && `<div><strong>⚡ Lightning:</strong> ${escapeHtml(meta.lud16)}</div>`,
      meta.website && `<div><strong>Web:</strong> <a href="${escapeHtml(meta.website)}" target="_blank" rel="noopener">${escapeHtml(meta.website)}</a></div>`,
    ].filter(Boolean).join("");
    const banner = meta.banner ? `<img src="${escapeHtml(meta.banner)}" class="profile-banner" alt="" onerror="this.style.display='none'">` : "";
    return `
      <div class="event-card kind-0">
        ${banner}
        ${renderAuthorHeader(author)}
        ${meta.picture ? renderImageGallery([meta.picture]) : ""}
        <div class="profile-fields">${rows || '<em class="muted">Keine Metadaten</em>'}</div>
        ${renderEventMeta(event)}
      </div>`;
  },

  // --- Kind 1: Short Text Note (NIP-10) ---
  1(event) {
    const author = getAuthorInfo(event.pubkey);
    const images = extractImageUrls(event);
    return `
      <div class="event-card kind-1">
        ${renderAuthorHeader(author)}
        ${renderThreadContext(event)}
        ${renderContent(event)}
        ${renderImageGallery(images)}
        ${renderTagChips(event, "t", "#")}
        ${renderTagChips(event, "p", "@", 5)}
        ${renderEventMeta(event)}
      </div>`;
  },

  // --- Kind 3: Follows (NIP-02) ---
  3(event) {
    const author = getAuthorInfo(event.pubkey);
    const pTags = getTags(event, "p");
    const count = pTags.length;
    const preview = pTags.slice(0, 12).map((tag) => {
      const pk = tag[1] || "";
      const petname = tag[3] || "";
      const info = getAuthorInfo(pk);
      return `<span class="chip follow-chip" title="${escapeHtml(pk)}">${escapeHtml(petname || info.name !== "Unbekannter Autor" ? (petname || info.name) : shortHex(pk))}</span>`;
    }).join("");
    const more = count > 12 ? `<span class="chip-more">+${count - 12} weitere</span>` : "";
    return `
      <div class="event-card kind-3">
        ${renderAuthorHeader(author)}
        <p class="follow-count">Folgt <strong>${count}</strong> Account(s)</p>
        <div class="chip-row">${preview}${more}</div>
        ${renderEventMeta(event)}
      </div>`;
  },

  // --- Kind 5: Deletion Request (NIP-09) ---
  5(event) {
    const author = getAuthorInfo(event.pubkey);
    const eIds = getTagValues(event, "e");
    const aAddrs = getTagValues(event, "a");
    const reason = event.content || "";
    return `
      <div class="event-card kind-5">
        ${renderAuthorHeader(author)}
        <div class="card-content">
          🗑️ <strong>Löschanfrage</strong>
          ${eIds.length ? `<div>${eIds.length} Event(s): ${eIds.slice(0, 3).map((id) => `<code>${shortHex(id)}</code>`).join(", ")}${eIds.length > 3 ? " …" : ""}</div>` : ""}
          ${aAddrs.length ? `<div>${aAddrs.length} adressierbare(s) Event(s)</div>` : ""}
          ${reason ? `<div class="muted">„${escapeHtml(reason)}“</div>` : ""}
        </div>
        ${renderEventMeta(event)}
      </div>`;
  },

  // --- Kind 6: Repost (NIP-18, legacy) ---
  6(event) {
    const author = getAuthorInfo(event.pubkey);
    // NIP-18: letzter e-Tag ist das repostete Event, letzter p-Tag dessen Autor
    const eTags = getTags(event, "e");
    const pTags = getTags(event, "p");
    const targetId = eTags.length ? eTags[eTags.length - 1][1] : null;
    const targetPubkey = pTags.length ? pTags[pTags.length - 1][1] : null;
    const targetKind = getTagValue(event, "k");
    return `
      <div class="event-card kind-6">
        ${renderAuthorHeader(author)}
        <div class="card-content">
          🔁 <strong>Repost</strong>
          ${targetId ? `<div>Event: <code>${shortHex(targetId)}</code></div>` : ""}
          ${targetKind ? `<div>Kind: ${escapeHtml(String(targetKind))} (${escapeHtml(getKindName(targetKind))})</div>` : ""}
          ${targetPubkey ? `<div>Autor: <code>${shortHex(targetPubkey)}</code></div>` : ""}
          ${event.content ? `<div class="muted">„${escapeHtml(event.content)}“</div>` : ""}
        </div>
        ${renderEventMeta(event)}
      </div>`;
  },

  // --- Kind 7: Reaction (NIP-25 + NIP-30) ---
  7(event) {
    const author = getAuthorInfo(event.pubkey);
    const content = event.content || "+";
    // NIP-25: letzter e-Tag = Ziel, letzter p-Tag = Ziel-Autor
    const eTags = getTags(event, "e");
    const pTags = getTags(event, "p");
    const targetId = eTags.length ? eTags[eTags.length - 1][1] : null;
    const targetPubkey = pTags.length ? pTags[pTags.length - 1][1] : null;
    const targetKind = getTagValue(event, "k");

    // NIP-30: custom emoji via emoji-Tag
    const emojiTag = getTags(event, "emoji")[0];
    let reactionDisplay;
    if (content === "+" || content === "") reactionDisplay = "👍 Like";
    else if (content === "-") reactionDisplay = "👎 Dislike";
    else if (emojiTag) {
      reactionDisplay = `<img src="${escapeHtml(emojiTag[2])}" class="custom-emoji" alt="${escapeHtml(content)}" title="${escapeHtml(content)}" onerror="this.outerHTML='${escapeHtml(content)}'"> ${escapeHtml(content)}`;
    } else reactionDisplay = escapeHtml(content);

    return `
      <div class="event-card kind-7">
        ${renderAuthorHeader(author)}
        <div class="card-content">
          <span class="reaction-emoji">${reactionDisplay}</span>
          ${targetId ? `<div>auf: <code>${shortHex(targetId)}</code>${targetKind ? ` (Kind ${escapeHtml(String(targetKind))})` : ""}</div>` : ""}
          ${targetPubkey ? `<div>von: <code>${shortHex(targetPubkey)}</code></div>` : ""}
        </div>
        ${renderEventMeta(event)}
      </div>`;
  },

  // --- Kind 16: Generic Repost (NIP-18) ---
  16(event) {
    const author = getAuthorInfo(event.pubkey);
    const kTag = getTagValue(event, "k");
    const url = getTagValue(event, "r") || getTagValue(event, "url");
    return `
      <div class="event-card kind-16">
        ${renderAuthorHeader(author)}
        <div class="card-content">
          🔁 <strong>Repost</strong>
          ${kTag ? `<div>Kind: ${escapeHtml(kTag)} (${escapeHtml(getKindName(kTag))})</div>` : ""}
          ${url ? `<div>URL: <a href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(url)}</a></div>` : ""}
          ${event.content ? `<div class="muted">„${escapeHtml(event.content)}“</div>` : ""}
        </div>
        ${renderEventMeta(event)}
      </div>`;
  },

  // --- Kind 20: Picture (NIP-68) ---
  20(event) {
    const author = getAuthorInfo(event.pubkey);
    const images = extractImageUrls(event);
    const title = getTagValue(event, "title");
    return `
      <div class="event-card kind-20">
        ${renderAuthorHeader(author)}
        ${title ? `<h4 class="card-title">${escapeHtml(title)}</h4>` : ""}
        ${renderImageGallery(images)}
        ${renderContent(event)}
        ${renderTagChips(event, "t", "#")}
        ${renderEventMeta(event)}
      </div>`;
  },

  // --- Kind 21/22: Video (NIP-71) ---
  21(event) { return renderVideo(event); },
  22(event) { return renderVideo(event); },
  23(event) { return renderVideo(event); },

  // --- Kind 40/41/42: Channels (NIP-28) ---
  40(event) {
    const author = getAuthorInfo(event.pubkey);
    let meta = {};
    try { meta = JSON.parse(event.content || "{}"); } catch { /* leer */ }
    return `
      <div class="event-card kind-40">
        ${renderAuthorHeader(author)}
        <div class="card-content">
          📢 <strong>Channel erstellt:</strong> ${escapeHtml(meta.name || "Unbenannt")}
          ${meta.about ? `<div class="muted">${escapeHtml(meta.about)}</div>` : ""}
          ${meta.picture ? renderImageGallery([meta.picture]) : ""}
        </div>
        ${renderEventMeta(event)}
      </div>`;
  },

  41(event) {
    const author = getAuthorInfo(event.pubkey);
    let meta = {};
    try { meta = JSON.parse(event.content || "{}"); } catch { /* leer */ }
    return `
      <div class="event-card kind-41">
        ${renderAuthorHeader(author)}
        ${meta.picture ? renderImageGallery([meta.picture]) : ""}
        <div class="card-content">
          📢 <strong>${escapeHtml(meta.name || "Unbenannt")}</strong>
          ${meta.about ? `<div class="muted">${escapeHtml(meta.about)}</div>` : ""}
        </div>
        ${renderEventMeta(event)}
      </div>`;
  },

  42(event) {
    const author = getAuthorInfo(event.pubkey);
    const images = extractImageUrls(event);
    // Channel root: e-Tag mit marker "root" verweist auf Channel-Erstellung (kind 40)
    const rootTag = getTags(event, "e").find((t) => t[3] === "root");
    return `
      <div class="event-card kind-42">
        ${renderAuthorHeader(author)}
        ${rootTag ? `<div class="reply-context">📢 Channel: <code>${shortHex(rootTag[1])}</code></div>` : ""}
        ${renderThreadContext(event)}
        ${renderContent(event)}
        ${renderImageGallery(images)}
        ${renderEventMeta(event)}
      </div>`;
  },

  // --- Kind 1063: File Metadata (NIP-94) ---
  1063(event) {
    const author = getAuthorInfo(event.pubkey);
    const url = getTagValue(event, "url");
    const mime = getTagValue(event, "m");
    const size = getTagValue(event, "size");
    const name = getTagValue(event, "name") || getTagValue(event, "filename") || "unbenannt";
    const isImg = (mime && mime.startsWith("image/")) || isImageUrl(url);
    return `
      <div class="event-card kind-1063">
        ${renderAuthorHeader(author)}
        <div class="card-content">
          📎 <strong>${escapeHtml(name)}</strong>
          ${mime ? `<div class="muted">Typ: ${escapeHtml(mime)}</div>` : ""}
          ${size ? `<div class="muted">Größe: ${formatBytes(Number(size))}</div>` : ""}
        </div>
        ${isImg && url ? renderImageGallery([url]) : ""}
        ${url ? `<div class="card-content"><a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="file-link">📥 Datei öffnen</a></div>` : ""}
        ${renderEventMeta(event)}
      </div>`;
  },

  // --- Kind 1111: Comment (NIP-22) ---
  1111(event) {
    const author = getAuthorInfo(event.pubkey);
    const { rootKind, parentKind } = getCommentKinds(event);
    const t = getThreadMarkers(event);
    const images = extractImageUrls(event);
    const kindInfo = parentKind
      ? `Kommentar auf Kind ${escapeHtml(parentKind)}${rootKind && rootKind !== parentKind ? ` (Root: Kind ${escapeHtml(rootKind)})` : ""}`
      : "Kommentar";
    return `
      <div class="event-card kind-1111">
        ${renderAuthorHeader(author)}
        <div class="reply-context">💬 ${kindInfo}${t.reply ? ` &middot; <code>${shortHex(t.reply)}</code>` : ""}</div>
        ${renderContent(event)}
        ${renderImageGallery(images)}
        ${renderEventMeta(event)}
      </div>`;
  },

  // --- Kind 9734/9735: Zaps (NIP-57) ---
  9734(event) {
    const author = getAuthorInfo(event.pubkey);
    const amount = getTagValue(event, "amount");
    const recipient = getTagValue(event, "p");
    const targetEvent = getTagValue(event, "e");
    const relaysList = getTagValues(event, "relays");
    const comment = event.content || "";
    return `
      <div class="event-card kind-9734">
        ${renderAuthorHeader(author)}
        <div class="card-content">
          ⚡ <strong>Zap-Anfrage:</strong> ${amount ? `${Number(amount) / 1000} sats` : "?"}
          ${recipient ? `<div>an: <code>${shortHex(recipient)}</code></div>` : ""}
          ${targetEvent ? `<div>für Event: <code>${shortHex(targetEvent)}</code></div>` : ""}
          ${relaysList.length ? `<div class="muted">Relays: ${relaysList.length}</div>` : ""}
          ${comment ? `<div class="muted">„${escapeHtml(comment)}“</div>` : ""}
        </div>
        ${renderEventMeta(event)}
      </div>`;
  },

  9735(event) {
    const author = getAuthorInfo(event.pubkey);
    const amountTag = getTagValue(event, "amount");
    const bolt11 = getTagValue(event, "bolt11");
    const recipient = getTagValue(event, "p");
    const sender = getTagValue(event, "P");
    const targetEvent = getTagValue(event, "e");
    const desc = getTagValue(event, "description");
    const preimage = getTagValue(event, "preimage");

    let amountStr = "?";
    if (amountTag) amountStr = `${Number(amountTag) / 1000} sats`;
    else if (bolt11) amountStr = `bolt11: ${shortHex(bolt11, 16, 8)}`;

    return `
      <div class="event-card kind-9735">
        ${renderAuthorHeader(author)}
        <div class="card-content">
          ⚡ <strong>Zap erhalten:</strong> ${escapeHtml(amountStr)}
          ${recipient ? `<div>Empfänger: <code>${shortHex(recipient)}</code></div>` : ""}
          ${sender ? `<div>Absender: <code>${shortHex(sender)}</code></div>` : ""}
          ${targetEvent ? `<div>Event: <code>${shortHex(targetEvent)}</code></div>` : ""}
          ${preimage ? `<div class="muted">Preimage: <code>${shortHex(preimage)}</code></div>` : ""}
          ${desc ? `<div class="muted">„${escapeHtml(desc).slice(0, 120)}“</div>` : ""}
        </div>
        ${renderEventMeta(event)}
      </div>`;
  },

  // --- Kind 10000: Mute List (NIP-51) ---
  10000(event) {
    const author = getAuthorInfo(event.pubkey);
    const sections = [];
    const pks = getTagValues(event, "p");
    const hashtags = getTagValues(event, "t");
    const words = getTagValues(event, "word");
    const eIds = getTagValues(event, "e");
    const aAddrs = getTagValues(event, "a");
    if (pks.length) sections.push(`<div><strong>👤 Nutzer (${pks.length}):</strong> ${pks.slice(0, 5).map((p) => `<code>${shortHex(p)}</code>`).join(" ")}${pks.length > 5 ? " …" : ""}</div>`);
    if (hashtags.length) sections.push(`<div><strong># Hashtags (${hashtags.length}):</strong> ${hashtags.map((h) => `<span class="chip">#${escapeHtml(h)}</span>`).join(" ")}</div>`);
    if (words.length) sections.push(`<div><strong>🚫 Wörter (${words.length}):</strong> ${words.slice(0, 8).map((w) => escapeHtml(w)).join(", ")}</div>`);
    if (eIds.length) sections.push(`<div><strong>📝 Events (${eIds.length})</strong></div>`);
    if (aAddrs.length) sections.push(`<div><strong>📄 Addressable (${aAddrs.length})</strong></div>`);
    return `
      <div class="event-card kind-10000">
        ${renderAuthorHeader(author)}
        <div class="card-content">${sections.join("") || '<em class="muted">Leere Mute-Liste</em>'}</div>
        ${renderEventMeta(event)}
      </div>`;
  },

  // --- Kind 10002: Relay List (NIP-65) ---
  10002(event) {
    const author = getAuthorInfo(event.pubkey);
    const rTags = getTags(event, "r");
    const rows = rTags.map((tag) => {
      const url = tag[1] || "";
      const marker = tag[2] || "";
      const label = marker === "read" ? "📖 read" : marker === "write" ? "✍️ write" : "📖✍️ read+write";
      return `<div class="relay-entry"><code>${escapeHtml(url)}</code><small>${label}</small></div>`;
    }).join("");
    return `
      <div class="event-card kind-10002">
        ${renderAuthorHeader(author)}
        <p class="card-content">📡 <strong>Relay-Liste (${rTags.length}):</strong></p>
        <div class="relay-list">${rows || '<em class="muted">Keine Relays</em>'}</div>
        ${renderEventMeta(event)}
      </div>`;
  },

  // --- Kind 30023: Long-form Content (NIP-23) ---
  30023(event) {
    const author = getAuthorInfo(event.pubkey);
    const dTag = getTagValue(event, "d") || "";
    const title = getTagValue(event, "title") || "Ohne Titel";
    const summary = getTagValue(event, "summary");
    const image = getTagValue(event, "image");
    const publishedAt = getTagValue(event, "published_at");
    const topics = getTagValues(event, "t");

    const pubDate = publishedAt ? formatTimestamp(Number(publishedAt)) : formatTimestamp(event.created_at);
    const allImages = extractImageUrls(event).filter((u) => u !== image);

    // NIP-23: Content ist Markdown – einfache Umsetzung (Überschriften, Fett, Kursiv, Links, Code)
    const body = renderMarkdown(event.content || "");

    return `
      <div class="event-card kind-30023 article-card">
        ${renderAuthorHeader(author)}
        ${image ? `<img src="${escapeHtml(image)}" class="article-cover" alt="" loading="lazy" onerror="this.style.display='none'">` : ""}
        <h3 class="article-title">${escapeHtml(title)}</h3>
        ${dTag ? `<div class="muted article-d">📄 d: <code>${escapeHtml(dTag)}</code></div>` : ""}
        ${summary ? `<p class="article-summary">${escapeHtml(summary)}</p>` : ""}
        <div class="article-body">${body}</div>
        ${renderImageGallery(allImages)}
        ${topics.length ? `<div class="chip-row">${topics.map((t) => `<span class="chip">#${escapeHtml(t)}</span>`).join(" ")}</div>` : ""}
        <div class="card-meta"><span>📅 Veröffentlicht: ${pubDate}</span></div>
        ${renderEventMeta(event)}
      </div>`;
  },

  // --- Kind 1984: Reporting (NIP-56) ---
  1984(event) {
    const author = getAuthorInfo(event.pubkey);
    const pTag = getTags(event, "p")[0];
    const eTag = getTags(event, "e")[0];
    const reportType = pTag?.[2] || eTag?.[2] || event.content || "";
    return `
      <div class="event-card kind-1984">
        ${renderAuthorHeader(author)}
        <div class="card-content">🚩 <strong>Meldung:</strong> ${escapeHtml(String(reportType))}</div>
        ${renderEventMeta(event)}
      </div>`;
  },
};

// ============================================================
// SHARED VIDEO RENDERER (NIP-71)
// ============================================================

function renderVideo(event) {
  const author = getAuthorInfo(event.pubkey);
  const videoUrls = extractVideoUrls(event);
  const thumb = getTagValue(event, "thumb") || getTagValue(event, "image");
  const title = getTagValue(event, "title") || "Video";
  const duration = getTagValue(event, "duration");
  return `
    <div class="event-card kind-video">
      ${renderAuthorHeader(author)}
      <h4 class="card-title">${escapeHtml(title)}</h4>
      ${videoUrls.length ? videoUrls.map((u) => `<video controls preload="metadata" class="event-video"><source src="${escapeHtml(u)}"></video>`).join("") : ""}
      ${!videoUrls.length && thumb ? `<a href="#" onclick="return false"><img src="${escapeHtml(thumb)}" class="article-cover" alt="" onerror="this.style.display='none'"></a>` : ""}
      ${duration ? `<div class="muted">⏱ ${escapeHtml(duration)}s</div>` : ""}
      ${renderContent(event)}
      ${renderEventMeta(event)}
    </div>`;
}

// ============================================================
// FALLBACK (unbekannte Kinds)
// ============================================================

function renderFallback(event) {
  const kind = Number(event.kind);
  const author = getAuthorInfo(event.pubkey);
  const images = extractImageUrls(event);
  const tagPreview = (event.tags || [])
    .slice(0, 6)
    .map((t) => `<code class="tag-code">[${escapeHtml(t.map((x) => (typeof x === "string" && x.length > 40 ? x.slice(0, 40) + "…" : String(x))).join(", "))}]</code>`)
    .join(" ");
  return `
    <div class="event-card kind-fallback" data-kind="${kind}">
      ${renderAuthorHeader(author, `<span class="kind-badge">Kind ${kind}</span>`)}
      ${renderContent(event)}
      ${renderImageGallery(images)}
      ${tagPreview ? `<div class="tag-preview">${tagPreview}</div>` : ""}
      ${renderEventMeta(event)}
    </div>`;
}

// ============================================================
// HILFSFUNKTIONEN
// ============================================================

function formatBytes(bytes) {
  if (!bytes || isNaN(bytes)) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Sehr einfacher Markdown-Renderer für NIP-23 Content.
 * Unterstützt: # Überschriften, **fett**, *kursiv*, `code`, [text](url), Zeilenumbrüche.
 */
function renderMarkdown(text) {
  if (!text) return "";
  let html = escapeHtml(text);
  // Code-Blöcke (```...```)
  html = html.replace(/```([\s\S]*?)```/g, (_, code) => `<pre class="md-code-block"><code>${code.trim()}</code></pre>`);
  // Inline code
  html = html.replace(/`([^`]+)`/g, "<code class=\"md-inline-code\">$1</code>");
  // Überschriften
  html = html.replace(/^### (.+)$/gm, "<h5>$1</h5>");
  html = html.replace(/^## (.+)$/gm, "<h4>$1</h4>");
  html = html.replace(/^# (.+)$/gm, "<h3>$1</h3>");
  // Fett & kursiv
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  // Links [text](url)
  html = html.replace(/\[([^\]]+)\]\((https?:[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  // nostr: Links
  html = renderNostrLinks(html);
  // Zeilenumbrüche
  html = html.replace(/\n/g, "<br>");
  return html;
}
