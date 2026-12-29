# Nostr Event View

Single-Page-App zum Prüfen einzelner Nostr-Events: „Ist der Event gut und
postbar?“ und „Welche Daten kann ich extrahieren?“ (Tag-Listen, IDs, nevent …).

## Nutzung

`event-view.html` direkt im Browser öffnen (funktioniert auch von `file://`).
Oben eine oder mehrere JSON-Dateien laden — jede Datei enthält ein einzelnes
Event oder ein Array von Events.

## Funktionen

- **Kind-Rendering** wie in `account-view` (gemeinsame JS-Module aus
  `../account-view/js/`): Profile, Notizen, Reposts (mit eingebettetem Original),
  Reaktionen, Bilder/Videos, Zaps, Listen, Langform-Artikel, Ressourcen
  (NIP-92 `imeta` mit Fallbacks), nostr:-Links (NIP-21/27)
- **Validierung (NIP-01)**: prüft pro Event, ob `id`/`pubkey`/`sig` korrektes
  Hex sind, `kind`/`created_at` valide, `tags` ein Array aus Arrays — plus
  asynchron `id == sha256(serialisiertes Event)` via WebCrypto
- **Kopier-Buttons** (robust über Copy-Store, kein Inline-Text):
  - `id`, `pubkey`, `kind`, `created_at`, `sig`, `nevent` (NIP-19)
  - `d`-Tag und `a`-Koordinate (bei addressable Events)
  - Tag-Listen: kommasepariert pro Tag-Typ, einzeln oder alle auf einmal
  - Alle Tags als JSON
  - komplettes Event als JSON
- **Übersicht** oben: eine Karte pro Kind, klickbar zur Detail-Sektion

## Struktur

```
event-view/
├── event-view.html       # Einstiegspunkt
├── css/event-view.css    # Ergänzungen zu ../account-view/css/style.css
└── js/event-view.js      # Laden, Validierung, Kopier-Buttons, Inspektor-Blöcke
```

Gemeinsame Basis (Renderer, Helpers, imeta, Profile) liegt in
`../account-view/js/` und wird per `<script src>` eingebunden.
