# 🪱 Füttere den Vogel (feedTheBird)

Kleines Handy-Spiel: Ein Wurm hängt an einer unsichtbaren Angelschnur und pendelt.
Handy kippen → Wurm schwingen → ins Schnäbelchen führen → der Vogel schnappt zu!

Web-PWA (reines HTML/Canvas/JS, keine Build-Tools, keine Frameworks).

## Lokal starten

ES-Module brauchen einen HTTP-Server (nicht per Doppelklick öffnen):

```sh
cd feedTheBird
python3 -m http.server 8899
```

Dann im Desktop-Browser öffnen: <http://localhost:8899>
(Am PC steuert man mit **← / →** statt dem Gyroskop. Jeder freie Port geht.)

Debug-Ansicht mit Hitboxen, Aufhängung und Physik-Werten:
<http://localhost:8899/?debug>
Direkt ohne Startmenue ins Spiel: `?autostart` (kombinierbar: `?autostart&debug`).

## Auf dem Handy testen

**Wichtig:** Die Bewegungs-Sensoren (`deviceorientation`) funktionieren nur auf
**HTTPS** oder `localhost`. Via WLAN-IP (`http://192.168.x.x:8765`) kommen sie
auf iOS *und* aktuellem Android nicht durch. Einfache Lösungen:

1. **Cloudflare-Tunnel** (nichts zu installieren außer cloudflared):
   ```sh
   brew install cloudflared
   cloudflared tunnel --url http://localhost:8765
   ```
   Die angezeigte `https://trycloudflare.com/...`-URL aufs Handy senden, öffnen,
   „Start" tippen (iOS fragt dann nach der Erlaubnis für Bewegungssensoren –
   erlauben), fertig.
2. **Statisch hosten** (GitHub Pages, Cloudflare Pages, Netlify …): Projekt-Ordner
   hochladen, URL aufs Handy.

Am iPhone lässt sich das Spiel zusätzlich zum Home-Bildschirm hinzufügen
(Meniu → „Zum Home-Bildschirm") und läuft dann im Vollbild ohne Browser-Leiste.

## Steuerung

| Eingabe                       | Wirkung                                    |
|-------------------------------|--------------------------------------------|
| Handy kippen                  | seitliche Pendelbewegung                   |
| **Seil halten + bewegen**     | Der Knick an der Schnur folgt Cursor/Finger federnd. Seitlich bzw. diagonal ziehen erzeugt Mehrlängenweg → der Wurm hebt und wandert; zurückführen senkt. Beim Loslassen federt der Knick zur Geraden zurück. |
| ← / → bzw. A / D              | Neigung am Desktop                         |
| Leertaste / ↓                 | hebt den Wurm / laesst ihn tiefer          |
| Leertaste / Enter             | Start im Menue                             |

Alle Feinjustierungen liegen in **`js/config.js`** (Physik, Wind, Drift,
Schierigkeit pro Level, Fangradius, Vogelposition, Hintergrund-Weichzeichnung).

## Architektur

```
index.html        UI-Layer (Overlay, HUD, Hintergrundfoto via CSS)
style.css         Layout, Start-Overlay, Querformat-Warnung
js/config.js      alle Tuning-Parameter (eine Quelle der Wahrheit)
js/main.js        Spielschleife, Input, Zustandsmaschine, Rendering
js/pendulum.js    gedämpftes Pendel (halbimplizites Euler, 120 Hz Substeps)
js/worm.js        Wurm-Sprite: Rendern um den Bindungsknoten, Spitzengeometrie
js/bird.js        gezeichneter Vogel + Ast (Vektorgrafik), Schnabel-Geometrie
js/audio.js       synthetisierte Sounds via WebAudio (keine Audio-Dateien)
assets/           hintergrund.jpg (Pexels-Foto, weichgezeichnet), wurm.png
```

Spielprinzip in Kurzform: Der Aufhängepunkt driftet langsam und unsichtbar mit
(Ziel „Aufhängung schwingt mit"); dazu kommen ambient-Gusts und seltene Böen.
**Die reale Seillaenge ist immer konstant.** Gedrueckt halten packt man die
Schnur selbst: Ein spuerbarer KNICK entsteht unter Finger/Cursor und folgt ihr
gefedert (Verzug + Ausschlag, Angelrutenprinzip). Geteilt gilt d1(Aufhaengung
->Knick) + d2(Knick->Wurm) = L0 – seitlicher Versatz erzeugt Mehrlängenweg und
damit Hub; kuerzere hangende Seile beschleunigen zusaetzlich die
Pendelrotation (Drehimpuls-Kopplung). Beim Loslassen federt der Knick zur
geraden Linie zurueck. Das Nivellement entsteht aus der Pendelphysik –
gedämpft, aber träg. Der Vogel
verfolgt den Wurm mit Kopf/Augen, sperrt früh den Schnabel auf (Antizipation)
und schnappt zu, sobald die Wurm-Spitze den Fangradius erreicht. Alle
feedsPerLevel Würmer steigt das Niveau (mehr Wind + Drift).

## Bekannte Grenzen / nächste Schritte

- Kein Service Worker → kein echtes Offline-PWA (bald möglich, Minor).
- Landscape wird nur auf kleinen Geraeten warnend ueberlagert; das Layout ist
  Portrait-optimiert (Letterbox bis 560 px Breite).
- Asset-Lizenzen: Foto & Wurm-Foto von Pexels – frei nutzbar. Fuer kuenftige
  Store-Publishing noch einmal die Quellen pruefen.
- Packaging fuer App Stores spaeter per Capacitor (Code bleibt unveraendert).