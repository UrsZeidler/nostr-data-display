// ============================================================
// MAIN – Entry Point & Event Wiring
// ============================================================

(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    var fileInput = document.getElementById("jsonFileInput");
    var dataSwitch = document.getElementById("dataSwitch");

    fileInput.addEventListener("change", function (e) {
      var file = e.target.files[0];
      if (!file) return;
      window.NA.loadJsonData(file).catch(function (err) {
        console.error("Fehler beim Laden:", err);
        alert("Ungültige JSON-Datei. Bitte erneut versuchen.");
      });
    });

    dataSwitch.addEventListener("change", function () {
      if (window.NA.hasData()) {
        window.NA.renderKindOverview();
        window.NA.renderEvents();
      }
    });
  });
})();
