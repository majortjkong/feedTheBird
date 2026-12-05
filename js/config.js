// Zentrale Einstellungen – zum Feintunen Werte hier anpassen, ohne Code anzufassen.
// Einheiten: Laengen als Bruchteile der Viewport-Hoehe (H) oder -Breite (W);
// Beschleunigungen ebenfalls in H-Einheiten/s^2 (werden im Loop mit *H nach px umgerechnet).

export const CONFIG = {
  physics: {
    gravity: 9.0,          // Erdbeschleunigung [H/s^2]  -> Pendelperiode ~1.5 s
    damping: 0.50,         // Daempfung der Pendelbewegung [1/s] (plaener)
    ropeLen: 0.45,         // Laenge der Angelschnur [H] – 0.45 haelt die
                           // Wurm-Spitze knapp ueber Schnabelhoehe (Pruefung!)
    anchorXFrac: 0.50,     // Aufhaengung: x-Position (Anteil der Schirmbreite)
    anchorYFrac: -0.05,    // Aufhaengung: y-Position (negativ = ausserhalb oben)
    tiltAccel: 7.5,        // Seitliche Beschleunigung bei voller Neigung [H/s^2]
    tiltDeadzoneDeg: 2.0,  // toter Winkelbereich um 0 Grad
    tiltFullDeg: 45,       // Neigungswinkel fuer volle Beschleunigung
    gustBase: 0.55,        // Ambient-Gusta (Amplitude) [H/s^2]
    gustPerLevel: 0.22,    // zusaetzliche Gusten pro Level
    driftBase: 0.035,      // Drift des Aufhaengepunkts (Amplitude) [H]
    driftPerLevel: 0.010,
    surgeGapMin: 7,        // Minuter pausa zwischen Boeen [s]
    surgeGapMax: 15,
    surgeAmp: 1.7,         // Extra-Beschleunigung einer Boe [H/s^2]
    surgeDur: 1.3,         // Dauer einer Boe [s]
    stepHz: 120,           // Rate der Physik-Substeps
  },
  reel: {                  // Seil halten: Greifpunkt wird echte Umlenkung (Knick)
                           // an der Schnur – reale Gesamtlänge bleibt KONSTANT:
                           // d1 (Aufhaengung->Knick) + d2 (Knick->Wurm) = L0.
    latMaxFrac: 0.30,     // max. seitlicher Versatz des Knicks [Anteil Breite]
    dropMinFrac: 0.08,    // mind. Tiefe des Knicks unter Aufhaengung [Anteil H]
    minBelowFrac: 0.15,   // min. hangende Laenge unter dem Knick [Anteil H]
    grabStiff: 240,       // Feder: Knick folgt Cursor/Finger [1/s^2]
    grabDamp: 0.60,       // Daempfung Anteil kritisch (<1 = federnd)
    stiffness: 110,       // Feder auf der hangenden Laenge (Angelspitze)
    dampRatio: 0.42,      // Daempfung Anteil kritisch
    spinCoupling: 0.8,    // Drehimpuls-Kopplung bei Seilaenderung
    tickInterval: 0.11,   // Klackertonpausenrate [s]
  },
  worm: {
    lenFrac: 0.30,                 // Render-Laenge des Wurms [H]
    knot: { x: 0.455, y: 0.128 },  // Bindungs-Knoten im Sprite (Bruchteile)
    tip:  { x: 0.600, y: 1.000 },  // untere Wurm-Spitze im Sprite (Bruchteile)
    catchRadius: 0.045,            // Fangradius um die Schnabelspitze [H]
    wobbleStiff: 46,               // Sekundaerfeder: Steifigkeit (Wurm hängt dem Faden nach)
    wobbleDamp: 8.0,
    respawnDelay: 0.95,            // Zeit bis der neue Wurm erscheint [s]
    respawnFade: 0.30,             // Einblend-Dauer des neuen Wurms [s]
  },
  bird: {
    xFrac: 0.36,          // Fussposition auf dem Ast (Anteil W)
    yFrac: 0.735,         // Fussposition auf dem Ast (Anteil H)
    scaleRef: 340,        // Referenz-Breite in px fuer Vogelskalierung
    headTrack: 0.6,       // wie stark Kopf/Augen dem Wurm folgen (0..1)
    anticipateDist: 2.2,  // Schnabel geht frueh auf, wenn Wurm < Radius*Faktor entfernt
  },
  bg: {                    // Hintergrundfoto-Behandlung (via CSS-Variablen)
    blurPx: 13,
    brightness: 0.62,
    saturate: 1.05,
  },
  game: {
    feedsPerLevel: 3,     // alle X Würmer steigt das Niveau (mehr Wind/Drift)
  },
};