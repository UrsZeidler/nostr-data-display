// ============================================================
// MAIN – Entry Point & Event Wiring
// ============================================================

import { loadJsonData, renderKindOverview, renderEvents, hasData } from "./app.js";

document.addEventListener("DOMContentLoaded", () => {
  const fileInput = document.getElementById("jsonFileInput");
  const dataSwitch = document.getElementById("dataSwitch");

  fileInput.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      await loadJsonData(file);
    } catch (err) {
      console.error("Fehler beim Laden:", err);
      alert("Ungültige JSON-Datei. Bitte erneut versuchen.");
    }
  });

  dataSwitch.addEventListener("change", () => {
    if (hasData()) {
      renderKindOverview();
      renderEvents();
    }
  });
});
