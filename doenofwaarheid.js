/* Slokkie – Doen of Waarheid. Losse datasets, los van de schermen.
   Elke vraag of opdracht: {id, t: tekst, rad: true als het rad een speler van het andere geslacht kiest,
   kies: true als de speler zelf iemand van het andere geslacht kiest,
   s: strafslokken bij overslaan (1–12, hoe pittiger hoe meer)}
   waarheidNormaal / doenNormaal / waarheidSpicy / doenSpicy
*/
(function(){
  const mk = (pre, list, rad, sips) => list.map((t, i) => ({id: pre + (i + 1), t, rad: typeof rad === 'function' ? rad(i) : !!rad, s: Math.max(1, Math.min(12, (sips && sips[i]) || 2))}));
  window.SLOKKIE_DOW = {
    waarheidNormaal: mk('wn', [
      "Wie in deze groep vertrouw je het minst?",
      "Wat is het grootste geheim dat je momenteel bewaart?",
      "Op wie uit deze groep heb je ooit een andere indruk gehad dan je liet merken?",
      "Wat is de grootste leugen die je ooit tegen een vriend hebt verteld?",
      "Wie uit deze groep zou jij absoluut niet als partner willen?",
      "Wat is iets waar je je diep voor schaamt?",
      "Heb je ooit achter iemands rug om iets verteld wat je nooit had mogen vertellen?",
      "Wie uit deze groep kent jou eigenlijk het minst goed?",
      "Wat is je grootste onzekerheid die bijna niemand kent?",
      "Heb je ooit iemand bewust aan het lijntje gehouden?",
      "Wat is het pijnlijkste dat iemand ooit tegen je heeft gezegd?",
      "Welke vriendschap mis je eigenlijk nog steeds?",
      "Wat is iets wat je nooit aan je ouders zou durven vertellen?",
      "Wie uit deze groep zou volgens jou het snelst vreemdgaan?",
      "Heb je ooit gevoelens gehad voor iemand die je absoluut niet leuk mocht vinden?",
      "Wat is de grootste fout die je in een relatie hebt gemaakt?",
      "Wanneer heb je voor het laatst gedaan alsof alles goed ging terwijl dat niet zo was?",
      "Wie uit deze groep zou jij als eerste bellen als je in de grootste problemen zat?",
      "Wat is iets wat je over jezelf probeert te verbergen voor de buitenwacht?",
      "Als je één persoon uit deze groep iets heel eerlijks mocht vertellen zonder enige gevolgen, wie zou dat zijn en wat zou je zeggen?"
    ], false, [4,5,3,3,4,4,3,2,4,3,3,2,4,5,4,4,2,1,3,4]),
    doenNormaal: mk('dn', [
      "Laat je meest recente zoekopdracht op je telefoon zien aan de groep.",
      "Geef iemand uit de groep een volledig eerlijke eerste indruk.",
      "Vertel iedereen wat je echte eerste indruk van iedere speler was toen je ze voor het eerst zag.",
      "Laat de groep een speler aanwijzen wiens vraag je nu direct volledig eerlijk moet beantwoorden.",
      "Vertel een verhaal over jezelf waar je normaal gesproken je mond over houdt.",
      "Geef drie spelers uit de groep een compliment én één oprecht verbeterpunt.",
      "Vertel wie uit de groep jou tot nu toe het meest heeft verrast (in positieve of negatieve zin).",
      "Beschrijf je grootste blunder ooit alsof het een serieus nieuwsbericht is.",
      "Laat de groep unaniem een nieuwe bijnaam voor je bedenken die je de rest van de avond moet dragen.",
      "Vertel vijf feiten over jezelf die vrijwel niemand in deze kamer over jou weet."
    ], i => i === 1, [4,3,4,4,3,2,2,1,2,2]),
    waarheidSpicy: mk('ws', [
      "Wat is de allerlaatste keer dat je hebt gemasturbeerd, en waar of in welke situatie was dat?",
      "Heb je weleens stiekem gefantaseerd over iemand die hier nu in deze ruimte aanwezig is? Zo ja, wie?",
      "Wat is het meest bizarre of vreemde waar je ooit geil van bent geworden (een 'guilty pleasure' op seksueel vlak)?",
      "Als je nu met één persoon uit deze kamer ongegeneerd de slaapkamer in zou moeten duiken, wie zou je kiezen en waarom?",
      "Wat is de langste tijd dat je het zonder seks hebt moeten doen, en hoe frustrerend was dat voor je?",
      "Heb je weleens een sexdream gehad over iemand van wie je dat absoluut niet kon verwachten? Wie was dat?",
      "Wat is de gekste of meest onhandige plek waar je ooit seks hebt gehad (of hebt geprobeerd te hebben)?",
      "Als je partner of date zou zeggen: \"Vannacht mag alles, zolang het maar geheim blijft,\" wat zou je dan als eerste willen proberen?",
      "Heb je weleens een sext gestuurd naar de verkeerde persoon? Wat stond erin en hoe heb je dat opgelost?",
      "Wat is jouw absolute dealbreaker op seksueel vlak; iets waar je echt helemaal niet van houdt in bed?",
      "Wat is het meest beschamende of gênante moment dat je hebt meegemaakt tijdens het daten of zoenen?",
      "Heb je weleens gedaan alsof je klaarkwam (fake orgasm) terwijl dat helemaal niet zo was? Bij wie en waarom?",
      "Hoe oud was je toen je voor het eerst porno keek, en wat voor soort video was dat?",
      "Welk lichaamsdeel van het andere geslacht trekt jouw aandacht als eerste zodra je iemand binnen ziet komen?",
      "Wat is de stoutste gedachte die je weleens hebt gehad tijdens een saaie les, college of op je werk?",
      "Heb je weleens een crush gehad op een leraar, baas of een ouder iemand die ver boven je leeftijd stond?",
      "Wat is de grootste misvatting die mensen over jouw bedleven of romantische kant hebben?",
      "Heb je weleens iemands telefoon of chatgeschiedenis doorgesnuffeld uit pure jaloezie of nieuwsgierigheid?",
      "Wat is de smerigste of meest onromantische reden waarom een date voor jou direct volledig verpest was?",
      "Hoe vaak per week denk je gemiddeld aan seks of intieme dingen?",
      "Wat vind je zelf je allerbeste fysieke eigenschap om het andere geslacht te verleiden?",
      "Wat is het meest extreme bedrog of de ergste flirtpoging die je weleens achter iemands rug om hebt gedaan?",
      "Heb je weleens iets online gekocht (zoals speeltjes of lingerie) dat je angstvallig voor je familie of vrienden verborgen houdt?",
      "Wat is het meest bizarre gerucht dat je ooit over jezelf hebt gehoord (of dat je zelf hebt rondverteld)?",
      "Als je morgen wakker zou worden als iemand van het andere geslacht, wat is het allereerste dat je zou gaan uitproberen?",
      "Wat is de meest stompzinnige reden waarom je ooit iemands hart hebt gebroken of een relatie hebt verbroken?",
      "Heb je weleens naakt voor de webcam gestaan of foto's van jezelf gedeeld die je eigenlijk liever had willen wissen?",
      "Wat is het meest gênante geluid of voorval dat je ooit hebt meegemaakt tijdens een intiem moment met iemand?",
      "Welke ex of eerdere fling zou je het liefst stiekem nog een keer willen ontmoeten voor een afspraakje achteraf?",
      "Wat is de meest extreme versierpoging die iemand ooit bij jou heeft geprobeerd, en werkte het?",
      "Als je een week lang de kledingstijl van het andere geslacht moest dragen, hoe zou dat eruitzien?",
      "Wat is het meest waardevolle of persoonlijke geheim dat je tot op de dag van vandaag voor je ouders verborgen houdt?",
      "Wat is de grootste som geld die je weleens hebt uitgegeven aan iets stoms of totaal onnodigs?",
      "Heb je weleens een volledig gesprek gevoerd terwijl je stomdronken was en je de volgende dag absoluut niets meer wist?",
      "Wat is de meest bizarre eis of voorwaarde die je ooit hebt gehad voor een toekomstige partner?",
      "Als je partner of crush je telefoon zou ontgrendelen en door je foto's zou scrollen, wat zou de paniekfactor dan zijn op een schaal van 1 tot 10?",
      "Wat is het stoutste ding dat je weleens in het openbaar (buiten) hebt gedaan?",
      "Heb je weleens gevoelens gehad voor de partner van een goede vriend of vriendin?",
      "Wat is de lelijkste gewoonte die je hebt als je alleen thuis bent en niemand je ziet?",
      "Wat is het meest intense of gevaarlijke moment waarop je bijna bent betrapt tijdens iets wat absoluut niet mocht?"
    ], false, [12,11,10,11,7,9,9,9,8,7, 5,10,10,6,7,6,7,6,5,7, 5,9,9,5,8,6,12,8,8,5, 3,7,3,4,5,7,10,10,4,8]),
    doenSpicy: mk('ds', [
      "Kies zelf de knapste persoon van het andere geslacht, neem die persoon mee naar een andere kamer (of een rustig hoekje) en praat daar precies één minuut lang samen in stilte verder (geen woorden, alleen oogcontact en glimlachen).",
      "Laat de persoon die uit het rad komt je in je nek bijten op een plek naar keuze, en houd dat tien seconden vast zonder geluid te maken.",
      "Fluister de meest ongepaste of erotische gedachte die je vandaag hebt gehad in het oor van de persoon die uit het rad komt.",
      "Ga voor een periode van twee minuten op schoot zitten bij de persoon van het andere geslacht die uit het rad naar voren komt.",
      "Doe een sensuele striptease van één kledingstuk (bijv. jas, vest, schoenen of sokken) terwijl je recht in de ogen kijkt van degene die door het rad is geselecteerd.",
      "Laat de persoon die uit het rad komt een ijsblokje over je blote hals en sleutelbeen laten glijden tot het gesmolten is.",
      "Geef de persoon van het andere geslacht die uit het rad komt een intense handmassage van een minuut, waarbij je heel bewust de binnenkant van hun handpalm streelt.",
      "Laat de speler van het andere geslacht die uit het rad komt je een minuut lang masseren op je schouders.",
      "Speel een zo verleidelijk mogelijk rollenspel alsof jij en de persoon uit het rad op een superromantische eerste date in een duur restaurant zitten.",
      "Laat de persoon die uit het rad komt een voorwerp (bijv. pen of vinger) heel langzaam langs je lippen halen, alsof het een cocktailrietje is.",
      "Geef de persoon van het andere geslacht die uit het rad komt een plagerige knipoog en zeg met je meest zwoele stem: \"Jij en ik, straks na het spel.\"",
      "Ga oog in oog staan met de persoon die het rad selecteert op minder dan 5 centimeter afstand gedurende tien seconden zonder te lachen.",
      "Neem een slok drinken, maar laat de persoon die uit het rad komt het glas vasthouden en je voeden/aanwijzen hoe snel je moet drinken.",
      "Zeg hardop één ding dat je fysiek het allerknapst vindt aan de persoon die het rad voor je heeft uitgekozen.",
      "Geef de persoon die uit het rad komt een compliment over een lichaamsdeel dat normaal gesproken bedekt is door kleding.",
      "Sluit je ogen. Laat de persoon die uit het rad komt je gezicht aanraken met hun vingers om te raden hoe je kijkt, terwijl jij probeert om niet te lachen of te hijgen.",
      "Maak een foto van je eigen lippen alsof je klaar bent om te kussen en laat de persoon uit het rad beoordelen of hij verleidelijk genoeg is.",
      "Speel een minuut lang de 'bodyguard' van de persoon die uit het rad komt: je mag niet van hun zijde wijken en moet elke vorm van contact met anderen blokkeren.",
      "Laat de persoon van het andere geslacht die uit het rad komt je haar borstelen of door je haren woelen met hun vingers voor de duur van één volle minuut.",
      "Geef de persoon die door het rad wordt aangewezen een knuffel die minstens twintig seconden duurt, inclusief diep ademhalen in hun nek."
    ], true, [6,10,9,8,9,10,6,5,6,9, 4,5,4,4,8,7,5,3,5,7])
  };
  // Extreme Spicy (geheime modus): [titel, tekst, strafslokken, rad: met de andere speler, event]
  const ex = (pre, list) => list.map(([ti, t, s, rad, ev], i) => ({id: pre + (i + 1), ti, t, s, rad: !!rad, ev: ev || null}));
  window.SLOKKIE_DOW.waarheidExtreem = ex('wx', [
    ["Secret Attraction", "Vind je de andere speler aantrekkelijk? Wat vind je het aantrekkelijkst?", 6, 1],
    ["One Night", "Met wie uit deze groep zou je wel eens een avontuurtje in bed willen hebben? Iedereen moet die persoon kennen.", 9],
    ["Forbidden Thoughts", "Heb je ooit seksuele gedachten gehad over iemand waarvan je dat absoluut niet verwachtte?", 8],
    ["Your Type", "Omschrijf je ideale bedpartner. Hoeveel eigenschappen heeft de andere speler?", 6, 1],
    ["Secret Crush", "Op wie uit deze groep zou je het liefst een keer op date gaan?", 8],
    ["The Honest Answer", "Zou je de andere speler buiten dit spel ook mee uit vragen?", 6, 1],
    ["Wildest Fantasy", "Wat is de meest gewaagde seksuele fantasie die je ooit hebt gehad?", 8],
    ["Hidden Desire", "Wat zou je heel graag een keer willen proberen, maar heb je nog nooit durven voorstellen?", 8],
    ["Unexpected Attraction", "Ben je ooit aangetrokken geweest tot iemand waarvan niemand het verwachtte?", 6],
    ["Choose Someone", "Als je met één persoon uit deze groep een romantisch weekend weg moest, wie zou je kiezen?", 8],
    ["No Limits", "Wat zou je in een relatie of tijdens intimiteit absoluut een keer willen proberen?", 8],
    ["The Secret Kiss", "Met wie uit deze groep zou je het liefst een keer willen zoenen?", 8]
  ]);
  window.SLOKKIE_DOW.doenExtreem = ex('dx', [
    ["The Hickey Challenge", "Geef de andere speler een kus in de nek.", 9, 1],
    ["Your Biggest Fantasy", "Vertel elkaar welke seksuele fantasie je het liefst samen zou willen uitproberen.", 8, 1],
    ["The Room", "Ga samen met de andere speler naar een aparte kamer. Daar krijgen jullie geheime opdrachten die de groep niet ziet.", 8, 1, "room"],
    ["The Bedroom Wishlist", "Vertel elkaar drie dingen die je aantrekkelijk of spannend zou vinden om samen te doen.", 7, 1],
    ["Keep It Secret", "Vertel elkaar iets over je seksleven dat je normaal nooit aan iemand in deze groep zou vertellen.", 7, 1],
    ["The Next Step", "Bespreek samen wat jullie zouden willen dat er gebeurt als jullie na het spel nog met z'n tweeën zijn.", 6, 1],
    ["Close Call", "Geef de andere speler een langzame kus op de wang, zo dicht mogelijk bij de mondhoek.", 9, 1],
    ["The Temptation", "Probeer de andere speler één minuut lang te verleiden zonder diegene aan te raken.", 6, 1],
    ["The Secret Desire", "Fluister in het oor van de andere speler wat je op dit moment het liefst met diegene zou willen doen.", 7, 1],
    ["No Blushing", "Vertel elkaar om de beurt iets heel pikants. Degene die als eerste begint te lachen, verliest.", 6, 1]
  ]);
  // geheime opdrachten in de kamer: alleen de twee spelers zien ze
  window.SLOKKIE_DOW.kamer = [
    "Kijk elkaar tien seconden recht in de ogen zonder te lachen.",
    "Fluister elkaar een compliment in het oor.",
    "Geef elkaar een kus op de wang.",
    "Geef de ander een knuffel van twintig seconden.",
    "Vertel elkaar eerlijk wat je als eerste aan de ander opviel.",
    "Dans samen langzaam op een nummer dat alleen in je hoofd speelt.",
    "Vertel elkaar eerlijk of je de ander zou zoenen.",
    "Geef de ander een kus in de nek.",
    "Bedenk samen een geheim dat jullie de groep nooit gaan vertellen.",
    "Bedenk samen een verhaal over wat er hier gebeurde, om straks aan de groep te vertellen.",
    "Ruil een kledingstuk, zoals je jas, pet of trui, en kom zo terug bij de groep.",
    "Vertel elkaar iets wat je nooit in de groep zou durven zeggen.",
    "Houd elkaars hand vast tot de volgende opdracht.",
    "Zeg de ander wat je het mooiste aan hem of haar vindt.",
    "Ga zo dicht bij elkaar staan dat jullie neuzen elkaar bijna raken, en houd dat vijf seconden vol."
  ];
  // de knapste persoon kies je zelf (uit het andere geslacht), dus geen rad
  // en is de pittigste opdracht: 16 slokken, de enige uitzondering op het maximum van 12
  Object.assign(window.SLOKKIE_DOW.doenSpicy[0], {rad:false, kies:true, s:16});
})();
