// Bouwt losse SEO-pagina's voor slokkiespel.nl uit de inhoud van de app.
// Gebruik: node tools/seo-bouw.js .   (vanuit de Slokkie-map, na nieuwe spellen of vragen)
const fs = require('fs'), path = require('path');
const ROOT = process.argv[2], SITE = 'https://slokkiespel.nl', TODAY = new Date().toISOString().slice(0, 10);
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

// spellen en regels uit index.html
const MODES = {};
for (const m of html.matchAll(/^  (\w+):\s*\{l:'((?:[^'\\]|\\.)*)', d:'((?:[^'\\]|\\.)*)'/gm)) MODES[m[1]] = {l: m[2].replace(/\\'/g, "'"), d: m[3].replace(/\\'/g, "'")};
const rs = html.indexOf('const RULES = {'), re = html.indexOf('\n};', rs);
const RULES = Function('return ' + html.slice(rs + 'const RULES = '.length, re + 2))();
global.window = {};
for (const f of ['vragen.js', 'vragen-extra.js', 'doenofwaarheid.js']) Function('window', fs.readFileSync(path.join(ROOT, f), 'utf8'))(global.window);
const V = window.SLOKKIE_VRAGEN, D = window.SLOKKIE_DOW;

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

const SLUG = {bus:'bussen', bord:'drinkopoly', boer:'boer-en-boerinnen', vier:'vier-kanten', br:'bier-roulette', ub:'u-boten', rad:'het-rad', wof:'wel-of-niet', dow:'doen-of-waarheid', snap:'imposteren', mini:'minigames', classic:'slokkie-quiz', hof:'het-hof', kist:'de-schatkist', veil:'de-veiling', rt:'riddertoernooi'};
const ORDER = ['bus', 'bord', 'boer', 'vier', 'br', 'ub', 'rad', 'wof', 'dow', 'snap', 'classic', 'mini', 'hof', 'kist', 'veil', 'rt'];
const LISTS = [
  {f:'ik-heb-nog-nooit-vragen', t:'Ik heb nog nooit vragen', h:`${V.never.length} Ik heb nog nooit vragen voor een drankspel`, d:`${V.never.length} leuke en gewaagde Ik heb nog nooit vragen voor een avond met vrienden. Heb je het wel gedaan, dan drink je.`, intro:'Iemand leest een zin voor die begint met "Ik heb nog nooit". Heb jij het wel gedaan? Dan drink je een slok. Zo leer je je vrienden snel beter kennen.', items:V.never.map(q => 'Ik heb nog nooit ' + q + '.'), play:'classic'},
  {f:'wie-is-het-meest-waarschijnlijk-vragen', t:'Wie is het meest waarschijnlijk vragen', h:`${V.likely.length} Wie is het meest waarschijnlijk vragen`, d:`${V.likely.length} grappige Wie is het meest waarschijnlijk vragen voor een drankspel of feestje. Wie de meeste stemmen krijgt, drinkt.`, intro:'Lees de vraag voor en wijs tegelijk naar wie het volgens jou is. Wie de meeste vingers op zich gericht krijgt, drinkt.', items:V.likely.map(q => 'Wie is het meest waarschijnlijk om ' + q + '?'), play:'classic'},
  {f:'dit-of-dat-vragen', t:'Dit of dat vragen', h:`${V.thisorthat.length} Dit of dat vragen`, d:`${V.thisorthat.length} Dit of dat vragen om te spelen met vrienden. Kies snel, de kleinste groep drinkt.`, intro:'Iedereen kiest tegelijk tussen twee dingen. De kleinste groep drinkt een slok.', items:V.thisorthat.map(p => p[0] + ' of ' + p[1].toLowerCase() + '?'), play:'classic'},
  {f:'doen-of-waarheid-vragen', t:'Doen of waarheid vragen', h:`Doen of waarheid vragen en opdrachten`, d:`${D.waarheidNormaal.length} waarheid vragen en ${D.doenNormaal.length} doe-opdrachten voor Doen of Waarheid. Durf je niet? Dan drink je.`, intro:'Kies doen of waarheid. Bij waarheid geef je eerlijk antwoord, bij doen voer je de opdracht uit. Durf je niet, dan drink je de strafslokken.', groups:[['Waarheid', D.waarheidNormaal.map(x => x.t)], ['Doen', D.doenNormaal.map(x => x.t)]], play:'dow'},
  {f:'quizvragen-met-antwoorden', t:'Quizvragen met antwoorden', h:`${V.quiz.length} quizvragen met antwoorden`, d:`${V.quiz.length} algemene kennis quizvragen met antwoorden, voor een pubquiz of drankspel met vrienden.`, intro:'Een mix van algemene kennis: aardrijkskunde, sport, muziek, eten en meer. Fout? Dan drink je.', qa:V.quiz.map(q => [q[0], q[1]]), play:'classic'},
];

const css = `:root{--bg:#dac496;--card:#f3e6c9;--ink:#2a1f14;--mute:#5f4d38;--line:#3a2a18;--gold:#b8862a;--red:#8e2a24}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 Figtree,system-ui,sans-serif}
a{color:var(--red)}
header{display:flex;align-items:center;justify-content:space-between;gap:12px;max-width:760px;margin:0 auto;padding:16px 20px}
header a.logo{display:flex;align-items:center;gap:8px;text-decoration:none;color:var(--ink);font:700 28px/1 "Grenze Gotisch",Georgia,serif}
header a.logo img{width:40px;height:40px}
main{max-width:760px;margin:0 auto;padding:8px 20px 40px}
nav.crumbs{font-size:14px;color:var(--mute);margin:0 0 8px}nav.crumbs a{color:var(--mute)}
h1{font:700 clamp(32px,7vw,46px)/1.1 Grenze,Georgia,serif;margin:8px 0 12px}
h2{font:700 28px/1.2 Grenze,Georgia,serif;margin:32px 0 8px}
.lead{font-size:19px;color:var(--mute);margin:0 0 20px}
.card{background:var(--card);border:2px solid var(--line);border-radius:16px;padding:16px 20px;margin:16px 0}
ol.q,ul.q{padding-left:24px}ol.q li,ul.q li{margin:6px 0}
.cta{display:inline-block;background:var(--red);color:#fcf2e1;text-decoration:none;font-weight:700;padding:14px 22px;border-radius:12px;margin:8px 0}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;padding:0;list-style:none}
.grid a{display:block;height:100%;background:var(--card);border:2px solid var(--line);border-radius:14px;padding:14px 16px;text-decoration:none;color:var(--ink)}
.grid b{display:block;font:700 22px/1.2 Grenze,Georgia,serif}.grid small{color:var(--mute);font-size:14px}
dl dt{font-weight:700;margin-top:12px}dl dd{margin:2px 0 0}
footer{max-width:760px;margin:0 auto;padding:24px 20px 40px;color:var(--mute);font-size:14px;border-top:1px solid rgba(58,42,24,.15)}`;

const allNav = () => `<h2>Meer drankspellen</h2><ul class="grid">${ORDER.filter(k => RULES[k] && MODES[k]).map(k => `<li><a href="/spellen/${SLUG[k]}.html"><b>${esc(MODES[k].l)}</b><small>${esc(MODES[k].d)}</small></a></li>`).join('')}</ul>
<h2>Vragen voor drankspellen</h2><ul class="grid">${LISTS.map(l => `<li><a href="/${l.f}.html"><b>${esc(l.t)}</b><small>${esc(l.d.split('.')[0])}</small></a></li>`).join('')}</ul>`;

function page({file, title, desc, h1, crumbs, body, ld, lang}){
  const url = SITE + '/' + file.replace(/index\.html$/, '');
  const bc = {'@type':'BreadcrumbList', itemListElement:[{name:'Slokkie', item:SITE + '/'}, ...crumbs].map((c, i) => ({'@type':'ListItem', position:i + 1, name:c.name, item:c.item}))};
  const out = `<!doctype html>
<html lang="${lang || 'nl'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta name="theme-color" content="#dac496">
<link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" type="image/png" sizes="96x96" href="/favicon-96.png"><link rel="icon" type="image/png" sizes="192x192" href="/favicon-192.png">
<meta property="og:type" content="article"><meta property="og:site_name" content="Slokkie"><meta property="og:locale" content="${lang==='en' ? 'en_GB' : 'nl_NL'}">
<meta property="og:url" content="${url}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE}/img/og.jpg"><meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Grenze:wght@700&family=Grenze+Gotisch:wght@700&family=Figtree:wght@400;700&display=swap" rel="stylesheet">
<style>${css}</style>
<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org', '@graph':[bc, ...(ld || [])]})}</script>
</head>
<body>
<header><a class="logo" href="/"><img src="/icon-512.png?v=4" alt="" width="40" height="40">Slokkie</a><a class="cta" href="/">Speel gratis</a></header>
<main>
<nav class="crumbs"><a href="/">Slokkie</a>${crumbs.map(c => ` › ${c.item === url ? esc(c.name) : `<a href="${c.item.replace(SITE, '')}">${esc(c.name)}</a>`}`).join('')}</nav>
<h1>${esc(h1)}</h1>
${body}
${allNav()}
</main>
<footer>Slokkie is een gratis drankspellen-app voor 18+, iedereen speelt op de eigen telefoon. Drink bewust: niemand hoeft te drinken, een slok water mag altijd en rijd nooit onder invloed. <a href="/">slokkiespel.nl</a> · <a href="/spellen/">Alle drankspellen</a> · Een app van <a href="https://muldex.nl">Muldex</a></footer>
<script src="/tel.js?v=1" defer></script>
</body>
</html>
`;
  fs.mkdirSync(path.dirname(path.join(ROOT, file)), {recursive:true});
  fs.writeFileSync(path.join(ROOT, file), out);
  return url;
}

const urls = [];
const SP = {name:'Drankspellen', item:SITE + '/spellen/'};
for (const k of ORDER) {
  const R = RULES[k], M = MODES[k]; if (!R || !M) continue;
  const f = 'spellen/' + SLUG[k] + '.html', url = SITE + '/' + f;
  const nodig = (R.nodig || []).filter(x => !/VIP|Premium/.test(x));
  const list = (a, tag='ul') => `<${tag} class="q">${a.map(x => `<li>${esc(x)}</li>`).join('')}</${tag}>`;
  const body = `<p class="lead">${esc(M.d)}. ${esc(R.doel || '')}</p>
<a class="cta" href="/">Speel ${esc(M.l)} gratis op je telefoon</a>
${R.kort ? `<div class="card"><b>In het kort</b>${list(R.kort)}</div>` : ''}
${nodig.length ? `<h2>Wat heb je nodig?</h2>${list(nodig)}` : ''}
${R.hoe ? `<h2>Zo speel je ${esc(M.l)}</h2>${list(R.hoe, 'ol')}` : ''}
${R.verlies ? `<h2>Wie drinkt er?</h2>${list(R.verlies)}` : ''}
<h2>${esc(M.l)} spelen met Slokkie</h2><p>In Slokkie speel je ${esc(M.l)} zonder kaarten, dobbelstenen of papier. Eén persoon start het spel, de rest doet mee met een code of QR-code op de eigen telefoon. De app houdt de beurten, de regels en de slokken bij, dus jullie hoeven alleen te spelen. Gratis, zonder download.</p>
<a class="cta" href="/">Start ${esc(M.l)}</a>`;
  const ld = [{'@type':'HowTo', name:`${M.l} spelen: de regels`, description:M.d, inLanguage:'nl', step:(R.hoe || []).map((t, i) => ({'@type':'HowToStep', position:i + 1, text:t}))}];
  urls.push(page({file:f, title:`${M.l} regels: zo speel je het drankspel | Slokkie`, desc:`${M.l} uitgelegd: ${M.d.charAt(0).toLowerCase() + M.d.slice(1)}. Alle regels, wie er drinkt, en gratis spelen op je telefoon.`.slice(0, 158), h1:`${M.l}: regels van het drankspel`, crumbs:[SP, {name:M.l, item:url}], body, ld}));
}
urls.unshift(page({file:'spellen/index.html', title:'Drankspellen: alle spellen en regels op een rij | Slokkie', desc:'De leukste drankspellen met uitleg: Bussen, Drinkopoly, Boer en Boerinnen, Doen of Waarheid, Imposteren en meer. Gratis te spelen op je telefoon.', h1:'Drankspellen: alle regels op een rij', crumbs:[SP], body:`<p class="lead">Op zoek naar een drankspel voor vanavond? Hier vind je alle spellen uit Slokkie met de regels. Speel ze gratis in de browser, iedereen op de eigen telefoon.</p><a class="cta" href="/">Open Slokkie</a>`}));

for (const l of LISTS) {
  const url = SITE + '/' + l.f + '.html';
  let body = `<p class="lead">${esc(l.intro)}</p><a class="cta" href="/">Speel het met de app</a>`;
  if (l.items) body += `<h2>${esc(l.t)}</h2><ol class="q">${l.items.map(x => `<li>${esc(cap(x))}</li>`).join('')}</ol>`;
  if (l.groups) for (const [g, a] of l.groups) body += `<h2>${g}</h2><ol class="q">${a.map(x => `<li>${esc(x)}</li>`).join('')}</ol>`;
  if (l.qa) body += `<h2>De vragen</h2><dl>${l.qa.map(([q, a], i) => `<dt>${i + 1}. ${esc(q)}</dt><dd>Antwoord: ${esc(a)}</dd>`).join('')}</dl>`;
  body += `<h2>Spelen zonder voorlezen</h2><p>In Slokkie komen deze vragen vanzelf op ieders telefoon. Iedereen stemt of antwoordt tegelijk en de app zegt wie er drinkt. Gratis, zonder download, voor 18+.</p><a class="cta" href="/">Start een spel</a>`;
  const ld = l.qa ? [{'@type':'FAQPage', mainEntity:l.qa.slice(0, 20).map(([q, a]) => ({'@type':'Question', name:q, acceptedAnswer:{'@type':'Answer', text:a}}))}] : [];
  urls.push(page({file:l.f + '.html', title:`${l.h} | Slokkie`, desc:l.d, h1:l.h, crumbs:[{name:l.t, item:url}], body, ld}));
}

// landingspagina's voor de zoektermen gratis drankspel, drankapp en free drinking game
const top = ORDER.filter(k => RULES[k] && MODES[k]).slice(0, 8);
urls.push(page({file:'gratis-drankspel.html', title:'Gratis drankspel app: speel drankspellen online | Slokkie', desc:'Slokkie is een gratis drankspel en drankapp voor 18+. Speel Bussen, Drinkopoly, Ik heb nog nooit en meer op je eigen telefoon. Geen download, gewoon in de browser.', h1:'Gratis drankspel: de drankapp voor je vriendengroep', crumbs:[{name:'Gratis drankspel', item:SITE + '/gratis-drankspel.html'}],
  body:`<p class="lead">Slokkie is een gratis drankspel app voor 18+. Eén persoon start een spel, de rest doet mee met een code of QR-code. Iedereen speelt op de eigen telefoon, de app houdt de regels en de slokken bij.</p>
<a class="cta" href="/">Speel gratis</a>
<h2>Waarom deze drankapp?</h2><ul class="q"><li>Gratis spel: alle gewone drankspellen speel je zonder te betalen</li><li>Geen download: werkt in de browser op iPhone, Android en computer</li><li>Iedereen op de eigen telefoon, ook met grote groepen</li><li>Klassiekers zoals Bussen en Ik heb nog nooit, plus eigen spellen zoals Drinkopoly</li><li>Ook in het Engels te spelen: <a href="/free-drinking-game.html">free drinking game</a></li></ul>
<h2>Drankspellen in Slokkie</h2><ul class="q">${top.map(k => `<li><a href="/spellen/${SLUG[k]}.html"><b>${esc(MODES[k].l)}</b></a>: ${esc(MODES[k].d)}</li>`).join('')}</ul>
<h2>Zo speel je</h2><ol class="q"><li>Open slokkiespel.nl en kies een drankspel</li><li>Je vrienden scannen de QR-code of vullen de code in</li><li>Speel, en de app zegt wie er drinkt</li></ol>
<p>Drink bewust: niemand hoeft te drinken, alcoholvrij meespelen kan ook.</p><a class="cta" href="/">Start een gratis drankspel</a>`,
  ld:[{'@type':'FAQPage', mainEntity:[['Is Slokkie een gratis drankspel?', 'Ja. Slokkie is gratis te spelen in de browser, zonder download. Premium en VIP zijn optioneel voor extra spellen en geen reclame.'], ['Moet ik een drankapp downloaden?', 'Nee. Slokkie werkt direct in de browser op iPhone, Android en computer via slokkiespel.nl.'], ['Met hoeveel mensen speel je Slokkie?', 'Vanaf 2 spelers. Bussen kan met maximaal 20 spelers, de meeste andere spellen met nog grotere groepen.']].map(([q, a]) => ({'@type':'Question', name:q, acceptedAnswer:{'@type':'Answer', text:a}}))}]}));
urls.push(page({lang:'en', file:'free-drinking-game.html', title:'Free drinking game app: play online with friends | Slokkie', desc:'Slokkie is a free drinking game app for 18+. Play Bussen, Drinkopoly, Never Have I Ever and more, everyone on their own phone. No download, play in your browser.', h1:'Free drinking game app for your group', crumbs:[{name:'Free drinking game', item:SITE + '/free-drinking-game.html'}],
  body:`<p class="lead">Slokkie is a free drinking game app for 18+. One person starts a game, the others join with a code or QR code. Everyone plays on their own phone and the app keeps track of the rules and the sips.</p>
<a class="cta" href="/">Play for free</a>
<h2>Why Slokkie?</h2><ul class="q"><li>Free to play, no download needed</li><li>Works in the browser on iPhone, Android and computer</li><li>Switch the app to English with the language button</li><li>Classics like Never Have I Ever and Most Likely To, plus card games and party games</li></ul>
<h2>How to play</h2><ol class="q"><li>Open slokkiespel.nl and pick a game</li><li>Your friends scan the QR code or enter the code</li><li>Play, and the app tells you who drinks</li></ol>
<p>Drink responsibly: nobody has to drink, and playing alcohol-free is fine too. Dutch version: <a href="/gratis-drankspel.html">gratis drankspel</a>.</p><a class="cta" href="/">Start a free drinking game</a>`,
  ld:[{'@type':'FAQPage', mainEntity:[['Is Slokkie a free drinking game?', 'Yes. Slokkie is free to play in your browser without a download. Premium and VIP are optional extras.'], ['Is Slokkie available in English?', 'Yes. Tap the language button in the app to play in English.']].map(([q, a]) => ({'@type':'Question', name:q, acceptedAnswer:{'@type':'Answer', text:a}}))}]}));

// sitemap
const sm = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${SITE}/</loc><lastmod>${TODAY}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>
${urls.map(u => `  <url><loc>${u}</loc><lastmod>${TODAY}</lastmod><changefreq>monthly</changefreq><priority>${u.endsWith('/spellen/') ? '0.9' : '0.8'}</priority></url>`).join('\n')}
  <url><loc>${SITE}/adverteren.html</loc><lastmod>${TODAY}</lastmod><changefreq>monthly</changefreq><priority>0.5</priority></url>
  <url><loc>${SITE}/uitleg.html</loc><lastmod>${TODAY}</lastmod><changefreq>monthly</changefreq><priority>0.5</priority></url>
</urlset>
`;
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sm);
if (process.argv[3]) fs.writeFileSync(process.argv[3], urls.join('\n'));
console.log(urls.length + ' pagina\'s');
