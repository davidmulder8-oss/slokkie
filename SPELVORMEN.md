# Nieuwe spelvorm toevoegen aan Slokkie

Slokkie is één pagina (`index.html`) met losse databestanden. Iedereen speelt op de eigen telefoon. De host houdt de stand bij en stuurt die naar alle spelers. Een spelvorm bestaat daarom altijd uit dezelfde onderdelen: een kaart in de catalogus, een speluitleg, de regels bij de host en de schermen bij de spelers.

## Bestanden

| Bestand | Wat erin staat |
| --- | --- |
| `index.html` | Alle code, stijl en schermen |
| `vragen.js` | Quiz, stemmen, ik heb nog nooit, dit of dat, Het Rad |
| `minigames.js` | Minigames en Wel of Niet |
| `doenofwaarheid.js` | Doen of Waarheid, Normaal en Spicy |
| `vragen-extra.js` | Extra vragen voor alle lijsten, vlaggen en schatvragen |
| `img/cover-<naam>.webp` | Foto-cover per spelvorm, staand |

Vragen toevoegen kan altijd onderaan een lijst in `vragen-extra.js`. Geen vraag komt in een sessie twee keer voor. Pas als een lijst op is, wordt hij opnieuw geschud.

## Stappen voor een nieuwe spelvorm

1. **Catalogus.** Voeg een regel toe aan `MODES` met `l` (naam), `d` (één zin), `e` (lijn-icoon), `cat` (een categorie uit `CATS`), `art` (3D-plaatje als terugval), `tone` (donkere tint achter de cover) en eventueel `tag` en `cover:1`. De kaart verschijnt dan vanzelf op het beginscherm en in de lobby.
2. **Speluitleg.** Voeg een regel toe aan `RULES` met `doel`, `nodig`, `hoe`, `verlies` en `kort`. Beschrijf alleen wat de app echt doet. De knop "Hoe werkt …?" en het menu-item verschijnen automatisch.
   Voeg ook een uitleg met animatie toe aan `TUTS`: 3 tot 5 stappen van `[titel, tekst, scène]`. Houd de tekst kort en leesbaar (één of twee zinnen) en bouw de scène met de bouwstenen `tA`, `tChip`, `tTap`, `tFlip`, `tPh` en de klassen `pi` (ploppen) en `ru` (omhoog schuiven) met een vertraging in `--d`. Het spel verschijnt dan vanzelf in de rij "Hoe werkt het?" op het beginscherm.
3. **Instellingen.** Zet standaardwaarden in `hostCreate` (`S.set`) en een terugval in `hostResume`. Toon de knoppen in `viewLobby`, net als `boerLobby()`. Verwerk ze in `A.set`.
4. **Ronde starten.** Geef in `pickType` het type terug en maak in `startRound` de ronde aan, net als `makeBoer`. Roep `bucket(naam, tekst)` aan, zodat de ronde in "Alles wat er gebeurd is" komt.
5. **Tijd en fases.** Een spel met fases krijgt een tick-functie die in de host-lus wordt aangeroepen (zie `boerTick`). Geef `1` terug als je iets hebt gedaan, `2` als er niets te doen was.
6. **Antwoorden.** Spelers sturen `act({t:'answer', v, ...})`. Verwerk dat in een eigen functie die `onAnswer` aanroept (zie `boerAnswer`). Controleer altijd of de speler mag antwoorden.
7. **Uitslag.** In `endRound` komt de uitslag. Gebruik `D(id, n, reden)` voor drinken (houdt rekening met intensiteit en "Ik moet nog rijden") en `G(id, n, reden)` voor uitdelen. Zet `res.mini = true` om het algemene uitslagscherm te gebruiken, en `res.revealAt` voor een onthulling met aftelling.
8. **Schermen.** Maak een `view<Naam>(r)` voor tijdens het spel en een case in `miniResView` voor de uitslag. Gebruik `head()`, `waitBox()`, `countLine()` en `inBox()`.
9. **Eindstand.** Kies in `viewEnd` welke tweede kolom past: uitgedeeld, strafpunten of punten.

## Regels voor het ontwerp

- Warm donkergrijs met amber als enige accent. Geen verlopen, gloed of emoji in knoppen en labels.
- Lijn-iconen via `ic('naam')`. De 3D-plaatjes via `art('naam')` alleen voor grote momenten.
- Geen uitroeptekens in de interface. Korte zinnen, geen punt achter knoppen of labels.
- Animaties met de vaste curve `var(--ease)`. Niets dat blijft bewegen.
- Telefoon eerst: alles moet werken op een scherm van 375 pixels breed.

## Effecten

Elk moment heeft een eigen animatie. Gebruik die in een nieuwe spelvorm in plaats van iets nieuws te verzinnen:

- `fxRound(titel, ondertitel)` bij een nieuwe ronde (gaat vanzelf via `fxState`, de tekst komt uit `roundTitle`)
- `hit(n)` toont het glas dat leegloopt en het aantal slokken dat naar je viltje vliegt (gaat vanzelf als je slokken krijgt)
- `fxSafe('Veilig')`, `fxGive(x, y)`, `fxGo()`, `fxTick(el)`, `fxJoin()`, `fxReveal()`, `fxWin()`, `fxBus()`
- Knoppen krijgen vanzelf een rimpeling vanaf je vinger
- Alles staat in de laag `#fx` en wordt overgeslagen als iemand minder beweging heeft ingesteld

## Speelkaarten

- Een spel met kaarten gebruikt één kaartspel van 52. Trek altijd via een functie zoals `busDraw`, die van de pot pakt en een kaart die al op tafel ligt overslaat.
- Laat de pot zien met `potHtml(aantal)`, op dezelfde speltafel als de kaarten.
- Geef een kaart een vlucht mee met het vierde argument van `cardHtml`: `'pot:sleutel'` vliegt van de pot naar zijn plek en draait om, `'self:sleutel'` draait om op de plek zelf. De sleutel moet uniek zijn per kaart per moment, dan speelt de animatie maar één keer.

## Cover maken

Gebruik deze prompt in ChatGPT en vervang het onderwerp. Lever een staande afbeelding aan en zet hem als `img/cover-<naam>.webp`.

```
One portrait image, 3:4, no text. Premium late-night bar style: a single hero object in glossy 3D,
lit by warm amber bar light from the upper left, soft realistic shadows, subtle gold accents,
deep almost black background with a faint <kleur> tint, softly vignetted. Subject: <onderwerp>.
```

## Testen

1. Start een lokale server in deze map en open `?net=local` in meerdere tabbladen. Elk tabblad is een speler.
2. Maak in elk tabblad een profiel en doe mee met de code van de host.
3. Speel de spelvorm helemaal uit tot de eindstand en kijk in de console of er fouten zijn.
4. Test ook: een speler die wegvalt, "Ik moet nog rijden" aan, en "Ronde opnieuw starten" in het menu.

## Vier Kanten

- 16 kaarten uit één kaartspel in een vierkant, de vier hoeken liggen open (`VK_POS`, `VK_CORNERS`).
- Wie aan de beurt is, tikt zelf een dichte kaart aan die naast een open kaart ligt (`vkCan`, `vkNb`). Eén open buur: hoger of lager dan die kaart. Twee open buren: binnen of buiten. Gelijk is fout.
- Je blijft aan de beurt tot je twee kaarten achter elkaar goed hebt, dan gaat de pot naar de volgende speler (`S.vk.cur`, `S.vk.streak`).
- Fout: één slok per open kaart die aan de gedraaide kaart vastzit, langs de rand en zonder onderbreking. De gedraaide kaart telt mee (`vkChain`). Precies die kaarten krijgen een nieuwe kaart uit de pot, dicht. Een hoek krijgt een nieuwe open kaart, zodat je er weer vanaf kunt spelen (`vkRelay`, `S.vk.lay`).
- Een vierkant is klaar als alle 16 kaarten open liggen. Het aantal beurten is dus niet vast.
- In de lobby kies je 1, 2 of 3 vierkanten (`S.set.vk`), elk vierkant begint met de vier hoeken open.

## Bier Roulette

- Zes glazen (`S.br.full`) en een dobbelsteen in de app. Om de beurt gooien (`nextOn`).
- Leeg glas gegooid: vullen. Vol glas gegooid: leegdrinken, daarna is het weer leeg.
- Een leeg gedronken glas telt in de stand als `BR_GLAS` (5) slokken.
- De dobbelsteen rolt eerst (`brFx`), pas daarna vult of leegt het glas en komt het drinkeffect (`r.revealAt`).

## U-Boten

- Geen beurten in de app: iedereen schenkt om en om aan tafel.
- In de app meld je alleen wie het shotje liet zinken of ernaast schonk. De host kan ook iemand anders aantikken.
- Die speler drinkt de U-boot leeg, telt als `UB_GLAS` (10) slokken. Daarna een nieuwe U-boot.
- In de lobby kies je 3, 5 of 8 U-boten (`S.set.ub`).

## Drinkopoly (het Slokkie-bordspel)

- Modus `bord`, rondetype `bd`. Alles staat in `index.html` onder `/* ---------- Slokkie Bordspel ---------- */` (logica `bd*`, weergave `viewBd`, animaties `bdAnimate`).
- Bord: `BD_BOARD` (40 vakjes), eigendommen in `BD_PROPS` met kleursets `BD_SETS`, soorten vakjes in `BD_T`. Kaarten per stapel in `BD_CARDS`, elk effect is een functie in `bdCardFx`.
- Drankvoorraad: `BD_DR` (categorieën en producten). De host kiest in de lobby wat er in huis is (`S.set.bd.stock`), alleen die dranken komen in kaarten en vragen. Drinken is nooit verplicht: overslaan of munten betalen kan altijd.
- Winnen: 5 trofeeën (`BD_TR_WIN`), daarna langs Start, daarna de finale winnen. Per rondje over het bord maximaal 2 trofeeën (`BD_TR_LAP`) tegen trofeeën farmen. Na het maximale aantal rondes wint wie de meeste trofeeën heeft, daarna reputatie en munten.
- De host is de baas over de spelstatus. De animatie (dobbelstenen, pion stap voor stap, camera, zoom op het vakje) draait op elke telefoon zelf vanuit `r.mvs`.
- Dronken ossenkar (`bdCanta`, `S.bd.canta.plan`): minstens twee keer per spel (eerste keer tussen ronde 2 en 4, tweede een paar rondes later), daarna 3% kans per beurt. Hij raakt precies één speler die niet op Start staat en zet die terug naar Start (geen startgeld, wel uit de gevangenis). Remsporen staan in `S.bd.skids` en verdwijnen binnen 30 seconden. Geluid: `SFX.canta` en `SFX.crash`.
- Willekeurige gebeurtenissen (`BD_EV`, `bdEvent`, `bdEvRun`): bij het begin van een beurt 17% kans, met gewichten (`w`), nooit twee keer dezelfde achter elkaar en minstens 2 beurten rust tussen twee gebeurtenissen. Geen gebeurtenis als de Canta die beurt al reed.
  - Uber: alle spelers die niet in de cel zitten gaan naar Start (geen startgeld), de gele auto rijdt buiten langs de rand en pikt iedereen op.
  - Kots-explosie (zeldzaam): één speler verliest 40 munten in de kotspot (`S.bd.pot`). Wie op Jackpot landt wint de hele pot.
  - Politiecontrole: blaastest met een opdracht (`BD_BLAAS`), de anderen stemmen. Gezakt (meer stemmen voor gezakt dan gehaald) is 2 rondes cel (`p.sit`): beurt uitzitten, een vrijkaart mag wel.
  - Kroegentocht (iedereen naar een café, geen huur), barman boos (-30), VIP-uitnodiging (VIP-pas: volgende huur gratis), verkeerde bestelling (-25), de rekening (iedereen 10 tot 40), DJ draait door (dansbattle, winnaar +60), katermodus (2 beurten één dobbelsteen), stamgast (+50), gratis rondje (iedereen +25).
- Kroegen (`BD_LOC`, `BD_NPC`): op Bruin café, Café, Biergarten, Speciaalbiercafé, Cocktailbar, Nachtclub en VIP-club praat in 55% van de gevallen eerst een gastheer met je (barman, biertapper, mixoloog, bartender). Poppetjes: `img/npc-barman.webp` (café en bier), `npc-bartender.webp` (cocktailbar en clubs), `npc-wout.webp` (politie), `npc-gast.webp` (de speler: dronken bestuurder bij Uber en Canta, kots, Steve-actie bij een gezakte blaastest). Pop-up op het bord: `bdFig`. Soms een vaste reactie (boete, bonus of kaart), anders kies je een opdracht of 'Laat maar'. Daarna gaat het vakje gewoon verder (kopen of huur). Quizvragen 40 munten en 1 reputatie, stemopdrachten geven een barmankaart (volgende huur half), VIP-pas, of een bier- of cocktailkaart (40 munten en 1 reputatie).
- Stemmen en spraakwolken: alleen dialogen en activiteiten (politie, gastheren, proost en trakteren, DJ-dansbattle) worden voorgelezen; wolkjes boven de pion via `bdBubble` liggen plat over het beeld. De rest is stil. Voorgelezen met de spraak van de telefoon (`say`, `VOICE`), per personage een andere toonhoogte, tempo en stem. Alleen als het geluid aan staat.
- Gastheren per kroeg (`BD_LOCN`): de portier en de DJ duiken ook op in cafés, biercafés en de cocktailbar. Portier: overtuigen, naam op de lijst, VIP-ingang. DJ: muziek valt stil (stemronde), refrein zingen, speciale ronde (`djx`: een ronde lang +1 slok op elke opdracht). Barman: ook proosten, iemand uitdagen (quizduel), kroegvraag of betalen en doorlopen. Biertapper: bierproeverij, bierkenner, speciale aanbieding. Een mislukte opdracht kost 2 tot 4 slokken.
- Slokmomenten (`BD_SL`, `bdSlokMoment`): na elke worp kan er een slokopdracht komen die past bij het vakje (kroeg, drankvakje, kans, sabotage, cel, start, huur). Soorten: zelf, iemand aanwijzen, drinkmaatje, iedereen, de rest, buren, de leider, de armste, de huisbaas, tafelronde van 10 of 12 (eerlijk verdeeld), stemronde, categorieën en een uitdaging tegen een ander (de groep stemt wie verloor). Laatste 14 opdrachten komen niet direct terug.
- Slokbalans: instelling Slokken (Punten, Rustig rond 3, Normaal rond 5 per speler per ronde) en Slokmomenten (vaak kleine slokjes of minder vaak iets meer). Het spel telt mee en stuurt bij naar het gemiddelde. Bij 4 of meer slokken nooit sterke drank of likeur in de tekst. Afkopen kan altijd: 5 munten per slok, naar de kotspot. Puntenvariant: niemand drinkt, elke slok kost 5 munten voor de kotspot. De rijmodus (max 4 per ronde) blijft gelden.
- Drankgebeurtenissen erbij: spontane ronde, de DJ kiest jou, rekening van de barman, gratis drankje, opdracht bij de deur (mislukt: 2 slokken en een beurt overslaan), proeverij, verdwaald (beurt overslaan), bonusbeurt, toost op de leider, stemronde. VIP-uitnodiging: je mag iemand meenemen. Duel verloren en fout bij een drankvraag kosten nu ook slokken.
- Ontwerp: alle vakjes liggen op dezelfde marmeren tegel (`img/bt-prop.webp`) met een gekleurde naamband en een 3D-plaatje (`img/bd-*.webp`).

## Ik snap er geen bal van
- Iedereen krijgt hetzelfde geheime woord (snapwoorden.js, 441 woorden met een lijkend woord en een categorie).
- Varianten: Imposter (geen woord, wel de categorie), Mr. Snap er geen bal van (krijgt het lijkende woord en weet het niet), Allebei (vanaf 4 spelers), Chaos (elke ronde willekeurig).
- Om de beurt één woord hardop, de app kiest wie begint (nooit de imposter). Daarna stemt iedereen.
- Meeste stemmen op een nep-speler: die drinkt 3. Anders drinkt iedereen die verkeerd stemde 2 en delen de nep-spelers elk 2 uit. Gelijke stemmen: niemand gepakt.

## De Hofschilder (hs)

NEWG-spel in cat hof, instelling S.set.hs (raad of bood) en S.set.hsr (1 of 2 keer schilderen).
Lijnen gaan als {k,c,w,p} naar de host, p = punten op een bord van 1000, per getal 2 tekens base 36. De host pusht hooguit elke 150 ms (raad) of 300 ms (bood).
De Boodschapper: in stap s werkt speler j aan verhaal (j - s) mod n, dus niemand krijgt hetzelfde verhaal twee keer. Stap 0 schrijven, oneven stappen schilderen, even stappen beschrijven.
Slokken: raad: gemist 2, eerste goed deelt 2 uit, niemand goed dan schilder 3. Bood: per verhaal drinkt de meest gekozen verpester 3, mooiste tekenaar deelt 2 uit.
Kaartplaatje img/b-hs.webp is tijdelijk, mag vervangen worden door een eigen ontwerp (900x240).
