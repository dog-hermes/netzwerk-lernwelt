# Netzwerk-Lernwelt

Interaktive 3D-Lernwelt (Three.js), die erklärt, wie IP-Adressen, DNS und Netzwerke funktionieren.

## Stationen

1. **IPv4-Adressraum**: 256 /8-Blöcke, private und reservierte Bereiche, Subnetz-Rechner
2. **IPv6**: Grössenvergleich, Aufbau, Kurzschreibweise
3. **Vergabe**: IANA, RIRs (RIPE, ARIN …), Provider, Endkunde
4. **Heimnetz**: DHCP- und NAT-Animation
5. **Unternehmensnetz**: VLANs, Firewall, DMZ, Forward- und Reverse-Proxy, interner DNS
6. **DNS**: Schritt-für-Schritt-Auflösung von www.beispiel.ch, Record-Typen
7. **Paketreise**: vom Firmenlaptop bis zum Webserver

## Starten

Einfach `index.html` im Browser öffnen (Doppelklick). Three.js und die Schriften kommen vom CDN, eine Internetverbindung ist also nötig.

Optional mit lokalem Webserver:

```bash
python3 -m http.server 8000
# dann http://localhost:8000 öffnen
```

## Steuerung

| Eingabe | Wirkung |
|---|---|
| Ziehen | Ansicht drehen |
| Scrollen / Pinch | Zoomen |
| W A S D | Fliegen |
| Q / E | Runter / hoch |
| Shift | Schneller |
| 1–7 | Station anfliegen |
| 0 | Übersicht |
| Esc | Panel bzw. Animation schliessen |

## Aufbau

```
index.html      Seitengerüst und HTML-Overlays
css/style.css   Gestaltung (Panels, Labels, Legende)
js/main.js      3D-Szene, Stationen, Info-Texte, Animationen, Steuerung
```

Alle öffentlichen Beispieladressen stammen aus den für Dokumentation reservierten Bereichen
(192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24, 2001:db8::/32).
