# Nostr Account Overview

Eine kleine Single-Page-App zur Anzeige von Nostr-Events aus einer JSON-Dump-Datei.

## Nutzung

1. `index.html` in einem statischen Server oder direkt im Browser öffnen
2. Eine JSON-Datei laden, die `accountId`, `userDataByKind` und `notUserDataByKind` enthält
3. Events werden nach Kind gruppiert und mit kind-spezifischen Renderern angezeigt

## JSON-Format

```json
{
  "accountId": "<hex pubkey>",
  "userDataByKind": { "1": [ ...events... ], "3": [ ... ] },
  "notUserDataByKind": { "1": [ ...events... ], "7": [ ... ] }
}
```

## Unterstützte NIPs

| NIP | Feature |
|-----|---------|
| NIP-01 | Event-Struktur, e/p/a Tags, replaceable/addressable Dedup |
| NIP-02 | Kontaktliste (kind 3) mit Petnames |
| NIP-05 | NIP-05 Verifizierung im Profil |
| NIP-09 | Löschanfragen (kind 5) |
| NIP-10 | Thread-Marker (root/reply/mention) in e-Tags |
| NIP-18 | Reposts (kind 6 & 16) |
| NIP-21/27 | `nostr:` Links im Content werden erkannt und gerendert |
| NIP-22 | Kommentare (kind 1111) mit K/k Tags |
| NIP-23 | Langform-Artikel (kind 30023) mit Markdown-Rendering |
| NIP-25 | Reaktionen (kind 7) inkl. NIP-30 Custom Emoji |
| NIP-28 | Channels (kind 40/41/42) |
| NIP-51 | Listen (kind 10000, 10002, Sets) |
| NIP-57 | Zaps (kind 9734/9735) |
| NIP-65 | Relay-Liste (kind 10002) mit read/write Markern |
| NIP-68 | Bilder (kind 20) |
| NIP-71 | Videos (kind 21/22/23) |
| NIP-92 | Media-Attachments via `imeta` Tags |
| NIP-94 | Datei-Metadaten (kind 1063) |

## Struktur

```
account-view/
├── index.html          # Einstiegspunkt
├── css/
│   └── style.css       # Alle Styles
├── js/
│   ├── main.js         # Event-Wiring, Entry Point
│   ├── app.js          # Render-Pipeline (Overview + Events)
│   ├── renderers.js    # Kind-spezifische Renderer
│   ├── helpers.js      # Tag-Helper, NIP-10 Marker, Dedup
│   ├── nostr-links.js  # NIP-21/27 nostr:-Link Parsing
│   ├── profiles.js     # Profil-Cache & Relay-Abfrage
│   ├── images.js       # NIP-92 imeta, Bild-Extraktion, Galerie
│   └── kinds.js        # Kind-Name/Icon Map
└── README.md
```
