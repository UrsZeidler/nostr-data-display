// ============================================================
// EVENT-VIEW – Einzelne Nostr-Events anzeigen, Ressourcen prüfen,
// Daten extrahieren (Tag-Listen, IDs, nevent …)
// Nutzt window.NA aus ../account-view/js/* (helpers, kinds, images, renderers)
// ============================================================

window.NA = window.NA || {};

(function (NA) {
  "use strict";

  var allEvents = [];
  var eventsByKind = {};
  var eventSourceFiles = new Map(); // id → Set(filename)
  var copyStore = new Map();         // copy-id → Text
  var copyIdCounter = 0;

  // ============================================================
  // COPY-SYSTEM (robust gegen Sonderzeichen via Store statt Inline-Attribut)
  // ============================================================

  NA.makeCopyButton = function (text, label) {
    var id = "copy-" + copyIdCounter++;
    copyStore.set(id, String(text));
    return '<button class="copy-btn" data-copy-id="' + id + '" type="button">' + (label || "📋 kopieren") + "</button>";
  };

  document.addEventListener("click", function (e) {
    var btn = e.target.closest(".copy-btn");
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    var id = btn.getAttribute("data-copy-id");
    var text = copyStore.get(id);
    if (text == null) return;

    var done = function (ok) {
      var orig = btn.dataset.origLabel || btn.textContent;
      btn.dataset.origLabel = orig;
      btn.textContent = ok ? "✅ kopiert" : "❌ Fehler";
      btn.classList.toggle("copy-ok", ok);
      setTimeout(function () {
        btn.textContent = orig;
        btn.classList.remove("copy-ok");
      }, 1200);
    };

    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { done(true); }).catch(function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  });

  function fallbackCopy(text, done) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      done(true);
    } catch (e) { done(false); }
  }

  // ============================================================
  // DATEI-LADEN
  // ============================================================

  function readFile(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error); };
      r.readAsText(file);
    });
  }

  function isNostrEvent(obj) {
    return obj && typeof obj === "object"
      && typeof obj.id === "string"
      && typeof obj.pubkey === "string"
      && typeof obj.kind === "number"
      && typeof obj.created_at === "number"
      && typeof obj.content === "string"
      && Array.isArray(obj.tags);
  }

  function rememberSourceFile(event, filename) {
    if (!event || !event.id || !filename) return;
    if (!eventSourceFiles.has(event.id)) eventSourceFiles.set(event.id, new Set());
    eventSourceFiles.get(event.id).add(filename);
  }

  NA.handleFiles = async function (fileList) {
    var files = Array.from(fileList || []);
    if (!files.length) return;

    eventSourceFiles.clear();
    copyStore.clear();
    copyIdCounter = 0;

    var parsed = [];
    var invalid = 0;

    for (var i = 0; i < files.length; i++) {
      var file = files[i];
      try {
        var text = await readFile(file);
        var data = JSON.parse(text);
        if (Array.isArray(data)) {
          data.forEach(function (ev) {
            if (isNostrEvent(ev)) { parsed.push(ev); rememberSourceFile(ev, file.name); }
            else invalid++;
          });
        } else if (isNostrEvent(data)) {
          parsed.push(data);
          rememberSourceFile(data, file.name);
        } else {
          invalid++;
        }
      } catch (e) {
        invalid++;
        console.error("Fehler beim Lesen von", file.name, e);
      }
    }

    allEvents = parsed;
    eventsByKind = groupByKind(allEvents);

    var pubkeys = Array.from(new Set(allEvents.map(function (e) { return e.pubkey; }).filter(Boolean)));
    document.getElementById("eventsCount").textContent = allEvents.length;
    document.getElementById("collectedKeysCount").textContent = pubkeys.length;
    document.getElementById("invalidCount").textContent = invalid;

    // Autoren-Profile laden (kind 0), damit Namen/Avatare angezeigt werden
    if (pubkeys.length && NA.fetchProfiles) {
      NA.fetchProfiles(pubkeys).then(function () { renderAll(); });
    }
    renderAll();
  };

  function groupByKind(events) {
    var g = {};
    events.forEach(function (ev) { var k = String(ev.kind); (g[k] = g[k] || []).push(ev); });
    return g;
  }

  // ============================================================
  // RENDER PIPELINE
  // ============================================================

  function renderAll() {
    renderOverview();
    renderEvents();
    runUrlChecks();
  }

  function renderOverview() {
    var container = document.getElementById("kindCountContainer");
    container.innerHTML = "";
    var kinds = Object.keys(eventsByKind).sort(function (a, b) { return Number(a) - Number(b); });
    kinds.forEach(function (kind) {
      var div = document.createElement("a");
      div.href = "#kind-section-" + kind;
      div.className = "kind-stat-card";
      div.innerHTML =
        '<span class="kind-icon">' + NA.getKindIcon(kind) + "</span>" +
        '<span class="kind-count">' + eventsByKind[kind].length + "</span>" +
        '<span class="kind-label">kind ' + NA.escapeHtml(kind) + "</span>" +
        '<span class="kind-name">' + NA.escapeHtml(NA.getKindName(kind)) + "</span>";
      container.appendChild(div);
    });
  }

  function renderEvents() {
    var container = document.getElementById("events-container");
    container.innerHTML = "";
    var kinds = Object.keys(eventsByKind).sort(function (a, b) { return Number(a) - Number(b); });
    if (!kinds.length) {
      container.innerHTML = '<div class="placeholder">Keine Events geladen.</div>';
      return;
    }
    kinds.forEach(function (kind) {
      var sorted = eventsByKind[kind].slice().sort(function (a, b) { return b.created_at - a.created_at; });
      var header = document.createElement("div");
      header.className = "kind-section-header";
      header.id = "kind-section-" + kind;
      header.innerHTML =
        '<span class="kind-icon">' + NA.getKindIcon(kind) + "</span>" +
        "<h3>Kind " + NA.escapeHtml(kind) + " – " + NA.escapeHtml(NA.getKindName(kind)) + ' <span class="event-count">(' + sorted.length + ")</span></h3>";
      container.appendChild(header);

      var grid = document.createElement("div");
      grid.className = "event-grid";
      sorted.forEach(function (ev) {
        var wrapper = document.createElement("div");
        wrapper.innerHTML = renderEventCard(ev);
        grid.appendChild(wrapper.firstElementChild);
      });
      container.appendChild(grid);
    });
  }

  // ============================================================
  // EVENT-KARTE: NA-Renderer + Inspektor-Blöcke
  // ============================================================

  function renderEventCard(event) {
    var kind = Number(event.kind);
    var body = NA.renderEventByKind(event); // kind-spezifischer Renderer aus account-view
    return '<div class="ev-wrap">' +
      body +
      '<div class="ev-inspector">' +
        renderIdentifierBlock(event) +
        renderUrlChecks(event) +
        renderTagGroups(event) +
        renderTagsBlock(event) +
        renderMetaBlock(event) +
        renderRawJson(event) +
      "</div></div>";
  }

  // ============================================================
  // URL-CHECK – Erreichbarkeit aller im Event referenzierten URLs
  // (content-Links, url/r Tags, imeta url/thumb/image/fallback)
  // ============================================================

  function extractAllUrls(event) {
    var urls = new Set();
    var re = /https?:\/\/[^\s<>"']+/gi;
    var m;
    var content = event.content || "";
    while ((m = re.exec(content)) !== null) urls.add(m[0].replace(/[),.;!?]+$/, ""));
    NA.getTagValues(event, "url").forEach(function (u) { if (/^https?:\/\//i.test(u)) urls.add(u); });
    NA.getTagValues(event, "r").forEach(function (u) { if (/^https?:\/\//i.test(u)) urls.add(u); });
    NA.parseImetaTags(event).forEach(function (im) {
      ["url", "thumb", "image"].forEach(function (k) { if (im[k] && /^https?:\/\//i.test(im[k])) urls.add(im[k]); });
      (im.fallback || []).forEach(function (f) { if (/^https?:\/\//i.test(f)) urls.add(f); });
    });
    return Array.from(urls);
  }

  function renderUrlChecks(event) {
    var urls = extractAllUrls(event);
    if (!urls.length) return "";
    var rows = urls.map(function (u) {
      return '<div class="url-check" data-url="' + NA.escapeHtml(u) + '">' +
        '<span class="url-check-badge url-pending">⏳ prüfe…</span> ' +
        '<a href="' + NA.escapeHtml(u) + '" target="_blank" rel="noopener noreferrer" class="url-check-link">' + NA.escapeHtml(u) + "</a> " +
        NA.makeCopyButton(u, "📋") +
        "</div>";
    }).join("");
    return '<details class="url-checks-details" open><summary>🌐 URL-Check (' + urls.length + ")</summary>" +
      '<div class="url-checks-list">' + rows + "</div></details>";
  }

  async function checkUrlExists(url) {
    if (!url) return { status: "error", message: "keine URL" };
    try {
      var r = await fetch(url, { method: "HEAD", mode: "cors", cache: "no-store", redirect: "follow" });
      if (r.ok) return { status: "ok", code: r.status };
      if (r.status === 404 || r.status === 410) return { status: "notfound", code: r.status };
      if (r.status === 405) {
        try {
          var g = await fetch(url, { method: "GET", mode: "cors", cache: "no-store", redirect: "follow", headers: { "Range": "bytes=0-0" } });
          if (g.ok) return { status: "ok", code: g.status };
          if (g.status === 404 || g.status === 410) return { status: "notfound", code: g.status };
          return { status: "error", code: g.status };
        } catch (e) { return { status: "error", code: r.status }; }
      }
      return { status: "error", code: r.status };
    } catch (e) { /* CORS oder Netzwerkfehler -> no-cors Fallback */ }
    try {
      await fetch(url, { method: "HEAD", mode: "no-cors", cache: "no-store" });
      return { status: "unverified" };
    } catch (e) {
      return { status: "error", message: e.message };
    }
  }

  function updateUrlCheckBadge(container, result) {
    var badge = container.querySelector(".url-check-badge");
    if (!badge) return;
    badge.classList.remove("url-pending", "url-ok", "url-notfound", "url-error", "url-unverified");
    switch (result.status) {
      case "ok": badge.textContent = "✅ erreichbar" + (result.code ? " (HTTP " + result.code + ")" : ""); badge.classList.add("url-ok"); break;
      case "notfound": badge.textContent = "❌ nicht gefunden (HTTP " + result.code + ")"; badge.classList.add("url-notfound"); break;
      case "unverified": badge.textContent = "⚠️ erreichbar (Status via CORS verborgen)"; badge.classList.add("url-unverified"); break;
      default: badge.textContent = "⚠️ Prüfung fehlgeschlagen" + (result.message ? ": " + result.message : ""); badge.classList.add("url-error");
    }
  }

  async function runUrlChecks() {
    var containers = Array.from(document.querySelectorAll(".url-check"));
    if (!containers.length) return;
    var concurrency = 5;
    var index = 0;
    async function worker() {
      while (index < containers.length) {
        var el = containers[index++];
        var url = el.getAttribute("data-url");
        if (!url) continue;
        var result = await checkUrlExists(url);
        updateUrlCheckBadge(el, result);
      }
    }
    await Promise.all(Array.from({ length: concurrency }, worker));
  }

  // ============================================================
  // IDENTIFIER-BLOCK (replaceable / addressable, d-Tag, a-Koordinate)
  // ============================================================

  function renderIdentifierBlock(event) {
    var kind = Number(event.kind);
    var d = NA.getTagValue(event, "d");
    var isAddr = NA.isAddressableKind(kind);
    var isRepl = NA.isReplaceableKind(kind);
    if (!isAddr && !isRepl) return "";

    var rows = [];
    if (isAddr) {
      var aCoord = kind + ":" + event.pubkey + ":" + (d || "");
      rows.push('<div class="meta-row"><span class="meta-label">Kategorie:</span> <span class="badge badge-addressable">Addressable (NIP-01)</span></div>');
      rows.push('<div class="meta-row"><span class="meta-label">d-Tag:</span> <code>' + NA.escapeHtml(d || "") + "</code> " + NA.makeCopyButton(d || "") + "</div>");
      rows.push('<div class="meta-row"><span class="meta-label">a-Koordinate:</span> <code>' + NA.escapeHtml(aCoord) + "</code> " + NA.makeCopyButton(aCoord) + "</div>");
    } else {
      rows.push('<div class="meta-row"><span class="meta-label">Kategorie:</span> <span class="badge badge-replaceable">Replaceable (NIP-01)</span></div>');
    }
    return '<div class="identifier-block">' + rows.join("") + "</div>";
  }

  // ============================================================
  // TAG-GRUPPEN (kommasepariert pro Tag-Typ, je mit Kopier-Button)
  // ============================================================

  function renderTagGroups(event) {
    var tagTypes = new Map();
    (event.tags || []).forEach(function (tag) {
      if (!Array.isArray(tag)) return;
      var name = tag[0];
      if (typeof name !== "string" || name === "" || name === "imeta") return;
      var val = tag[1];
      if (val === undefined || val === null) return;
      if (!tagTypes.has(name)) tagTypes.set(name, []);
      var s = String(val);
      if (tagTypes.get(name).indexOf(s) === -1) tagTypes.get(name).push(s);
    });

    var entries = Array.from(tagTypes.entries()).filter(function (e) { return e[1].length > 0; })
      .sort(function (a, b) { return a[0].localeCompare(b[0]); });
    if (!entries.length) return "";

    var allText = entries.map(function (e) { return "[" + e[0] + "] " + e[1].join(", "); }).join("\n");
    var rows = entries.map(function (e) {
      var joined = e[1].join(", ");
      return '<div class="tag-group-row">' +
        '<div class="tag-group-header"><code class="tag-group-name">[' + NA.escapeHtml(e[0]) + "]</code>" +
        '<span class="tag-group-count">' + e[1].length + "</span>" +
        NA.makeCopyButton(joined) + "</div>" +
        '<div class="tag-group-values">' + NA.escapeHtml(joined) + "</div></div>";
    }).join("");

    return '<details class="tag-groups-details" open><summary>🏷️ Tag-Listen (kommasepariert pro Tag-Typ)</summary>' +
      '<div class="tag-groups-toolbar">' + NA.makeCopyButton(allText, "📋 alle Tag-Listen kopieren") + "</div>" +
      '<div class="tag-groups-list">' + rows + "</div></details>";
  }

  // ============================================================
  // ROHE TAGS
  // ============================================================

  function renderTagsBlock(event) {
    var tags = event.tags || [];
    if (!tags.length) return "";
    var tagsJson = JSON.stringify(tags);
    var rows = tags.map(function (t, i) {
      return '<div class="tag-row"><span class="tag-index">#' + i + "</span> <code>" + NA.escapeHtml(JSON.stringify(t)) + "</code></div>";
    }).join("");
    return '<details class="tags-details"><summary>🧾 Alle Tags roh (' + tags.length + ")</summary>" +
      '<div class="tags-toolbar">' + NA.makeCopyButton(tagsJson, "📋 Tags als JSON kopieren") + "</div>" +
      '<div class="tags-list">' + rows + "</div></details>";
  }

  // ============================================================
  // META-BLOCK (id, pubkey, kind, created_at, sig, nevent — je kopierbar)
  // ============================================================

  function renderMetaBlock(event) {
    var nevent = "";
    try {
      if (window.NostrTools && window.NostrTools.nip19 && window.NostrTools.nip19.neventEncode) {
        nevent = window.NostrTools.nip19.neventEncode({ author: event.pubkey, id: event.id, kind: event.kind });
      }
    } catch (e) { /* noop */ }
    var sourceFiles = eventSourceFiles.get(event.id);
    var fileLine = sourceFiles && sourceFiles.size
      ? Array.from(sourceFiles).map(function (f) { return '<span class="file-chip" title="' + NA.escapeHtml(f) + '">📄 ' + NA.escapeHtml(f) + "</span>"; }).join(" ")
      : '<em class="muted">unbekannte Quelle</em>';

    function metaRow(label, code, extra) {
      return '<div class="meta-row"><span class="meta-label">' + NA.escapeHtml(label) + ":</span> " +
        '<code class="meta-code">' + NA.escapeHtml(code) + "</code>" + (extra || "") + "</div>";
    }
    function metaRowCopy(label, code, copyText, extra) {
      return '<div class="meta-row"><span class="meta-label">' + NA.escapeHtml(label) + ":</span> " +
        '<code class="meta-code">' + NA.escapeHtml(code) + "</code> " +
        NA.makeCopyButton(copyText) + (extra || "") + "</div>";
    }

    return '<div class="event-meta-block">' +
      '<div class="meta-row"><span class="meta-label">Datei:</span> ' + fileLine + "</div>" +
      metaRowCopy("id", event.id, event.id) +
      metaRowCopy("pubkey", event.pubkey, event.pubkey) +
      metaRow("kind", String(event.kind), " " + NA.escapeHtml(NA.getKindName(event.kind))) +
      metaRow("created_at", String(event.created_at), " <small>(" + NA.escapeHtml(NA.formatTimestamp(event.created_at)) + ")</small>") +
      '<div class="meta-row"><span class="meta-label">tags:</span> ' + (event.tags || []).length + ' | <span class="meta-label">content:</span> ' + (event.content || "").length + " Zeichen</div>" +
      (event.sig ? metaRow("sig", event.sig) : "") +
      (nevent ? metaRowCopy("nevent", nevent, "nostr:" + nevent) : "") +
      "</div>";
  }

  // ============================================================
  // ROHDATEN (JSON) mit Kopier-Button
  // ============================================================

  function renderRawJson(event) {
    var json = JSON.stringify(event, null, 2);
    return '<details class="raw-event-details"><summary>📄 Rohdaten (JSON)</summary>' +
      '<div class="tags-toolbar">' + NA.makeCopyButton(json, "📋 komplettes JSON kopieren") + "</div>" +
      "<pre>" + NA.escapeHtml(json) + "</pre></details>";
  }

  // ============================================================
  // BOOTSTRAP
  // ============================================================

  document.addEventListener("DOMContentLoaded", function () {
    var input = document.getElementById("jsonFileInput");
    input.addEventListener("change", function (e) {
      NA.handleFiles(e.target.files);
      input.value = "";
    });
  });

})(window.NA);
