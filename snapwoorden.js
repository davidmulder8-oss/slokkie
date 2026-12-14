/* Slokkie: Ik snap er geen bal van. 400 woorden.
   Per regel: woord | een woord dat erop lijkt (voor Mr. Snap er geen bal van) | categorie (de hint voor de imposter) */
(function(){
  const raw = `
pizza|lasagne|Eten
patat|kroket|Eten
hamburger|hotdog|Eten
spaghetti|macaroni|Eten
pannenkoek|poffertjes|Eten
stroopwafel|speculaas|Eten
kaas|boter|Eten
appel|peer|Eten
banaan|mango|Eten
aardbei|framboos|Eten
sushi|loempia|Eten
taart|cupcake|Eten
chocolade|drop|Eten
popcorn|chips|Eten
ijsje|milkshake|Eten
soep|stamppot|Eten
boterham|tosti|Eten
ei|spek|Eten
kip|kalkoen|Eten
haring|kibbeling|Eten
frikandel|bitterbal|Eten
oliebol|appelflap|Eten
pindakaas|hagelslag|Eten
broccoli|bloemkool|Eten
wortel|komkommer|Eten
tomaat|paprika|Eten
ui|knoflook|Eten
aardappel|rijst|Eten
taco|burrito|Eten
croissant|stokbrood|Eten
muesli|cornflakes|Eten
yoghurt|kwark|Eten
honing|jam|Eten
ketchup|mayonaise|Eten
nacho|tortilla|Eten
kebab|shoarma|Eten
pinda|cashewnoot|Eten
druif|kers|Eten
ananas|kokosnoot|Eten
watermeloen|meloen|Eten
bier|radler|Drinken
wijn|champagne|Drinken
cola|sinas|Drinken
koffie|thee|Drinken
water|spa rood|Drinken
wodka|gin|Drinken
whisky|rum|Drinken
tequila|sambuca|Drinken
jenever|likeur|Drinken
cocktail|mocktail|Drinken
shotje|kurk|Drinken
energiedrank|sportdrank|Drinken
sinaasappelsap|appelsap|Drinken
chocomel|warme melk|Drinken
smoothie|milkshake|Drinken
glühwein|bisschopswijn|Drinken
sangria|bowl|Drinken
mojito|pina colada|Drinken
ijsthee|limonade|Drinken
cappuccino|latte|Drinken
hond|wolf|Dieren
kat|tijger|Dieren
paard|ezel|Dieren
koe|stier|Dieren
varken|everzwijn|Dieren
schaap|geit|Dieren
haan|eend|Dieren
olifant|neushoorn|Dieren
giraf|zebra|Dieren
leeuw|luipaard|Dieren
aap|gorilla|Dieren
beer|panda|Dieren
haai|dolfijn|Dieren
walvis|zeehond|Dieren
krokodil|slang|Dieren
kikker|pad|Dieren
uil|adelaar|Dieren
pinguin|zeemeeuw|Dieren
papegaai|kanarie|Dieren
konijn|cavia|Dieren
muis|rat|Dieren
egel|eekhoorn|Dieren
vos|das|Dieren
hert|eland|Dieren
vlinder|libel|Dieren
bij|wesp|Dieren
mier|spin|Dieren
mug|vlieg|Dieren
slak|worm|Dieren
octopus|kwal|Dieren
kreeft|krab|Dieren
goudvis|karper|Dieren
kameel|lama|Dieren
kangoeroe|koala|Dieren
vleermuis|mot|Dieren
schildpad|hagedis|Dieren
flamingo|ooievaar|Dieren
hamster|fret|Dieren
zwaan|gans|Dieren
nijlpaard|tapir|Dieren
dokter|verpleegkundige|Beroepen
politieagent|boa|Beroepen
brandweerman|ambulancebroeder|Beroepen
leraar|docent|Beroepen
kok|bakker|Beroepen
kapper|schoonheidsspecialist|Beroepen
piloot|stewardess|Beroepen
boer|tuinman|Beroepen
timmerman|loodgieter|Beroepen
advocaat|rechter|Beroepen
tandarts|orthodontist|Beroepen
dierenarts|dierenverzorger|Beroepen
postbode|pakketbezorger|Beroepen
buschauffeur|taxichauffeur|Beroepen
barman|ober|Beroepen
dj|zanger|Beroepen
voetballer|scheidsrechter|Beroepen
astronaut|wetenschapper|Beroepen
fotograaf|cameraman|Beroepen
journalist|nieuwslezer|Beroepen
schilder|beeldhouwer|Beroepen
monteur|elektricien|Beroepen
soldaat|bewaker|Beroepen
youtuber|influencer|Beroepen
goochelaar|clown|Beroepen
visser|matroos|Beroepen
slager|visboer|Beroepen
kassamedewerker|vakkenvuller|Beroepen
portier|uitsmijter|Beroepen
koning|president|Beroepen
strand|zwembad|Plekken
bos|park|Plekken
kroeg|discotheek|Plekken
school|universiteit|Plekken
ziekenhuis|apotheek|Plekken
supermarkt|markt|Plekken
bioscoop|theater|Plekken
vliegveld|treinstation|Plekken
camping|vakantiepark|Plekken
dierentuin|kinderboerderij|Plekken
pretpark|kermis|Plekken
museum|bibliotheek|Plekken
kerk|kasteel|Plekken
stadion|sporthal|Plekken
sportschool|sauna|Plekken
restaurant|snackbar|Plekken
hotel|hostel|Plekken
kantoor|fabriek|Plekken
gevangenis|politiebureau|Plekken
festival|concert|Plekken
skibaan|ijsbaan|Plekken
woestijn|savanne|Plekken
berg|vulkaan|Plekken
eiland|schiereiland|Plekken
grot|tunnel|Plekken
boerderij|stal|Plekken
haven|jachthaven|Plekken
zolder|kelder|Plekken
badkamer|wc|Plekken
keuken|bijkeuken|Plekken
slaapkamer|logeerkamer|Plekken
tuin|balkon|Plekken
lift|roltrap|Plekken
tankstation|garage|Plekken
casino|speelhal|Plekken
kapsalon|nagelstudio|Plekken
begraafplaats|crematorium|Plekken
bowlingbaan|minigolf|Plekken
escaperoom|lasergame|Plekken
studentenhuis|flat|Plekken
voetbal|hockey|Sport
tennis|padel|Sport
basketbal|volleybal|Sport
zwemmen|duiken|Sport
schaatsen|skiën|Sport
fietsen|spinning|Sport
hardlopen|wandelen|Sport
boksen|kickboksen|Sport
golf|minigolf|Sport
darten|biljarten|Sport
bowlen|jeu de boules|Sport
surfen|kitesurfen|Sport
snowboarden|skateboarden|Sport
paardrijden|polo|Sport
klimmen|boulderen|Sport
yoga|pilates|Sport
judo|karate|Sport
roeien|kanoën|Sport
handbal|korfbal|Sport
honkbal|softbal|Sport
rugby|american football|Sport
tafeltennis|badminton|Sport
formule 1|karten|Sport
dansen|zumba|Sport
turnen|trampolinespringen|Sport
schaken|dammen|Sport
zeilen|windsurfen|Sport
waterpolo|synchroonzwemmen|Sport
marathon|triatlon|Sport
gewichtheffen|crossfit|Sport
bank|fauteuil|In huis
bed|hangmat|In huis
tafel|bureau|In huis
stoel|kruk|In huis
lamp|kaars|In huis
televisie|laptop|In huis
koelkast|vriezer|In huis
oven|magnetron|In huis
wasmachine|droger|In huis
stofzuiger|bezem|In huis
spiegel|raam|In huis
kussen|deken|In huis
douche|bad|In huis
tandenborstel|kam|In huis
handdoek|badjas|In huis
klok|wekker|In huis
deur|poort|In huis
sleutel|slot|In huis
schaar|mes|In huis
vork|lepel|In huis
bord|kom|In huis
glas|beker|In huis
pan|wok|In huis
broodrooster|tosti-ijzer|In huis
waterkoker|koffiezetapparaat|In huis
gordijn|rolluik|In huis
tapijt|deurmat|In huis
schilderij|poster|In huis
boekenkast|kledingkast|In huis
afstandsbediening|spelcomputer|In huis
telefoon|tablet|Spullen
oordopjes|koptelefoon|Spullen
portemonnee|handtas|Spullen
rugzak|koffer|Spullen
paraplu|regenjas|Spullen
zonnebril|bril|Spullen
horloge|armband|Spullen
ketting|oorbel|Spullen
ring|piercing|Spullen
pen|potlood|Spullen
schrift|agenda|Spullen
boek|tijdschrift|Spullen
camera|verrekijker|Spullen
aansteker|lucifer|Spullen
zaklamp|lantaarn|Spullen
batterij|oplader|Spullen
dobbelsteen|speelkaart|Spullen
ballon|slinger|Spullen
cadeau|kaart|Spullen
knuffel|pop|Spullen
lego|puzzel|Spullen
frisbee|boemerang|Spullen
speelgoedauto|treinbaan|Spullen
tent|slaapzak|Spullen
hamer|schroevendraaier|Spullen
ladder|trap|Spullen
emmer|gieter|Spullen
plakband|lijm|Spullen
parfum|deodorant|Spullen
lippenstift|mascara|Spullen
auto|busje|Vervoer
fiets|scooter|Vervoer
bus|tram|Vervoer
trein|metro|Vervoer
vliegtuig|helikopter|Vervoer
boot|kano|Vervoer
cruiseschip|veerboot|Vervoer
motor|brommer|Vervoer
taxi|uber|Vervoer
vrachtwagen|tractor|Vervoer
step|skateboard|Vervoer
raket|ufo|Vervoer
luchtballon|zeppelin|Vervoer
kinderwagen|rolstoel|Vervoer
ambulance|brandweerauto|Vervoer
politieauto|legertruck|Vervoer
camper|caravan|Vervoer
bakfiets|tandem|Vervoer
paardenkoets|slee|Vervoer
waterscooter|speedboot|Vervoer
jas|vest|Kleding
trui|hoodie|Kleding
spijkerbroek|joggingbroek|Kleding
korte broek|zwembroek|Kleding
jurk|rok|Kleding
t-shirt|polo|Kleding
overhemd|blouse|Kleding
sokken|panty|Kleding
sneakers|slippers|Kleding
laarzen|pumps|Kleding
pet|muts|Kleding
sjaal|stropdas|Kleding
handschoenen|wanten|Kleding
bikini|badpak|Kleding
pyjama|onesie|Kleding
pak|smoking|Kleding
riem|bretels|Kleding
onderbroek|boxershort|Kleding
regenlaars|klompen|Kleding
cowboyhoed|bolhoed|Kleding
verjaardag|jubileum|Feest
bruiloft|verloving|Feest
kerst|sinterklaas|Feest
oudjaarsavond|nieuwjaarsdag|Feest
carnaval|halloween|Feest
koningsdag|bevrijdingsdag|Feest
pasen|pinksteren|Feest
vrijgezellenfeest|babyshower|Feest
diploma-uitreiking|examenfeest|Feest
barbecue|picknick|Feest
huisfeest|tuinfeest|Feest
karaoke|playbackshow|Feest
beerpong|flip cup|Feest
vuurwerk|sterretje|Feest
confetti|serpentine|Feest
taart aansnijden|kaarsjes uitblazen|Feest
afterparty|indrinken|Feest
silent disco|foute party|Feest
kroegentocht|stapavond|Feest
kater|hoofdpijn|Feest
zon|maan|Natuur
regen|hagel|Natuur
sneeuw|ijs|Natuur
onweer|storm|Natuur
regenboog|zonsondergang|Natuur
wolk|mist|Natuur
boom|struik|Natuur
roos|tulp|Natuur
zonnebloem|madelief|Natuur
gras|mos|Natuur
zee|meer|Natuur
rivier|beek|Natuur
waterval|fontein|Natuur
zand|klei|Natuur
steen|rots|Natuur
ster|planeet|Natuur
vuur|kampvuur|Natuur
blad|tak|Natuur
paddenstoel|eikel|Natuur
cactus|vetplant|Natuur
neus|mond|Lichaam
oog|wenkbrauw|Lichaam
oor|wang|Lichaam
hand|voet|Lichaam
knie|elleboog|Lichaam
haar|baard|Lichaam
tand|tong|Lichaam
hart|longen|Lichaam
buik|rug|Lichaam
vinger|teen|Lichaam
harry potter|lord of the rings|Films en series
titanic|pirates of the caribbean|Films en series
de lion king|frozen|Films en series
shrek|toy story|Films en series
spongebob|de smurfen|Films en series
friends|how i met your mother|Films en series
la casa de papel|squid game|Films en series
star wars|star trek|Films en series
james bond|mission impossible|Films en series
batman|spiderman|Films en series
de mol|wie is de mol|Films en series
goede tijden slechte tijden|thuis|Films en series
temptation island|love island|Films en series
boer zoekt vrouw|b&b vol liefde|Films en series
the voice|idols|Films en series
netflix|youtube|Media
instagram|tiktok|Media
whatsapp|snapchat|Media
spotify|radio|Media
podcast|luisterboek|Media
selfie|groepsfoto|Media
meme|gif|Media
like|volger|Media
emoji|sticker|Media
videobellen|spraakbericht|Media
playstation|xbox|Games
fortnite|minecraft|Games
fifa|rocket league|Games
mario|sonic|Games
tetris|pac-man|Games
monopoly|risk|Games
uno|pesten|Games
poker|blackjack|Games
schaakbord|dambord|Games
jenga|twister|Games
pictionary|hints|Games
kwartet|memory|Games
verstoppertje|tikkertje|Games
knikkeren|hinkelen|Games
escape game|puzzeljacht|Games
amsterdam|rotterdam|Steden
parijs|londen|Steden
new york|los angeles|Steden
rome|venetie|Steden
barcelona|madrid|Steden
berlijn|munchen|Steden
ibiza|mallorca|Steden
dubai|las vegas|Steden
tokio|seoel|Steden
brussel|antwerpen|Steden
gitaar|ukelele|Muziek
piano|keyboard|Muziek
drumstel|cajon|Muziek
trompet|saxofoon|Muziek
viool|cello|Muziek
microfoon|speaker|Muziek
rap|hiphop|Muziek
techno|house|Muziek
carnavalskraker|smartlap|Muziek
koor|band|Muziek
geld|creditcard|Overig
pinautomaat|kassa|Overig
loterij|kraslot|Overig
spook|zombie|Overig
heks|tovenaar|Overig
draak|eenhoorn|Overig
robot|cyborg|Overig
superheld|schurk|Overig
piraat|ridder|Overig
prinses|koningin|Overig
engel|duivel|Overig
sneeuwpop|zandkasteel|Overig
kerstboom|paasei|Overig
schatkist|goudstaaf|Overig
tijdmachine|teleporter|Overig
dagboek|liefdesbrief|Overig
eerste date|blind date|Overig
ex|crush|Overig
schoonmoeder|tante|Overig
baby|peuter|Overig
oma|opa|Overig
buurman|huisgenoot|Overig
beste vriend|broer|Overig
leraar gym|mentor|Overig
huiswerk|proefwerk|Overig
rijbewijs|paspoort|Overig
sollicitatie|ontslag|Overig
salaris|zakgeld|Overig
vakantie|weekendje weg|Overig
wekker snoozen|uitslapen|Overig
`;
  window.SLOKKIE_SNAP = raw.trim().split('\n').map(l => { const [w, s, c] = l.split('|'); return {w, s, c}; });
})();
