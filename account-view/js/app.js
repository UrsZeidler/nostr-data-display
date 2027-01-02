// ============================================================
// APP – Render-Pipeline: Overview, Events, Dedup (NIP-01)
// ============================================================

window.NA = window.NA || {};

(function (NA) {
  "use strict";

  var jsonData = null;
  var eventIndex = new Map(); // id → event, für verschachtelte Repost-Auflösung

  // ============================================================
  // EVENT LOOKUP (für Repost-Referenzen)
  // ============================================================

  function buildEventIndex() {
    eventIndex.clear();
    if (!jsonData) return;
    // Rekursov durch das gesamte JSON laufen und jedes Objekt mit id / a-Koordinate indexieren
    (function walk(obj) {
      if (!obj || typeof obj !== "object") return;
      if (Array.isArray(obj)) {
        obj.forEach(walk);
        return;
      }
      if (obj.id && typeof obj.id === "string" && obj.id.length === 64 && !eventIndex.has(obj.id)) {
        eventIndex.set(obj.id, obj);
      }
      // a-Koordinate indexieren: "kind:pubkey:d-tag" → event (für addressable Reposts)
      if (obj.kind !== undefined && obj.pubkey && typeof obj.pubkey === "string") {
        var dTag = null;
        if (Array.isArray(obj.tags)) {
          for (var i = 0; i < obj.tags.length; i++) {
            if (obj.tags[i][0] === "d") { dTag = obj.tags[i][1]; break; }
          }
        }
        var aKey = obj.kind + ":" + obj.pubkey + ":" + (dTag || "");
        if (!eventIndex.has(aKey)) eventIndex.set(aKey, obj);
      }
      Object.keys(obj).forEach(function (k) { walk(obj[k]); });
    })(jsonData);
  }

  /** Sucht ein Event anhand seiner ID in den geladenen Daten. */
  NA.findEventById = function (id) {
    return eventIndex.get(id) || null;
  };

  /** Sucht ein Event anhand seiner a-Koordinate (kind:pubkey:d-tag). */
  NA.findEventByAddress = function (aCoord) {
    return eventIndex.get(aCoord) || null;
  };

  // ============================================================
  // JSON LOADING
  // ============================================================

  NA.loadJsonData = async function (file) {
    console.time("parse-json");
    var text = await file.text();
    jsonData = JSON.parse(text);
    console.timeEnd("parse-json");
    console.log("JSON geladen:", (text.length / 1048576).toFixed(1) + " MB");

    console.time("build-index");
    buildEventIndex();
    console.timeEnd("build-index");

    // Account-ID anzeigen
    updateAccountIdDisplay(jsonData.accountId);

    // Pubkeys sammeln
    var pks = NA.collectMentionedPublicKeys(jsonData);
    document.getElementById("collectedKeysCount").textContent = pks.length;
    console.log("Pubkeys gesammelt:", pks.length);

    // Erst rendern — Profile werden danach im Hintergrund geladen
    NA.renderKindOverview();
    await NA.renderEvents();

    if (pks.length && NA.fetchProfiles) {
      console.log("Profile laden…");
      NA.fetchProfiles(pks, function (done, total) {
        console.log("Profil-Batches: " + done + "/" + total);
      }).then(function (count) {
        document.getElementById("fetchedProfilesCount").textContent = count || NA.getProfileCount();
        console.log("Profile geladen:", NA.getProfileCount(), "— re-render");
        NA.renderKindOverview();
        NA.renderEvents();
      }).catch(function (err) {
        console.warn("Profil-Abfrage fehlgeschlagen:", err);
      });
    }
  };

  function updateAccountIdDisplay(accountId) {
    var el = document.getElementById("accountIdDisplay");
    if (accountId && accountId !== "null") {
      el.hidden = false;
      document.getElementById("accountPublicKey").textContent = accountId;
    } else {
      el.hidden = true;
    }
  }

  // ============================================================
  // KIND OVERVIEW
  // ============================================================

  NA.renderKindOverview = function () {
    var container = document.getElementById("kindCountContainer");
    container.innerHTML = "";
    var mode = document.getElementById("viewMode").value;

    // Überschrift der Übersicht an die Ansicht anpassen
    var heading = document.querySelector("#eventKindOverview h2");
    if (heading) heading.textContent = mode === "time" ? "Tages-Übersicht" : "Event-Kind Übersicht";

    if (mode === "time") {
      renderDayOverview(container);
    } else {
      renderKindStatOverview(container);
    }
  };

  // Übersicht nach Kind (klickbar zu #kind-section-<kind>)
  function renderKindStatOverview(container) {
    var source = getEventsForDisplay();
    var stats = {};
    Object.keys(source).forEach(function (kind) {
      var events = source[kind];
      if (!Array.isArray(events)) return;
      var filtered = NA.needsDedup(Number(kind)) ? NA.dedupeEvents(events) : events;
      stats[kind] = filtered.length;
    });

    var sorted = Object.keys(stats).sort(function (a, b) { return Number(a) - Number(b); });
    sorted.forEach(function (kind) {
      var div = document.createElement("a");
      div.href = "#kind-section-" + kind;
      div.className = "kind-stat-card";
      div.innerHTML =
        '<span class="kind-icon">' + NA.getKindIcon(kind) + "</span>" +
        '<span class="kind-count">' + stats[kind] + "</span>" +
        '<span class="kind-label">kind ' + NA.escapeHtml(kind) + "</span>" +
        '<span class="kind-name">' + NA.escapeHtml(NA.getKindName(kind)) + "</span>";
      container.appendChild(div);
    });
  }

  // Übersicht nach Tag (klickbar zu #timeline-day-<dateKey>)
  function renderDayOverview(container) {
    var source = getEventsForDisplay();
    var dayMap = new Map();
    Object.keys(source).forEach(function (kind) {
      var events = source[kind];
      if (!Array.isArray(events)) return;
      var filtered = NA.needsDedup(Number(kind)) ? NA.dedupeEvents(events) : events;
      filtered.forEach(function (ev) {
        var d = new Date(ev.created_at * 1000);
        var key = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
        if (!dayMap.has(key)) {
          dayMap.set(key, { date: d, count: 0 });
        }
        dayMap.get(key).count++;
      });
    });

    var sorted = Array.from(dayMap.entries()).sort(function (a, b) { return b[0].localeCompare(a[0]); });
    sorted.forEach(function (entry) {
      var key = entry[0];
      var info = entry[1];
      var div = document.createElement("a");
      div.href = "#timeline-day-" + key;
      div.className = "kind-stat-card day-stat-card";
      div.innerHTML =
        '<span class="kind-icon">📅</span>' +
        '<span class="kind-count">' + info.count + "</span>" +
        '<span class="kind-label">' + NA.escapeHtml(key) + "</span>" +
        '<span class="kind-name">' + NA.escapeHtml(info.date.toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "short" })) + "</span>";
      container.appendChild(div);
    });
  }

  // ============================================================
  // EVENT RENDERING (async, in Chunks — damit große JSONs nicht den Tab einfrieren)
  // ============================================================

  function getEventsForDisplay() {
    if (!jsonData) return {};
    var isUserData = document.getElementById("dataSwitch").checked;
    return isUserData ? (jsonData.userDataByKind || {}) : (jsonData.notUserDataByKind || {});
  }

  function setProgress(msg) {
    var el = document.getElementById("renderProgress");
    if (el) el.textContent = msg;
    if (msg) console.log(msg);
  }

  function yieldChunk() {
    return new Promise(function (resolve) { setTimeout(resolve, 0); });
  }

  var CHUNK_SIZE = 150;

  async function renderCardsInto(grid, events, withKindBadge, done, total) {
    for (var i = 0; i < events.length; i++) {
      var event = events[i];
      var wrapper = document.createElement("div");
      wrapper.innerHTML = NA.renderEventByKind(event);
      var el = wrapper.firstElementChild;
      if (el && withKindBadge) {
        var badge = '<span class="kind-badge">' + NA.getKindIcon(event.kind) + " " + NA.escapeHtml(String(event.kind)) + "</span>";
        var headerEl = el.querySelector(".event-card-header");
        if (headerEl && !headerEl.querySelector(".kind-badge")) headerEl.insertAdjacentHTML("beforeend", badge);
      }
      grid.appendChild(el);
      if ((i + 1) % CHUNK_SIZE === 0) {
        setProgress("Rendere Events… " + (done + i + 1) + "/" + total);
        await yieldChunk();
      }
    }
    return done + events.length;
  }

  NA.renderEvents = async function () {
    var mode = document.getElementById("viewMode").value;
    if (mode === "time") {
      await renderEventsTimeline();
    } else {
      await renderEventsByKind();
    }
    setProgress("");
  };

  // ============================================================
  // ANSICHT: NACH KIND GRUPPIERT
  // ============================================================

  async function renderEventsByKind() {
    var container = document.getElementById("events-container");
    container.innerHTML = "";
    var dataByKind = getEventsForDisplay();
    var sortedKinds = Object.keys(dataByKind).sort(function (a, b) { return Number(a) - Number(b); });

    if (sortedKinds.length === 0) {
      container.innerHTML = '<div class="placeholder">Keine Events im gewählten Abschnitt.</div>';
      return;
    }

    var total = 0;
    sortedKinds.forEach(function (kind) {
      var raw = dataByKind[kind];
      if (!Array.isArray(raw)) return;
      total += NA.needsDedup(Number(kind)) ? NA.dedupeEvents(raw).length : raw.length;
    });
    setProgress("Rendere Events… 0/" + total);

    var done = 0;
    for (var k = 0; k < sortedKinds.length; k++) {
      var kind = sortedKinds[k];
      var kindNum = Number(kind);
      var raw = dataByKind[kind];
      if (!Array.isArray(raw)) continue;

      var deduped = NA.needsDedup(kindNum) ? NA.dedupeEvents(raw) : raw;
      var removed = raw.length - deduped.length;
      var sorted = deduped.sort(function (a, b) { return b.created_at - a.created_at; });

      var header = document.createElement("div");
      header.className = "kind-section-header";
      header.id = "kind-section-" + kind;
      header.innerHTML =
        '<span class="kind-icon">' + NA.getKindIcon(kind) + "</span>" +
        "<h3>Kind " + NA.escapeHtml(kind) + " – " + NA.escapeHtml(NA.getKindName(kind)) + ' <span class="event-count">(' + sorted.length + ")</span></h3>" +
        (removed > 0 ? '<small class="muted">' + removed + " ältere Version(en) ausgeblendet</small>" : "");
      container.appendChild(header);

      var grid = document.createElement("div");
      grid.className = "event-grid";
      container.appendChild(grid);
      done = await renderCardsInto(grid, sorted, false, done, total);
    }
  }

  // ============================================================
  // ANSICHT: ZEITSTRAHL (alle Events chronologisch, neueste zuerst)
  // ============================================================

  async function renderEventsTimeline() {
    var container = document.getElementById("events-container");
    container.innerHTML = "";
    var dataByKind = getEventsForDisplay();

    // Alle Events flach sammeln und deduplizieren
    var all = [];
    Object.keys(dataByKind).forEach(function (kind) {
      var raw = dataByKind[kind];
      if (!Array.isArray(raw)) return;
      var kindNum = Number(kind);
      var deduped = NA.needsDedup(kindNum) ? NA.dedupeEvents(raw) : raw;
      deduped.forEach(function (ev) { all.push(ev); });
    });

    if (all.length === 0) {
      container.innerHTML = '<div class="placeholder">Keine Events im gewählten Abschnitt.</div>';
      return;
    }

    // Neueste zuerst
    all.sort(function (a, b) { return b.created_at - a.created_at; });

    var header = document.createElement("div");
    header.className = "kind-section-header";
    header.innerHTML =
      '<span class="kind-icon">🕐</span>' +
      "<h3>Zeitstrahl <span class=\"event-count\">(" + all.length + " Events, neueste zuerst)</span></h3>";
    container.appendChild(header);

    // Nach Tagen gruppieren (lokales Datum aus created_at)
    var dayGroups = []; // [{ dateLabel, dateKey, events: [] }]
    var dayMap = new Map();
    all.forEach(function (event) {
      var d = new Date(event.created_at * 1000);
      var dateKey = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
      if (!dayMap.has(dateKey)) {
        var label = d.toLocaleDateString("de-DE", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
        var group = { dateKey: dateKey, dateLabel: label, events: [] };
        dayMap.set(dateKey, group);
        dayGroups.push(group);
      }
      dayMap.get(dateKey).events.push(event);
    });

    setProgress("Rendere Events… 0/" + all.length);
    var done = 0;
    for (var g = 0; g < dayGroups.length; g++) {
      var group = dayGroups[g];
      var dayHeader = document.createElement("div");
      dayHeader.className = "timeline-day-header";
      dayHeader.id = "timeline-day-" + group.dateKey;
      dayHeader.innerHTML =
        '<span class="timeline-day-icon">📅</span>' +
        "<h4>" + NA.escapeHtml(group.dateLabel) + ' <span class="event-count">(' + group.events.length + ")</span></h4>";
      container.appendChild(dayHeader);

      var grid = document.createElement("div");
      grid.className = "event-grid timeline-grid";
      container.appendChild(grid);
      done = await renderCardsInto(grid, group.events, true, done, all.length);
    }
  }

  NA.hasData = function () {
    return jsonData !== null;
  };

})(window.NA);
