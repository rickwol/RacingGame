# RacingGame

**Rondje Zuilen**: een 3D-racegame in de browser over een echt rondje door Utrecht-Zuilen.

Route: Adriaan van Bergenstraat → Pionstraat → Prinses Irenelaan → J.M. de Muinck Keizerlaan → Prins Bernhardlaan → Burgemeester van Tuyllkade → Berlageplein (ruim 2,4 km). Start en finish liggen precies onder het spandoek in de Adriaan van Bergenstraat: een ronde telt zodra je neus de geblokte lijn raakt, welke kant van een rotonde je onderweg ook neemt.

## Spelen

De game bestaat uit losse bestanden zonder bouwstap, maar heeft wel een webserver nodig:

```bash
python3 -m http.server 8000
```

Open daarna http://localhost:8000. Three.js en het lettertype komen van een CDN, dus internet is nodig.

| Actie | Toetsenbord | Telefoon |
| --- | --- | --- |
| Sturen | pijltjes of A/D | links schuiven, of knoppen |
| Gas en rem | pijltjes of W/S | automatisch gas, rem rechts |
| Handrem, drift, bel, toeter of sirene (per voertuig) | spatie | knop boven de rem |
| Schieten in Magic Kart | spatie, E of Enter | grote ronde knop rechts |
| Driften in Magic Kart | shift | knop Drift |
| Camera, terug op de weg, pauze | C, R, Esc | knoppen rechtsboven |

Een gamepad werkt ook. In het menu kies je je voertuig, Rustig of Sport, en een droog, vochtig of nat wegdek. Er zijn vier spelvormen: Race, Magic Kart, Tijdrit (tegen je eigen schim) en Vrij rijden.

In Vrij rijden rijdt er gewoon verkeer: auto's, bestelbusjes, fietsers en een stadsbus die stopt bij de echte haltes. Iedereen houdt rechts, geeft voorrang op de rotondes en remt voor jou. Onder Instellingen zet je het verkeer op Uit, Normaal of Druk. Aantallen, snelheden en rijgedrag staan in `verkeer.js`; de rijroutes komen uit `tools/7_wereld.py` (functie `verkeer`).

## Magic Kart

Een kartrace tegen vijf rivalen op een betoverde avond in Zuilen. Rijd door een zwevend kristal en je krijgt een spreuk. De rivalen doen dat ook, en schieten terug.

| Spreuk | Wat hij doet |
| --- | --- |
| Vonk | zoekt de kart voor je op en laat hem tollen |
| IJspegels | drie schoten rechtuit, wie geraakt wordt bevriest even |
| Stroop | een plas achter je, wie erdoor rijdt plakt vast |
| Schild | vangt de eerstvolgende treffer op, 9 seconden lang |
| Turbo | een speed boost op het moment dat jij kiest |

- Speed boosts: rijd over een lichtgevend vak met pijlen, één wiel erop is genoeg. Er liggen er elf, waarvan twee op de brug in de Prinses Irenelaan, onder de poort. Een boost maakt je ook los uit ijs en stroop, en rivalen vlak voor je gaan opzij.
- Driften: hou een drift even vast, dan krijg je bij het loslaten een extra boost.
- Wie achteraan rijdt krijgt vaker Turbo en Vonk, wie vooraan rijdt vaker Stroop en Schild.

De plekken van kristallen (`RIJEN`) en boosts (`VAKKEN`), de spreuken (`SPR`) en de kansen (`KEUS`) staan bovenin `magie.js`.

## Voertuigen

| Voertuig | Top Rustig / Sport | Bijzonderheden |
| --- | --- | --- |
| Auto | 89 / 134 km/h | elektrische crossover, kan driften |
| Fiets | 34 / 48 km/h | trapt en leunt mee in de bocht, bel |
| Fatbike | 39 / 56 km/h | dikke banden, houdt meer vaart op gras, toeter |
| Quad | 68 / 94 km/h | veel grip naast de weg, kan driften |
| Kart | 61 / 84 km/h | laag en wendbaar, een lange drift geeft een boost |
| Brandweerauto | 68 / 96 km/h | 12,5 ton, breed en traag, zwaailichten en sirene |

De drie rivalen rijden in hetzelfde soort voertuig als jij. In Magic Kart zijn het er vijf en rijdt iedereen in een kart. Records en schimmen worden per voertuig bewaard. Alle eigenschappen staan bij elkaar in de tabel `VE` in `game.js`.

## Bestanden

- `index.html`: pagina, menu en bediening
- `game.js`: weergave, rijmodel, rivalen en geluid
- `voertuigen.js`: modellen en beweging van fiets, fatbike, quad, kart en brandweerauto
- `verkeer.js`: het verkeer in Vrij rijden
- `magie.js`: Magic Kart, met kristallen, spreuken, speed boosts en effecten
- `voertuigen.json`: rijders, zadels en de kap van quad en kart (gecomprimeerd, wordt pas geladen als je ze kiest)
- `world.json`: de 3D-wereld (gecomprimeerd)
- `ortho.jpg`: luchtfoto, gebruikt voor daken en de verre omgeving
- `gi_a.jpg`, `gi_b.jpg`: vooraf berekend licht (zichtbare hemel, zonschaduw en weerkaatsing per vierkante meter)
- `mat_*`, `fac_*`, `gnd_*`, `leaf.webp`, `gras.webp`, `bark.jpg`, `sky.jpg`, `env.jpg`: gegenereerde texturen
- `tools/`: scripts die de wereld, texturen en rijders opbouwen

## Wereld opnieuw opbouwen

Nodig: Python 3 en Node.js.

```bash
bash tools/bouw.sh
```

Dit haalt de nieuwste data op bij PDOK. Het resultaat kan dus iets afwijken van de versie in deze repository.

## Hoe de gevels werken

Vorm, bouwjaar, adressen en huisnummers komen uit open data. Daaruit bepaalt `tools/gevels.py` per pand welke kant de voorgevel is, hoeveel voordeuren er horen en welke gevelindeling past bij straat en bouwjaar. Foto's van Het Utrechts Archief dienden als voorbeeld voor de stijl per straat en voor de herkenbare gebouwen. Ramen, deuren en kleuren per huis zijn dus een goede benadering, geen exacte kopie.

Zonnepanelen worden herkend op de luchtfoto (`tools/zonnepanelen.py`). Straatkolken en putdeksels liggen op hun plek uit de BGT.

## Databronnen

- BGT, BAG en 3D Basisvoorziening: Kadaster, via PDOK
- Voorbeeldfoto's van gevels: Het Utrechts Archief, via Europeana (CC0 en CC BY 4.0). De foto's zelf zitten niet in dit project.
- Hoogte: Actueel Hoogtebestand Nederland (AHN)
- Luchtfoto: Beeldmateriaal Nederland, via PDOK

De bronnen hebben elk hun eigen licentie. Vermeld ze als je dit project verder verspreidt.

Gevels, texturen, voertuigen en spreuken zijn zelf gemaakt en geen kopie van bestaande panden of merken. De brandweerauto heeft bewust een eigen belijning, zonder logo.
