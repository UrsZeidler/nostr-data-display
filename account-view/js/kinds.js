// ============================================================
// KIND NAME MAP – Bekannte Nostr Event-Kinds
// ============================================================

export const kindNameMap = {
  // Core (NIP-01, NIP-10, NIP-09, NIP-11, NIP-18, NIP-25, NIP-22)
  0: "Profil-Metadaten",
  1: "Kurztext-Notiz",
  2: "Relay-Empfehlung (deprecated)",
  3: "Kontaktliste",
  4: "Verschlüsselte DM (NIP-04)",
  5: "Löschanfrage",
  6: "Repost (legacy)",
  7: "Reaktion",
  8: "Badge-Vergabe",
  9: "Chat-Nachricht (deprecated)",
  10: "Gruppen-Thread-Antwort (deprecated)",
  11: "Thread-Metadaten",
  13: "Seal (NIP-44)",
  14: "DM (Klartext)",
  16: "Generischer Repost",
  17: "Reaktion auf externes Content (NIP-73)",
  20: "Bild",
  21: "Video",
  22: "Kurzvideo (vertikal)",
  23: "Langform-Video (NIP-71)",
  24: "Öffentliche Nachricht",
  30: "Langform (deprecated, → 30023)",
  31: "Externe Web-Referenz",
  32: "Hardcopy-Referenz",
  40: "Channel-Erstellung",
  41: "Channel-Metadaten",
  42: "Channel-Nachricht",
  43: "Channel-Verstecken/Stummschalten",
  44: "Channel-PIN",
  54: "Podcast-Episode",
  62: "Request to Vanish",
  64: "Schachzug (PGN)",
  78: "App-spezifische Daten",
  1059: "Gift Wrap (NIP-44)",
  1063: "Datei-Metadaten (NIP-94)",
  1111: "Kommentar (NIP-22)",
  1311: "Live-Chat-Nachricht",
  1984: "Meldung (NIP-56)",
  1985: "Label (NIP-32)",
  9000: "Gruppen-Kontrolle",

  // NIP-51 Lists
  10000: "Mute-Liste",
  10001: "Pin-Liste",
  10002: "Relay-Liste (NIP-65)",
  10003: "Lesezeichen-Liste",
  10004: "Communities-Liste",
  10005: "Öffentliche Chats",
  10006: "Blockierte Relays",
  10007: "Such-Relays",
  10008: "Profil-Badges",
  10009: "Nutzer-Gruppen",
  10011: "Externe Identitäten",
  10012: "Favoriten-Relays",
  10013: "Private Relays",
  10015: "Interessen",
  10019: "Nutzap-Mint-Empfehlung",
  10020: "Media-Follows",
  10030: "Emoji-Liste",
  10050: "DM-Relays",
  10054: "Podcast-Favoriten",
  10063: "User-Server-Liste",

  // NIP-51 Sets (addressable)
  30000: "Follow-Set",
  30002: "Relay-Set",
  30003: "Lesezeichen-Set",
  30004: "Curation-Set",
  30005: "Video-Set",
  30006: "Bild-Set",
  30007: "Kind-Mute-Set",
  30008: "Badge-Set",
  30009: "Badge-Definition (NIP-58)",
  30015: "Interessen-Set",
  30030: "Emoji-Set",
  30040: "Curation-Index",
  30041: "Curation-Content",

  // NIP-23 Long-form
  30023: "Langform-Artikel (NIP-23)",
  30024: "Langform-Entwurf",

  // NIP-15 Marketplace
  30017: "Marktplatz-Verkaufsstand",
  30018: "Marktplatz-Produkt",
  30019: "Marktplatz-Einstellungen",
  30020: "Auktion",

  // Auth / Connect
  22242: "Client-Auth (NIP-42)",
  24133: "Nostr Connect (NIP-46)",

  // Wallets / Cashu
  13194: "Wallet-Info (NIP-47)",
  23194: "Wallet-Request",
  23195: "Wallet-Response",
  7374: "Cashu-Token (reserviert)",
  7375: "Cashu-Token",
  7376: "Cashu-Verlauf",
  17375: "Cashu-Wallet-Event",
  38172: "Cashu-Mint-Ankündigung",
  38173: "Fedimint-Ankündigung",

  // Zaps (NIP-57)
  9041: "Zap-Goal",
  9321: "Nutzap (NIP-61)",
  9734: "Zap-Request",
  9735: "Zap-Beleg",

  // Polls (NIP-88)
  1018: "Umfrage-Antwort",
  1068: "Umfrage",

  // Git (NIP-34)
  1617: "Patch",
  1618: "Pull Request",
  1619: "PR-Update",
  1621: "Issue",
  1622: "Git-Antwort (deprecated)",

  // Torrents (NIP-35)
  2003: "Torrent",
  2004: "Torrent-Kommentar",

  // Communities (NIP-72)
  4550: "Community-Post-Genehmigung",
  34550: "Community-Definition",

  // Live Events (NIP-53)
  30311: "Live-Event",
  30312: "Interaktiver Raum",
  30313: "Konferenz",
  30315: "Nutzer-Status",

  // Classifieds (NIP-99)
  30402: "Kleinanzeige",
  30403: "Kleinanzeige-Entwurf",

  // Calendar (NIP-52)
  31922: "Datumsbasiertes Kalender-Event",
  31923: "Zeitbasiertes Kalender-Event",
  31924: "Kalender",
  31925: "Kalender-RSVP",

  // Handlers (NIP-89)
  31989: "Handler-Empfehlung",
  31990: "Handler-Info",

  // Addressable Video (NIP-71)
  33235: "Video (NIP-71)",
  34236: "Kurzvideo (NIP-71)",

  // Starter Packs (NIP-51)
  39089: "Starter Pack",
  39092: "Media Starter Pack",

  // Groups (NIP-29)
  39000: "Gruppen-Metadaten",
  39001: "Gruppen-Admins",
  39002: "Gruppen-Mitglieder",
  39003: "Gruppen-Rollen",
  39004: "Gruppen-Einladung",
  39005: "Gruppen-Anfrage",
  39006: "Gruppen-Austritt",
  39007: "Gruppen-Nachricht",
  39008: "Gruppen-Thread-Antwort",
  39009: "Gruppen-Reaktion",

  // Wiki (NIP-54)
  30818: "Wiki-Artikel",
  30819: "Weiterleitungen",

  // Misc
  1337: "Code-Schnipsel",
  27235: "HTTP-Auth (NIP-98)",
  30078: "App-spezifische Daten (NKBIP)",
  30166: "Relay-Discovery",
  30382: "User Trusted Assertion (NIP-85)",
  30383: "Event Trusted Assertion",
  30617: "Repo-Ankündigung (NIP-34)",
  30618: "Repo-State (NIP-34)",
  443: "KeyPackage (Marmot)",
  444: "Welcome (Marmot)",
  445: "Gruppen-Event (Marmot)",
};

export function getKindName(kind) {
  const n = String(kind);
  return kindNameMap[n] || `Kind ${kind}`;
}

/** Emoji-Icon pro Kind für die Übersicht. */
export const kindIconMap = {
  0: "👤", 1: "📝", 3: "👥", 5: "🗑️", 6: "🔁", 7: "❤️",
  16: "🔁", 20: "🖼️", 21: "🎬", 22: "📹", 30023: "📰",
  9734: "⚡", 9735: "⚡", 10002: "📡", 10000: "🔇", 1111: "💬",
  1063: "📎", 40: "📢", 41: "📢", 42: "💬", 1984: "🚩",
};

export function getKindIcon(kind) {
  return kindIconMap[String(kind)] || "📄";
}
