/* Slokkie accounts: unieke namen, vrienden zoeken op naam, naam wijzigen, munten (weekendbeloning,
   Drinkopoly kopen), e-mailadres bij een account en "wachtwoord vergeten" met een resetlink.
   Draait als Cloudflare Worker met een KV-namespace ACC en een geheim BREVO_KEY.
   Opslag in KV:
     u:<naam in kleine letters>  {email, ck, nm, fc, coins, owned, rw, ren, upd}
                                 ck = de accountsleutel (hex) uit naam + wachtwoord, fc = vriendencode
     m:<e-mail in kleine letters> <naam in kleine letters>
     t:<token>                    <naam in kleine letters>   (1 uur geldig)
     w:<naam>                     wachttijd tussen twee resetmails
     o:<tijd>-<rnd>               bestelling Premium/VIP {nm, n, tier, bn, email, addr, at, st:'open'|'paid'|'unpaid'}
     d:<datum>                    potjes die dag {t, m:{spel:aantal}, u:{naam:aantal}, l:{taal:aantal}, g:[{at, m, h, n, ps:[namen], l}]}
     v:<datum>                    (in de Teller) bezoekers en reclame die dag, alleen aantallen {v, p, am, a:{bron:aantal}}
     p:<token>                    pushabonnement voor het Koninklijk Bevel {endpoint} (60 dagen)
     pr:<token>                   wachttijd tussen twee bevel-meldingen (2 minuten)
   Pushmeldingen gebruiken de geheimen VAPID_PUB en VAPID_KEY (aanmaken met tools/push-sleutels.mjs).
   Beheer (/admin) werkt alleen met het geheim ADMIN_KEY. Niet betaald = account geblokkeerd (blk) tot het wel betaald is. */
const SITE = 'https://slokkiespel.nl';
const FROM = {name:'Slokkie', email:'noreply@slokkiespel.nl'};
const ORIGINS = ['https://slokkiespel.nl', 'https://www.slokkiespel.nl', 'https://davidmulder8-oss.github.io', 'http://localhost:8191', 'http://127.0.0.1:8191'];

const json = (o, st, h) => new Response(JSON.stringify(o), {status:st || 200, headers:Object.assign({'content-type':'application/json'}, h)});
const low = s => String(s || '').trim().toLowerCase();
const okName = n => n.length >= 1 && n.length <= 16;
const okMail = m => /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(m);
const okCk = k => /^[0-9a-f]{128}$/.test(k);
const token = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, '0')).join('');
const same = (a, b) => { if(a.length !== b.length) return false; let r = 0; for(let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
const okFc = c => /^[A-Z]{6}$/.test(c);
// munten: vrijdag 20, zaterdag 10 (eerste keer inloggen die dag). Drinkopoly kost 55
const REWARD = {Fri:20, Sat:10};
const SHOP = {bord:55};
function nlDay(){
  const d = new Date();
  const date = new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Amsterdam', year:'numeric', month:'2-digit', day:'2-digit'}).format(d);
  const wd = new Intl.DateTimeFormat('en-US', {timeZone:'Europe/Amsterdam', weekday:'short'}).format(d);
  return {date, wd};
}

// ---------- pushmeldingen (Koninklijk Bevel) ----------
// Een melding zonder inhoud: de service worker op de telefoon toont zelf de tekst. Zo is er geen versleuteling nodig, alleen een VAPID-handtekening
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const ub64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const PUSH_HOSTS = /^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com|[a-z0-9.-]+\.push\.apple\.com)\//;
const okTk = t => /^[A-Za-z0-9_-]{6,80}$/.test(t);
async function webPush(env, endpoint){
  const pubB = ub64(env.VAPID_PUB);
  const key = await crypto.subtle.importKey('jwk', {kty:'EC', crv:'P-256', x:b64u(pubB.slice(1, 33)), y:b64u(pubB.slice(33, 65)), d:env.VAPID_KEY, ext:true}, {name:'ECDSA', namedCurve:'P-256'}, false, ['sign']);
  const enc = o => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const un = enc({typ:'JWT', alg:'ES256'}) + '.' + enc({aud:new URL(endpoint).origin, exp:Math.floor(Date.now() / 1000) + 12 * 3600, sub:SITE});
  const sig = await crypto.subtle.sign({name:'ECDSA', hash:'SHA-256'}, key, new TextEncoder().encode(un));
  const r = await fetch(endpoint, {method:'POST', headers:{TTL:'600', Urgency:'high', Authorization:`vapid t=${un}.${b64u(sig)}, k=${env.VAPID_PUB}`, 'content-length':'0'}});
  return r.status;
}
const pub = cur => ({nm:cur.nm, coins:cur.coins || 0, owned:cur.owned || [], rw:cur.rw || {}, ren:cur.ren || 0, email:cur.email || '', tier:cur.tier || '', blk:cur.blk || null});
const rid = () => Date.now().toString(36) + '-' + Array.from(crypto.getRandomValues(new Uint8Array(3)), b => b.toString(16).padStart(2, '0')).join('');
const TIERS = ['premium', 'vip'];
// Eigenaar van Slokkie: herkend aan de hash van het e-mailadres. Zijn naam is goud en dik in de app
const OWNER_H = '6ab5c944721210019fe1833f0a8c3d5be10072aab952d712b5139bd259d3b845';
const isOwner = async c => !!(c && c.email) && Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(c.email))), x => x.toString(16).padStart(2, '0')).join('') === OWNER_H;
const pubO = async c => Object.assign(pub(c), await isOwner(c) ? {own:1} : {});
async function auth(env, name, ck){
  const n = low(name); ck = String(ck || '');
  if(!okName(n) || !okCk(ck)) return null;
  const cur = await env.ACC.get('u:' + n, 'json');
  return cur && same(cur.ck, ck) ? Object.assign(cur, {_n:n}) : null;
}
// metadata staat naast de sleutel, zodat de beheerpagina alle spelers in een keer kan ophalen
const metaOf = (n, c) => ({nm:c.nm || n, tier:c.tier || '', lt:c.lt || '', blk:c.blk ? 1 : 0, plays:c.plays || 0, last:c.last || 0, seen:c.seen || '', coins:c.coins || 0, mail:c.email || '', news:c.news ? 1 : 0});
// afmelden voor nieuws en acties: een geheime sleutel per account, zodat niemand anderen kan afmelden
const sha = async s => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), x => x.toString(16).padStart(2, '0')).join('');
const unsubTok = async (env, n) => (await sha('unsub:' + env.BREVO_KEY + ':' + n)).slice(0, 24);
const unsubUrl = async (env, n) => 'https://slokkie-acc.slokkie.workers.dev/unsub?n=' + encodeURIComponent(n) + '&t=' + await unsubTok(env, n);
// de kortingsactie van december: eindtijd en campagnenaam (voorkomt dat iemand hem twee keer krijgt)
const ACTIE = {id:'actie1', tot:Date.parse('2026-12-22T23:59:00+01:00'), eind:'dinsdag 22 december, 23:59'};
const actieVul = (s, {naam, afmeld, news = 1}) => s.replaceAll('{{WAAROM}}', news ? 'Je krijgt deze mail omdat je in Slokkie hebt aangevinkt dat je nieuws en acties wilt ontvangen.' : 'Je krijgt deze mail omdat je een account hebt bij Slokkie.').replaceAll('{{IMG}}', SITE + '/img/mail').replaceAll('{{NAAM}}', esc(naam)).replaceAll('{{UUR}}', String(Math.max(1, Math.round((ACTIE.tot - Date.now()) / 36e5))))
  .replaceAll('{{EIND}}', ACTIE.eind).replaceAll('{{LINK}}', SITE + '/?shop=1').replaceAll('{{AFMELD}}', afmeld);
async function save(env, n, cur){
  const c = Object.assign({}, cur); delete c._n; c.upd = Date.now();
  await env.ACC.put('u:' + n, JSON.stringify(c), {metadata:metaOf(n, c)});
}
// vrije namen voorstellen als een naam bezet is
async function suggest(env, name){
  const base = String(name).trim().replace(/\s+/g, ' ').slice(0, 13) || 'Speler';
  const r = () => 10 + Math.floor(Math.random() * 89);
  const cands = [base + '2', base + r(), base.slice(0, 12) + 'tje', 'De ' + base.slice(0, 12), base + '_' + r(), base + r(), base + '3', base + 'NL'].map(x => x.slice(0, 16));
  const out = [];
  for(const c of Array.from(new Set(cands))){ if(out.length >= 3) break; if(!(await env.ACC.get('u:' + low(c)))) out.push(c); }
  return out;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));

// nieuwe bestelling: korte mail naar de eigenaar. Het adres staat in de geheime instelling ORDER_MAIL, niet in de code
// meldingen naar de eigenaar in Slokkie-stijl: perkament, rode banier, gegevens als nette rijen en een grote knop
function ownerHtml({kicker, title, intro, rows, btn, foot}){
  const F = "font-family:Arial,Helvetica,sans-serif";
  const row = ([k, v]) => v ? `<tr><td style="padding:12px 0;border-top:1px solid #eadcbc;${F};font-size:13px;line-height:18px;color:#8a7558;width:120px;vertical-align:top">${esc(k)}</td><td style="padding:12px 0;border-top:1px solid #eadcbc;${F};font-size:16px;line-height:23px;color:#2a1f14;font-weight:bold">${esc(v).replace(/\n/g, '<br>')}</td></tr>` : '';
  return `<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><link href="https://fonts.googleapis.com/css2?family=Grenze:wght@800&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:#efe4cc"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#efe4cc"><tr><td align="center" style="padding:24px 12px 36px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:560px;max-width:100%">
<tr><td align="center" style="padding:0 0 16px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="padding-right:8px"><img src="${SITE}/img/mail/logo.png" width="40" height="36" alt="" style="display:block;width:40px;height:36px"></td><td style="font-family:'Grenze',Georgia,serif;font-size:26px;font-weight:800;color:#2a1f14">Slokkie</td></tr></table></td></tr>
<tr><td style="background:#fbf4e3;border:1px solid #d9c49a;border-radius:18px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate">
<tr><td style="background:#8e2a24;border-radius:17px 17px 0 0;border-bottom:4px solid #c99a3b;padding:26px 30px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#f3dc9f;border-radius:999px;padding:5px 12px;${F};font-size:12px;font-weight:bold;color:#6b1d18">${esc(kicker)}</td></tr></table>
<div style="font-family:'Grenze',Georgia,serif;font-size:34px;line-height:36px;font-weight:800;color:#fcf2e1;padding-top:12px">${esc(title)}</div></td></tr>
${intro ? `<tr><td style="padding:22px 30px 4px;${F};font-size:16px;line-height:24px;color:#3b2c1c">${esc(intro)}</td></tr>` : ''}
<tr><td style="padding:10px 30px 6px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows.map(row).join('')}</table></td></tr>
${btn ? `<tr><td align="center" style="padding:18px 30px 6px"><a href="${esc(btn.href)}" style="display:inline-block;background:#8e2a24;color:#ffffff;${F};font-size:17px;line-height:52px;font-weight:bold;text-decoration:none;border-radius:999px;padding:0 34px;border-bottom:3px solid #5e1a16;white-space:nowrap">${esc(btn.label)}</a></td></tr>` : ''}
<tr><td align="center" style="padding:10px 30px 26px;${F};font-size:13px;line-height:19px;color:#8a7558">${esc(foot || '')}</td></tr>
</table></td></tr>
<tr><td align="center" style="padding:18px 20px 0;${F};font-size:12px;line-height:18px;color:#7d6a50">Melding van slokkiespel.nl · alleen voor de eigenaar</td></tr>
</table></td></tr></table></body></html>`;
}
// mailtegoed bij Brevo: hoeveel mails er vandaag nog kunnen. Twee minuten onthouden, bij twijfel gewoon proberen
let TEGOED = {at:0, n:999};
async function tegoed(env){
  if(Date.now() - TEGOED.at < 12e4) return TEGOED.n;
  let n = 999;
  try{ const r = await fetch('https://api.brevo.com/v3/account', {headers:{'api-key':env.BREVO_KEY, accept:'application/json'}});
    if(r.ok){ const a = await r.json(); const pl = (a.plan || []).filter(x => typeof x.credits === 'number'); if(pl.length) n = pl.reduce((t, x) => t + Math.max(0, x.credits), 0); } }catch(e){}
  TEGOED = {at:Date.now(), n}; return n;
}
async function ownerMail(env, {subject, replyTo, ...m}){
  if(!env.ORDER_MAIL || !env.BREVO_KEY) return;
  // meldingen aan de eigenaar staan ook in beheer: als het tegoed bijna op is, bewaren we de laatste mails voor wachtwoord vergeten
  if(await tegoed(env) < 40) return;
  try{ await fetch('https://api.brevo.com/v3/smtp/email', {method:'POST', headers:{'api-key':env.BREVO_KEY, 'content-type':'application/json', accept:'application/json'},
    body:JSON.stringify(Object.assign({sender:FROM, to:[{email:env.ORDER_MAIL}], subject, htmlContent:ownerHtml(m),
      textContent:[m.title, m.intro || ''].concat(m.rows.filter(r => r[1]).map(([k, v]) => k + ': ' + v)).join('\n')}, replyTo ? {replyTo} : {}))}); }catch(err){}
}
// nieuwe bestelling: mooie mail naar de eigenaar. Het adres staat in de geheime instelling ORDER_MAIL, niet in de code
function orderNote(env, o){
  const L = (o.tier === 'vip' ? 'VIP' : 'Premium') + (o.gift ? ' als cadeau' : '') + (o.wk ? ' met korting' : '');
  return ownerMail(env, {subject:'Nieuwe bestelling: ' + L + ' van ' + o.nm, kicker:'Nieuwe bestelling', title:'Slokkie ' + L, intro:o.nm + ' heeft net besteld. Kijk in je bankapp of de betaling binnen is en vink hem daarna af in beheer.',
    rows:[['Account', o.nm], ['Naam bank', o.bn], ['E-mail', o.email], ['Adres', o.addr], ['Cadeaucode', o.code]], btn:{label:'Open beheer', href:SITE + '/beheer.html'}, foot:'Niet betaald? Zet hem in beheer op Niet betaald, dan wordt het account geblokkeerd.'});
}
function advNote(env, a){
  return ownerMail(env, {subject:'Nieuwe adverteerder: ' + (a.bedrijf || a.naam), replyTo:{email:a.email, name:a.naam}, kicker:'Adverteren op Slokkie', title:a.bedrijf || a.naam, intro:a.naam + ' wil adverteren op Slokkie' + (a.pakket ? ', pakket ' + a.pakket : '') + '.',
    rows:[['Naam', a.naam], ['Bedrijf', a.bedrijf], ['E-mail', a.email], ['Telefoon', a.tel], ['Pakket', a.pakket], ['Bericht', a.bericht]], btn:{label:'Mail ' + a.naam.split(' ')[0] + ' terug', href:'mailto:' + a.email + '?subject=' + encodeURIComponent('Adverteren op Slokkie')}, foot:'Of druk gewoon op Beantwoorden: je antwoord gaat dan direct naar de adverteerder.'});
}
async function mail(env, to, name, link){
  const html = `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#2a1d12">
<h1 style="font-size:24px;margin:0 0 12px">Hoi ${esc(name)},</h1>
<p style="font-size:16px;line-height:1.5">Je hebt gevraagd om een nieuw wachtwoord voor je Slokkie-account. Klik op de knop en kies een nieuw wachtwoord. Je statistieken, vrienden en aankopen blijven bewaard.</p>
<p style="margin:24px 0"><a href="${link}" style="background:#8c1d2c;color:#fff;text-decoration:none;padding:14px 22px;border-radius:12px;font-weight:bold;display:inline-block">Nieuw wachtwoord kiezen</a></p>
<p style="font-size:14px;color:#6b5a48;line-height:1.5">De link werkt een uur. Heb jij dit niet gevraagd? Dan kun je deze mail negeren, er verandert niks.</p>
<p style="font-size:13px;color:#8b765a">Slokkie · 18+ · Drink bewust · <a href="${SITE}" style="color:#8b765a">slokkiespel.nl</a></p></div>`;
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {method:'POST', headers:{'api-key':env.BREVO_KEY, 'content-type':'application/json', accept:'application/json'},
    body:JSON.stringify({sender:FROM, to:[{email:to, name}], subject:'Nieuw wachtwoord voor Slokkie', htmlContent:html,
      textContent:`Hoi ${name}, kies een nieuw wachtwoord voor Slokkie via deze link (een uur geldig): ${link}  Niet zelf gevraagd? Negeer deze mail.`})});
  if(!r.ok) console.log('brevo', r.status, (await r.text()).slice(0, 300));
  return r.ok;
}

// waar een reclame vandaan komt. Nieuwe adverteerder in index.html (ADS)? Zet zijn id er hier bij
const ADV_BRON = ['google', 'maas', 'muldex', 'vrij'];
const lastDays = n => { const now = Date.now(), f = new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Amsterdam', year:'numeric', month:'2-digit', day:'2-digit'}); return Array.from({length:n}, (_, i) => f.format(new Date(now - i * 864e5))); };
// samenvatting van een bestelling, past ruim binnen de 1024 bytes van KV
const orderMeta = o => { const m = {nm:o.nm, n:o.n, tier:o.tier, bn:o.bn, email:o.email, addr:o.addr, at:o.at, st:o.st, done:o.done || 0, gift:o.gift || 0, code:o.code || ''}; while(new TextEncoder().encode(JSON.stringify(m)).length > 1000) m.addr = String(m.addr || '').slice(0, Math.max(0, String(m.addr || '').length - 40)); return m; };
const teller = async (env, body) => { const r = await env.TELLER.get(env.TELLER.idFromName('teller')).fetch('https://teller/', {method:'POST', body:JSON.stringify(body)}); return r.json(); };

export default {
  async fetch(req, env, ctx){
    const origin = req.headers.get('origin') || '';
    // eigen relay voor potjes, vrienden en de accountkopie (vervangt de openbare MQTT-servers)
    if(new URL(req.url).pathname === '/mq'){
      if(req.headers.get('upgrade') !== 'websocket') return new Response('websocket nodig', {status:426});
      if(origin && !ORIGINS.includes(origin) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return new Response('nee', {status:403});
      // elk potje (spelcode van 4 letters) krijgt een eigen relay, zodat duizenden groepen tegelijk elkaar niet ophouden.
      // vrienden, accountkopie en oude versies van de app gaan via de gedeelde relay
      const k = new URL(req.url).searchParams.get('k') || '';
      return env.HUB.get(env.HUB.idFromName(/^[A-Z]{4}$/.test(k) ? 'g:' + k : 'hub')).fetch(req);
    }
    // afmeldlink uit de actiemail (GET = de link, POST = de afmeldknop van Gmail)
    if(new URL(req.url).pathname === '/unsub'){
      const u = new URL(req.url), n = low(u.searchParams.get('n') || ''), tk = u.searchParams.get('t') || '';
      let ok = n === 'voorbeeld' && tk === 'test'; // testmail: laat de pagina zien zonder iemand af te melden
      if(!ok && n && env.BREVO_KEY && tk === await unsubTok(env, n)){ const cur = await env.ACC.get('u:' + n, 'json'); if(cur){ cur.news = 0; cur.newsAt = Date.now(); await save(env, n, cur); ok = true; } }
      if(req.method === 'POST') return new Response(ok ? 'ok' : 'nee', {status:ok ? 200 : 400});
      const page = (h, p) => `<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h}</title><link href="https://fonts.googleapis.com/css2?family=Grenze:wght@800&family=Figtree:wght@400;700&display=swap" rel="stylesheet"></head><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#efe4cc;font:17px/1.55 Figtree,Arial,sans-serif;color:#2a1f14;padding:20px;box-sizing:border-box"><div style="max-width:420px;text-align:center;background:#fbf4e3;border:1px solid #d9c49a;border-radius:22px;padding:32px 26px"><img src="${SITE}/img/mail/ridder.png" width="100" alt="" style="width:100px;height:auto"><h1 style="font:800 34px/1.05 Grenze,Georgia,serif;margin:14px 0 8px">${h}</h1><p style="margin:0 0 22px;color:#6b5a48">${p}</p><a href="${SITE}/" style="display:inline-block;background:#8e2a24;color:#fff;text-decoration:none;font-weight:700;border-radius:999px;padding:14px 28px">Naar Slokkie</a></div></body></html>`;
      return new Response(ok ? page('Je bent afgemeld', 'Je krijgt geen mails meer over nieuws en acties. Mails over je account, zoals een nieuw wachtwoord, krijg je nog wel.') : page('Deze link werkt niet', 'De afmeldlink klopt niet of is te oud. Je kunt nieuws en acties ook uitzetten in Slokkie onder Meer.'), {status:ok ? 200 : 400, headers:{'content-type':'text/html; charset=utf-8'}});
    }
    const cors = {'access-control-allow-origin':ORIGINS.includes(origin) ? origin : SITE, 'access-control-allow-methods':'POST, OPTIONS', 'access-control-allow-headers':'content-type', vary:'origin'};
    if(req.method === 'OPTIONS') return new Response(null, {headers:cors});
    // live: hoeveel mensen nu in een potje zitten en hoeveel de app open hebben. 15 seconden bewaard, zodat de relay niet bij elk verzoek hoeft te tellen
    if(new URL(req.url).pathname === '/live'){
      if(Date.now() - LIVE.at > 15000){ try{ const r = await env.HUB.get(env.HUB.idFromName('hub')).fetch('https://hub/count'); LIVE.d = await r.json(); LIVE.at = Date.now(); }catch(e){} }
      return json(LIVE.d || {play:0, on:0}, 200, Object.assign({'cache-control':'public, max-age=15', 'access-control-allow-methods':'GET, POST, OPTIONS'}, cors));
    }
    if(req.method !== 'POST') return json({ok:true, app:'slokkie-acc'}, 200, cors);
    let b; try{ b = await req.json(); }catch(e){ return json({err:'bad'}, 400, cors); }
    const path = new URL(req.url).pathname;

    // Koninklijk Bevel: een telefoon meldt zich aan (of af) voor pushmeldingen
    if(path === '/push-sub'){
      const tk = String(b.tk || '');
      if(!okTk(tk)) return json({err:'bad'}, 400, cors);
      if(b.off){ await env.ACC.delete('p:' + tk); return json({ok:true}, 200, cors); }
      const ep = b.sub && String(b.sub.endpoint || '');
      if(!ep || ep.length > 1000 || !PUSH_HOSTS.test(ep)) return json({err:'bad'}, 400, cors);
      await env.ACC.put('p:' + tk, JSON.stringify({endpoint:ep}), {expirationTtl:60 * 86400});
      return json({ok:true}, 200, cors);
    }
    // Koninklijk Bevel: de host roept een speler die Slokkie dicht heeft. Alleen de host kent de tokens van de spelers
    if(path === '/push-bevel'){
      const tk = String(b.tk || '');
      if(!okTk(tk) || !env.VAPID_PUB || !env.VAPID_KEY) return json({ok:false}, 200, cors);
      const sub = await env.ACC.get('p:' + tk, 'json');
      if(!sub) return json({ok:false, geen:1}, 200, cors);
      if(await env.ACC.get('pr:' + tk)) return json({ok:false, wacht:1}, 200, cors);
      await env.ACC.put('pr:' + tk, '1', {expirationTtl:120});
      let st = 0; try{ st = await webPush(env, sub.endpoint); }catch(e){}
      if(st === 404 || st === 410) await env.ACC.delete('p:' + tk);
      return json({ok:st >= 200 && st < 300, st}, 200, cors);
    }

    // Koningsbel: de host opent het Hof voor een paar uur. De server belt daarna zelf, ook als alle telefoons op zak zitten
    if(path === '/hof-start'){
      const tk = String(b.tk || ''), uur = Number(b.uur), leden = Array.isArray(b.leden) ? b.leden : [];
      if(!okTk(tk) || ![1, 2, 4].includes(uur) || leden.length < 2 || leden.length > 24) return json({err:'bad'}, 400, cors);
      const L = leden.map(l => ({tk:String(l.tk || ''), nm:String(l.nm || '').trim().slice(0, 16) || 'Speler', rij:l.rij ? 1 : 0, n:0, seen:0}));
      if(L.some(l => !okTk(l.tk)) || !L.some(l => l.tk === tk)) return json({err:'bad'}, 400, cors);
      if(await env.ACC.get('hr:' + tk)) return json({err:'wacht'}, 429, cors);
      await env.ACC.put('hr:' + tk, '1', {expirationTtl:60});
      const g = token().slice(0, 16);
      const r = await env.HOF.get(env.HOF.idFromName(g)).fetch('https://hof/', {method:'POST', body:JSON.stringify({op:'start', g, host:tk, uur, vaak:b.vaak ? 1 : 0, leden:L})});
      return json(await r.json(), 200, cors);
    }
    if(path === '/hof'){
      const g = String(b.g || ''), tk = String(b.tk || ''), op = String(b.op || '');
      if(!/^[0-9a-f]{16}$/.test(g) || !okTk(tk) || !['stand', 'ok', 'stop', 'nu'].includes(op)) return json({err:'bad'}, 400, cors);
      const r = await env.HOF.get(env.HOF.idFromName(g)).fetch('https://hof/', {method:'POST', body:JSON.stringify({op, tk})});
      return json(await r.json(), 200, cors);
    }

    // naam vastleggen (uniek) en eventueel e-mailadres en vriendencode opslaan. Alleen wie de accountsleutel heeft, mag het record aanpassen
    if(path === '/register'){
      const n = low(b.name), m = low(b.email), ck = String(b.ck || ''), fc = String(b.fc || '');
      if(!okName(n) || !okCk(ck)) return json({err:'bad'}, 400, cors);
      if(m && !okMail(m)) return json({err:'Vul een geldig e-mailadres in.'}, 400, cors);
      const cur = await env.ACC.get('u:' + n, 'json');
      if(cur && !same(cur.ck, ck)) return json({err:'Deze naam is al in gebruik. Kies een andere naam.', taken:true, free:await suggest(env, b.name)}, 409, cors);
      const rec = Object.assign({coins:0, owned:[], rw:{}, ren:0}, cur || {}, {ck, nm:String(b.name).trim().slice(0, 16)});
      if(okFc(fc)) rec.fc = fc;
      rec.seen = nlDay().date;
      if(TIERS.includes(b.lt)) rec.lt = b.lt; else delete rec.lt;
      // toestemming voor nieuws en acties per mail, en 18+ bevestigd
      if(b.news === 1 || b.news === 0){ if(rec.news !== b.news) rec.newsAt = Date.now(); rec.news = b.news; }
      if(b.adult === 1 && !rec.adult) rec.adult = Date.now();
      if(m){
        const other = await env.ACC.get('m:' + m);
        if(other && other !== n) return json({err:'Dit e-mailadres hoort al bij een ander account.'}, 409, cors);
        if(rec.email && rec.email !== m) await env.ACC.delete('m:' + rec.email);
        rec.email = m;
        if(other !== n) await env.ACC.put('m:' + m, n);
      }
      if(!cur || JSON.stringify(Object.assign({}, cur, {upd:0})) !== JSON.stringify(Object.assign({}, rec, {upd:0}))) await save(env, n, rec);
      return json(Object.assign({ok:true}, await pubO(rec)), 200, cors);
    }

    // een potje gestart: tellen per dag, per spel en per speler
    if(path === '/play'){
      const day = nlDay().date, mode = String(b.mode || '?').slice(0, 30);
      const cur = b.ck ? await auth(env, b.name, b.ck) : null;
      const who = cur ? cur.nm : 'Gast';
      // de party: wie er meespeelden, hoe groot en in welke taal
      const ps = Array.isArray(b.ps) ? b.ps.slice(0, 24).map(x => String(x || '').trim().slice(0, 16)).filter(Boolean) : [];
      const lang = ['nl', 'en', 'bra'].includes(b.lang) ? b.lang : 'nl';
      // tellen gebeurt in een Durable Object: nooit dubbel schrijven, ook niet als honderden groepen tegelijk starten
      await teller(env, {op:'play', day, mode, who, lang, g:{at:Date.now(), m:mode, h:who, n:Math.max(ps.length, Math.min(99, +b.n || 0)), ps, l:lang}});
      if(cur){ cur.plays = (cur.plays || 0) + 1; cur.last = Date.now(); await save(env, cur._n, cur); }
      return json({ok:true}, 200, cors);
    }

    // bezoekersteller (tel.js): alleen aantallen per dag. Bewust geen IP-adres, naam, apparaat of tijdstip lezen of bewaren
    if(path === '/tel'){
      if(!ORIGINS.includes(origin)) return json({err:'nee'}, 403, cors);
      if(b.s !== 'v' && b.s !== 'a') return json({err:'bad'}, 400, cors);
      if(b.s === 'a' && !ADV_BRON.includes(b.b)) return json({err:'bad'}, 400, cors);
      await teller(env, {op:'tel', day:nlDay().date, s:b.s, n:b.n === 1 ? 1 : 0, b:b.b});
      return json({ok:true}, 200, cors);
    }

    // meest gespeelde spellen van de laatste 30 dagen, zelfde telling als de beheerpagina. Alleen spelnamen en aantallen, een uur bewaard
    if(path === '/top'){
      let top = await env.ACC.get('top30', 'json');
      if(!top){
        const m = {};
        for(const d of await teller(env, {op:'days', dates:lastDays(30), kaal:1})) if(d && d.m) for(const [k, v] of Object.entries(d.m)) m[k] = (m[k] || 0) + v;
        top = Object.entries(m).sort((x, y) => y[1] - x[1]).slice(0, 20);
        await env.ACC.put('top30', JSON.stringify(top), {expirationTtl:3600});
      }
      return json({ok:true, top}, 200, cors);
    }

    // testmail: gaat altijd en alleen naar de eigenaar (ORDER_MAIL), dus niemand kan er anderen mee mailen
    if(path === '/mailtest'){
      const rk = 'mt:' + new Date().toISOString().slice(0, 13), n = +(await env.ACC.get(rk) || 0);
      if(n >= 10) return json({err:'Te veel testmails dit uur.'}, 429, cors);
      await env.ACC.put(rk, String(n + 1), {expirationTtl:7200});
      if(b.kind === 'adv'){ await advNote(env, {naam:'Sanne de Vries', bedrijf:'Café De Gouden Leeuw', email:'sanne@voorbeeld.nl', tel:'06 12345678', pakket:'Week', bericht:'Hoi! Wij willen graag ons kerstfeest promoten.\nKan dat vanaf 27 december?'}); return json({ok:true}, 200, cors); }
      if(b.kind === 'order'){ await orderNote(env, {nm:'Sanne', tier:'premium', bn:'S. de Vries', email:'sanne@voorbeeld.nl', addr:'Kerkstraat 12, 1234 AB Utrecht'}); return json({ok:true}, 200, cors); }
      if(b.kind === 'actie'){
        const [h, t] = await Promise.all(['html', 'txt'].map(x => fetch(SITE + '/tools/mail/premium-actie.' + x + '?v=' + Date.now()).then(r => r.ok ? r.text() : '')));
        if(!h) return json({err:'Template niet gevonden.'}, 404, cors);
        const afm = 'https://slokkie-acc.slokkie.workers.dev/unsub?n=voorbeeld&t=test', vul = s => actieVul(s, {naam:'David', afmeld:afm});
        const r = await fetch('https://api.brevo.com/v3/smtp/email', {method:'POST', headers:{'api-key':env.BREVO_KEY, 'content-type':'application/json', accept:'application/json'},
          body:JSON.stringify({sender:FROM, to:[{email:env.ORDER_MAIL}], subject:'Slokkie Premium nu 15% goedkoper, tot ' + ACTIE.eind.split(',')[0], htmlContent:vul(h), textContent:vul(t).replaceAll('&amp;', '&'), headers:{'List-Unsubscribe':'<' + afm + '>', 'List-Unsubscribe-Post':'List-Unsubscribe=One-Click'}})});
        return json({ok:r.ok, st:r.status}, 200, cors);
      }
      return json({err:'bad'}, 400, cors);
    }
    // aanvraag van een adverteerder via adverteren.html: bewaren en een mail naar de eigenaar
    if(path === '/adv'){
      if(b.web) return json({ok:true}, 200, cors); // honingpot: alleen bots vullen dit veld
      const t = (v, n) => String(v || '').trim().slice(0, n);
      const a = {naam:t(b.naam, 80), bedrijf:t(b.bedrijf, 120), email:t(b.email, 120), tel:t(b.tel, 30), pakket:t(b.pakket, 40), bericht:t(b.bericht, 1500), at:Date.now()};
      if(!a.naam || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a.email)) return json({err:'Vul je naam en een geldig e-mailadres in.'}, 400, cors);
      const ip = req.headers.get('cf-connecting-ip') || '', rk = 'advr:' + ip, n = +(await env.ACC.get(rk) || 0);
      if(n >= 5) return json({err:'Je hebt al een paar aanvragen gestuurd. We nemen contact met je op.'}, 429, cors);
      await env.ACC.put(rk, String(n + 1), {expirationTtl:3600});
      await env.ACC.put('adv:' + rid(), JSON.stringify(a), {metadata:{naam:a.naam, bedrijf:a.bedrijf, pakket:a.pakket, at:a.at}});
      if(ctx) ctx.waitUntil(advNote(env, a)); else await advNote(env, a);
      return json({ok:true}, 200, cors);
    }

    // bestelling Premium of VIP: komt op de beheerpagina om af te vinken
    if(path === '/order'){
      const cur = await auth(env, b.name, b.ck); if(!cur) return json({err:'Log opnieuw in.'}, 401, cors);
      const tier = TIERS.includes(b.tier) ? b.tier : 'premium', id = rid(), t = v => String(v || '').trim().slice(0, 120);
      const o = {nm:cur.nm, n:cur._n, tier, bn:t(b.bn), email:t(b.email), addr:t(b.addr), at:Date.now(), st:'open'};
      if(b.wk) o.wk = 1;
      // cadeau: de koper krijgt een unieke code die één keer werkt. Zijn eigen account verandert niet
      if(b.gift){
        const AB = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint8Array(8));
        const code = 'CADEAU-' + Array.from(r, x => AB[x % AB.length]).join('').replace(/^(....)/, '$1-');
        const h = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code))), x => x.toString(16).padStart(2, '0')).join('');
        await env.ACC.put('pc:' + h, JSON.stringify({tier, max:1, used:[], gift:id, by:cur._n, at:Date.now()}));
        o.gift = 1; o.code = code; o.ph = h;
        await env.ACC.put('o:' + id, JSON.stringify(o), {metadata:orderMeta(o)});
        if(ctx) ctx.waitUntil(orderNote(env, o));
        return json({ok:true, id, code, tier}, 200, cors);
      }
      // naar de bank: de bestelling staat al vast als 'niet afgerond'. Zo raakt hij niet kwijt als de telefoon Slokkie herlaadt tijdens het betalen
      if(b.pre){
        o.st = 'wacht';
        await env.ACC.put('o:' + id, JSON.stringify(o), {metadata:orderMeta(o)});
        return json({ok:true, id}, 200, cors);
      }
      // 'Ik heb betaald': de bestelling van daarnet afronden in plaats van een nieuwe maken
      const old = b.id ? await env.ACC.get('o:' + String(b.id).slice(0, 40), 'json') : null;
      if(old && old.n === cur._n && old.st === 'wacht'){
        Object.assign(old, {st:'open', bn:o.bn || old.bn, email:o.email || old.email, addr:o.addr || old.addr, paidAt:Date.now()});
        await env.ACC.put('o:' + b.id, JSON.stringify(old), {metadata:orderMeta(old)});
        if(cur.tier !== 'vip'){ cur.tier = old.tier; await save(env, cur._n, cur); }
        if(ctx) ctx.waitUntil(orderNote(env, old));
        return json({ok:true, id:b.id}, 200, cors);
      }
      if(old && old.n === cur._n && old.st !== 'wacht') return json({ok:true, id:b.id}, 200, cors);
      await env.ACC.put('o:' + id, JSON.stringify(o), {metadata:orderMeta(o)});
      if(cur.tier !== 'vip'){ cur.tier = tier; await save(env, cur._n, cur); }
      if(ctx) ctx.waitUntil(orderNote(env, o));
      return json({ok:true, id}, 200, cors);
    }

    // beheer: overzicht, bestelling afvinken, account blokkeren of vrijgeven
    if(path === '/admin'){
      if(!env.ADMIN_KEY || !same(String(b.key || ''), env.ADMIN_KEY)) return json({err:'Verkeerde beheercode.'}, 403, cors);
      // actiemail: alleen naar accounts die zelf nieuws en acties hebben aangevinkt. Per keer hooguit 40, elk adres één keer
      if(b.op === 'actie'){
        if(Date.now() > ACTIE.tot - 36e5) return json({err:'De actie is (bijna) voorbij. Niet meer versturen.'}, 400, cors);
        const lijst = [], gezien = new Set(); let cursor;
        do{ const l = await env.ACC.list({prefix:'u:', cursor}); for(const k of l.keys){ const m = k.metadata || {}, e = String(m.mail || '').trim().toLowerCase();
            if((b.alle || m.news === 1) && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && !gezien.has(e)){ gezien.add(e); lijst.push({n:k.name.slice(2), nm:m.nm || k.name.slice(2), e, news:m.news === 1}); } }
          cursor = l.list_complete ? null : l.cursor; } while(cursor);
        const klaar = new Set((await env.ACC.list({prefix:'cs:' + ACTIE.id + ':'})).keys.map(k => k.name.split(':').slice(2).join(':')));
        const open = lijst.filter(x => !klaar.has(x.e)).sort((p, q) => q.news - p.news);
        if(b.dry) return json({ok:true, total:lijst.length, sent:lijst.length - open.length, left:open.length}, 200, cors);
        const [h, t] = await Promise.all(['html', 'txt'].map(x => fetch(SITE + '/tools/mail/premium-actie.' + x + '?v=' + ACTIE.id).then(r => r.ok ? r.text() : '')));
        if(!h || !t) return json({err:'Mailtemplate niet gevonden.'}, 500, cors);
        let sent = 0, fail = 0;
        let skip = 0;
        for(const x of open.slice(0, 40)){
          if(!x.news){ const c = await env.ACC.get('u:' + x.n, 'json'); // overslaan: afgemeld, nieuws uitgezet, of het vinkje gezien (18+ bevestigd) en niet aangezet
            if(!c || c.news === 0 || (c.newsAt && !c.news) || (c.adult && !c.news)){ skip++; await env.ACC.put('cs:' + ACTIE.id + ':' + x.e, 'skip', {expirationTtl:60 * 864e2}); continue; } }
          const afmeld = await unsubUrl(env, x.n), v = {naam:x.nm, afmeld, news:x.news ? 1 : 0};
          const r = await fetch('https://api.brevo.com/v3/smtp/email', {method:'POST', headers:{'api-key':env.BREVO_KEY, 'content-type':'application/json', accept:'application/json'},
            body:JSON.stringify({sender:FROM, to:[{email:x.e, name:x.nm}], subject:'Slokkie Premium nu 15% goedkoper, tot ' + ACTIE.eind.split(',')[0], htmlContent:actieVul(h, v), textContent:actieVul(t, v).replaceAll('&amp;', '&'),
              headers:{'List-Unsubscribe':'<' + afmeld + '>', 'List-Unsubscribe-Post':'List-Unsubscribe=One-Click'}, tags:[ACTIE.id]})}).catch(() => null);
          if(r && r.ok){ sent++; await env.ACC.put('cs:' + ACTIE.id + ':' + x.e, String(Date.now()), {expirationTtl:60 * 864e2}); } else fail++;
        }
        return json({ok:true, total:lijst.length, sent:lijst.length - open.length + sent + skip, left:open.length - sent - fail - skip, nu:sent + skip, fail, skip}, 200, cors);
      }
      if(b.op === 'overview'){
        const users = [], orders = [];
        let cursor, bij = 0;
        // alle accounts in stukken van 1000; oude accounts zonder samenvatting worden er per keer hooguit 150 bijgewerkt
        do{ const l = await env.ACC.list({prefix:'u:', cursor}); for(const k of l.keys){
            const n = k.name.slice(2);
            let m = k.metadata;
            if((!m || m.mail === 1) && bij < 150){ bij++; const c = await env.ACC.get(k.name, 'json'); if(c){ m = metaOf(n, c); await env.ACC.put(k.name, JSON.stringify(c), {metadata:m}); } }
            users.push(Object.assign({n}, m || {nm:n}));
          } cursor = l.list_complete ? null : l.cursor; }while(cursor && users.length < 100000);
        // bestellingen: alles staat in de samenvatting, dus geen losse leesacties meer nodig
        cursor = null; bij = 0;
        do{ const l = await env.ACC.list({prefix:'o:', cursor}); for(const k of l.keys){
            let o = k.metadata;
            if(!o && bij < 150){ bij++; o = await env.ACC.get(k.name, 'json'); if(o) await env.ACC.put(k.name, JSON.stringify(o), {metadata:orderMeta(o)}); }
            if(o) orders.push(Object.assign({id:k.name.slice(2)}, o));
          } cursor = l.list_complete ? null : l.cursor; }while(cursor);
        orders.sort((a, c) => c.at - a.at); orders.splice(1000);
        // partijen alleen van de laatste 14 dagen meesturen, de tellingen van alle 30
        const days = (await teller(env, {op:'days', dates:lastDays(30)})).map((d, i) => i < 14 ? d : Object.assign({}, d, {g:[]}));
        const tel = await teller(env, {op:'telDagen', dates:lastDays(30)});
        return json({ok:true, users, orders, days, tel}, 200, cors);
      }
      if(b.op === 'mark'){
        const o = await env.ACC.get('o:' + b.id, 'json'); if(!o) return json({err:'Bestelling niet gevonden.'}, 404, cors);
        if(!['paid', 'unpaid', 'open'].includes(b.st)) return json({err:'bad'}, 400, cors);
        o.st = b.st; o.done = Date.now(); await env.ACC.put('o:' + b.id, JSON.stringify(o), {metadata:orderMeta(o)});
        // cadeau niet betaald: de code werkt niet meer en de koper wordt geblokkeerd. Betaald: de code werkt weer
        if(o.gift && o.ph){ const pc = await env.ACC.get('pc:' + o.ph, 'json'); if(pc){ if(b.st === 'unpaid') pc.void = 1; else delete pc.void; await env.ACC.put('pc:' + o.ph, JSON.stringify(pc)); } }
        const cur = await env.ACC.get('u:' + o.n, 'json');
        if(cur && o.gift){ if(b.st === 'unpaid'){ cur.blk = {tier:o.tier, at:Date.now()}; } else delete cur.blk; await save(env, o.n, cur); }
        else if(cur){
          if(b.st === 'paid'){ if(cur.tier !== 'vip') cur.tier = o.tier; delete cur.blk; }
          else if(b.st === 'unpaid'){ delete cur.tier; delete cur.lt; cur.blk = {tier:o.tier, at:Date.now()}; }
          await save(env, o.n, cur);
        }
        return json({ok:true}, 200, cors);
      }
      if(b.op === 'user'){
        const n = low(b.n), cur = await env.ACC.get('u:' + n, 'json'); if(!cur) return json({err:'Speler niet gevonden.'}, 404, cors);
        if(b.act === 'block'){ delete cur.tier; delete cur.lt; cur.blk = {tier:'premium', at:Date.now()}; }
        else if(b.act === 'unblock') delete cur.blk;
        else if(b.act === 'tier') { if(TIERS.includes(b.tier)) cur.tier = b.tier; else { delete cur.tier; delete cur.lt; } }
        else return json({err:'bad'}, 400, cors);
        await save(env, n, cur);
        return json({ok:true}, 200, cors);
      }
      if(b.op === 'resetlink'){
        const n = low(b.n), cur = okName(n) ? await env.ACC.get('u:' + n, 'json') : null;
        if(!cur) return json({err:'Account niet gevonden.'}, 404, cors);
        const t = token(); await env.ACC.put('t:' + t, n, {expirationTtl:24 * 3600});
        return json({ok:true, nm:cur.nm || n, link:SITE + '/?reset=' + t}, 200, cors);
      }
      if(b.op === 'tegoed'){ TEGOED.at = 0; return json({ok:true, n:await tegoed(env)}, 200, cors); }
      if(b.op === 'delorder'){ await env.ACC.delete('o:' + b.id); return json({ok:true}, 200, cors); }
      return json({err:'bad'}, 400, cors);
    }

    // is deze naam vrij? Zo niet: drie vrije namen als voorstel
    if(path === '/check'){
      const n = low(b.name); if(!okName(n)) return json({err:'bad'}, 400, cors);
      const cur = await env.ACC.get('u:' + n, 'json');
      const mine = !!(cur && okCk(String(b.ck || '')) && same(cur.ck, String(b.ck)));
      return json({taken:!!cur, mine, free:cur && !mine ? await suggest(env, b.name) : []}, 200, cors);
    }

    // vriend zoeken op naam: geeft de vriendencode
    if(path === '/find'){
      const n = low(b.name); if(!okName(n)) return json({err:'Vul een naam in.'}, 400, cors);
      const cur = await env.ACC.get('u:' + n, 'json');
      if(!cur || !cur.fc) return json({err:'Niemand gevonden met de naam ' + String(b.name).trim().slice(0, 16) + '. Klopt de naam precies?'}, 404, cors);
      return json({nm:cur.nm || n, fc:cur.fc}, 200, cors);
    }

    // inloggen met e-mail: welke naam hoort bij dit adres? Hooguit 30 keer per uur per IP
    if(path === '/who'){
      const m = low(b.email); if(!okMail(m)) return json({err:'Vul een geldig e-mailadres in.'}, 400, cors);
      const ip = req.headers.get('cf-connecting-ip') || '?', rk = 'wh:' + ip + ':' + new Date().toISOString().slice(0, 13), c = +(await env.ACC.get(rk) || 0);
      if(c >= 30) return json({err:'Te vaak geprobeerd. Probeer het over een uur nog eens.'}, 429, cors);
      await env.ACC.put(rk, String(c + 1), {expirationTtl:7200});
      const n = await env.ACC.get('m:' + m), cur = n ? await env.ACC.get('u:' + n, 'json') : null;
      if(!cur) return json({err:'Geen account gevonden met deze naam of dit e-mailadres en dit wachtwoord.'}, 404, cors);
      return json({name:cur.nm || n}, 200, cors);
    }

    // eigen gegevens: munten, gekochte spellen
    if(path === '/me'){
      const cur = await auth(env, b.name, b.ck); if(!cur) return json({err:'Log opnieuw in.'}, 401, cors);
      return json(await pubO(cur), 200, cors);
    }

    // naam wijzigen: de eerste keer gratis, daarna met Premium
    // account verwijderen (Apple eist dat dit in de app kan). Bestellingen blijven voor de boekhouding bewaard
    if(path === '/delete'){
      const cur = await auth(env, b.name, b.ck); if(!cur) return json({err:'Log opnieuw in en probeer het nog eens.'}, 401, cors);
      if(b.zeker !== 1) return json({err:'Bevestig eerst dat je je account wilt verwijderen.'}, 400, cors);
      await env.ACC.delete('u:' + cur._n);
      if(cur.email && (await env.ACC.get('m:' + cur.email)) === cur._n) await env.ACC.delete('m:' + cur.email);
      return json({ok:true}, 200, cors);
    }

    if(path === '/rename'){
      const cur = await auth(env, b.name, b.ck); if(!cur) return json({err:'Log opnieuw in en probeer het nog eens.'}, 401, cors);
      const nn = String(b.newName || '').trim().replace(/\s+/g, ' ').slice(0, 16), nl = low(nn), nck = String(b.newck || '');
      if(!nn || !okCk(nck)) return json({err:'Vul een nieuwe naam in.'}, 400, cors);
      if((cur.ren || 0) >= 1 && !b.prem) return json({err:'Je hebt je naam al een keer gratis gewijzigd. Nog een keer wijzigen kan met Premium.', prem:true}, 403, cors);
      if(nl !== cur._n && await env.ACC.get('u:' + nl)) return json({err:'Deze naam is al in gebruik.', taken:true, free:await suggest(env, nn)}, 409, cors);
      const old = cur._n, rec = Object.assign({}, cur, {ck:nck, nm:nn, ren:(cur.ren || 0) + 1});
      await save(env, nl, rec);
      if(nl !== old) await env.ACC.delete('u:' + old);
      if(rec.email) await env.ACC.put('m:' + rec.email, nl);
      return json(Object.assign({ok:true}, await pubO(rec)), 200, cors);
    }

    // weekendbeloning ophalen (vrijdag 20, zaterdag 10, Nederlandse tijd)
    if(path === '/reward'){
      const cur = await auth(env, b.name, b.ck); if(!cur) return json({err:'Log opnieuw in.'}, 401, cors);
      const {date, wd} = nlDay(), amt = REWARD[wd] || 0, rw = cur.rw || {};
      let got = 0;
      if(amt && rw[wd] !== date){ rw[wd] = date; cur.rw = rw; cur.coins = (cur.coins || 0) + amt; got = amt; await save(env, cur._n, cur); }
      return json(Object.assign({got, day:wd}, pub(cur)), 200, cors);
    }

    // cadeaucode inwisselen (Premium of VIP). Codes staan als pc:<sha256> in KV met een maximum aantal keer gebruik
    if(path === '/redeem'){
      const cur = await auth(env, b.name, b.ck); if(!cur) return json({err:'Log opnieuw in en probeer het nog eens.'}, 401, cors);
      const code = String(b.code || '').trim().toUpperCase().replace(/\s+/g, '');
      if(!code) return json({err:'Vul een code in.'}, 400, cors);
      const h = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code))), x => x.toString(16).padStart(2, '0')).join('');
      const rec = await env.ACC.get('pc:' + h, 'json');
      if(!rec) return json({err:'Deze code klopt niet.'}, 404, cors);
      if(rec.void) return json({err:'Deze cadeaucode werkt niet meer.'}, 410, cors);
      const used = rec.used || [];
      if(!used.includes(cur._n)){
        if(used.length >= (rec.max || 1)) return json({err:rec.gift ? 'Deze cadeaucode is al gebruikt.' : 'Deze code is al ' + (rec.max || 1) + ' keer gebruikt.'}, 410, cors);
        used.push(cur._n); rec.used = used; await env.ACC.put('pc:' + h, JSON.stringify(rec));
      }
      if(cur.tier !== 'vip'){ cur.tier = rec.tier; await save(env, cur._n, cur); }
      return json({ok:true, tier:rec.tier, left:(rec.max || 1) - used.length}, 200, cors);
    }

    // iets kopen met munten
    if(path === '/buy'){
      const cur = await auth(env, b.name, b.ck); if(!cur) return json({err:'Log opnieuw in.'}, 401, cors);
      const it = String(b.item || ''), price = SHOP[it];
      if(!price) return json({err:'Dit kun je niet kopen.'}, 400, cors);
      const owned = cur.owned || [];
      if(!owned.includes(it)){
        if((cur.coins || 0) < price) return json({err:'Je hebt nog ' + (price - (cur.coins || 0)) + ' munten te weinig.'}, 402, cors);
        cur.coins -= price; cur.owned = owned.concat(it); await save(env, cur._n, cur);
      }
      return json(Object.assign({ok:true}, pub(cur)), 200, cors);
    }

    // wachtwoord vergeten: altijd hetzelfde antwoord, zodat niemand kan zien welke accounts bestaan
    if(path === '/forgot'){
      const q = low(b.who);
      if(await tegoed(env) < 1) return json({err:'vol'}, 503, cors);
      const n = q.includes('@') ? await env.ACC.get('m:' + q) : q;
      const cur = n && okName(n) ? await env.ACC.get('u:' + n, 'json') : null;
      if(cur && cur.email && !(await env.ACC.get('w:' + n))){
        const t = token();
        await env.ACC.put('t:' + t, n, {expirationTtl:3600});
        await env.ACC.put('w:' + n, '1', {expirationTtl:120});
        if(!(await mail(env, cur.email, cur.nm || n, SITE + '/?reset=' + t))){ await env.ACC.delete('w:' + n); return json({err:'vol'}, 503, cors); }
        TEGOED.n--;
      }
      return json({ok:true}, 200, cors);
    }

    // stap 1 na klikken op de link: is de link nog geldig?
    if(path === '/reset-check'){
      const n = await env.ACC.get('t:' + String(b.token || '').slice(0, 64)), cur = n ? await env.ACC.get('u:' + n, 'json') : null;
      return json(n ? {ok:true, name:(cur && cur.nm) || n} : {err:'Deze link is verlopen of al gebruikt. Vraag een nieuwe aan.'}, n ? 200 : 410, cors);
    }

    // stap 2: nieuw wachtwoord. Geeft de oude sleutel terug zodat de app je account kan overzetten
    if(path === '/reset'){
      const t = String(b.token || '').slice(0, 64), ck = String(b.ck || '');
      const n = await env.ACC.get('t:' + t);
      if(!n) return json({err:'Deze link is verlopen of al gebruikt. Vraag een nieuwe aan.'}, 410, cors);
      if(!okCk(ck)) return json({err:'bad'}, 400, cors);
      const cur = await env.ACC.get('u:' + n, 'json');
      if(!cur) return json({err:'Account niet gevonden.'}, 404, cors);
      await env.ACC.delete('t:' + t);
      await save(env, n, Object.assign({}, cur, {ck}));
      return json({ok:true, name:cur.nm || n, old:cur.ck}, 200, cors);
    }
    return json({err:'onbekend'}, 404, cors);
  }
};

/* ---------- Relay: klein publiceren/abonneren via WebSockets ----------
   Berichten van de app: {t:'s', id, topics} abonneren, {t:'u', topics} opzeggen, {t:'p', id, topic, m, r} publiceren (r = bewaren).
   Terug: {t:'m', topic, m, r} een bericht, {t:'a', id} bevestiging. 'ping' krijgt 'pong' zonder de Durable Object wakker te maken. */
const okTopic = t => typeof t === 'string' && t.length < 160 && t.startsWith('slokkie/v1/');
const past = (f, t) => { const a = f.split('/'), b = t.split('/'); for(let i = 0; i < a.length; i++){ if(a[i] === '#') return true; if(i >= b.length || (a[i] !== '+' && a[i] !== b[i])) return false; } return a.length === b.length; };
const LIVE = {at:0, d:null};
export class Hub {
  constructor(ctx, env){
    this.ctx = ctx; this.env = env; this.subs = new Map();
    // snelle lijsten: per onderwerp wie het volgt, en per voorvoegsel wie met + of # volgt. Zo hoeft een bericht niet langs iedereen
    this.idx = new Map(); this.wild = new Map();
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    for(const ws of ctx.getWebSockets()) this.subsOf(ws);
  }
  pre(t){ const a = t.split('/'), i = a.findIndex(x => x === '+' || x === '#'); return i < 0 ? null : a.slice(0, i).join('/'); }
  add(ws, t){ const p = this.pre(t), m = p === null ? this.idx : this.wild, k = p === null ? t : p; let set = m.get(k); if(!set) m.set(k, set = new Set()); set.add(ws); }
  del(ws, t){ const p = this.pre(t), m = p === null ? this.idx : this.wild, k = p === null ? t : p, set = m.get(k); if(set){ set.delete(ws); if(!set.size) m.delete(k); } }
  subsOf(ws){ let s = this.subs.get(ws); if(!s){ s = new Set((ws.deserializeAttachment() || {}).s || []); this.subs.set(ws, s); for(const t of s) this.add(ws, t); } return s; }
  forget(ws){ const s = this.subs.get(ws); if(s) for(const t of s) this.del(ws, t); this.subs.delete(ws); }
  kOf(ws){ return (ws.deserializeAttachment() || {}).k || ''; }
  // een potjesrelay meldt aan de gedeelde relay hoeveel spelers er in zitten, voor de live-teller
  async meld(k, n){ try{ await this.env.HUB.get(this.env.HUB.idFromName('hub')).fetch('https://hub/gc', {method:'POST', body:JSON.stringify({k, n})}); }catch(e){} }
  async fetch(req){
    const u = new URL(req.url);
    if(u.pathname === '/gc'){
      const b = await req.json().catch(() => ({}));
      if(/^[A-Z]{4}$/.test(b.k || '')){ if(b.n > 0) await this.ctx.storage.put('gc:' + b.k, {n:Math.min(+b.n, 99), at:Date.now()}); else await this.ctx.storage.delete('gc:' + b.k); }
      return new Response('ok');
    }
    if(u.pathname === '/count'){
      // in een potje = geabonneerd op een spelcode (4 hoofdletters). Online = de app staat open
      // in een potje: verbindingen op een spelcode (host /h, speler /c/..), hier en in de relays per potje. Online: unieke accounts met vriendenstatus open
      let play = 0; const ik = new Set(), spel = /^slokkie\/v1\/[A-Z]{4}\/(h$|c\/)/, vr = /^slokkie\/v1\/u\/([A-Z]{6})\/i$/;
      for(const ws of this.ctx.getWebSockets()){ let p = 0; for(const t of this.subsOf(ws)){ if(spel.test(t)) p = 1; const m = vr.exec(t); if(m) ik.add(m[1]); } play += p; }
      const oud = Date.now() - 12 * 3600e3, weg = [];
      for(const [key, v] of await this.ctx.storage.list({prefix:'gc:'})){ if(!v || v.at < oud) weg.push(key); else play += v.n; }
      if(weg.length) await this.ctx.storage.delete(weg.slice(0, 128));
      return new Response(JSON.stringify({play, on:Math.max(ik.size, play)}), {headers:{'content-type':'application/json'}});
    }
    const k = u.searchParams.get('k') || '', mijnK = /^[A-Z]{4}$/.test(k) ? k : '';
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server); server.serializeAttachment({s:[], k:mijnK}); this.subs.set(server, new Set());
    if(mijnK) this.ctx.waitUntil(this.meld(mijnK, this.ctx.getWebSockets().length));
    return new Response(null, {status:101, webSocket:client});
  }
  async webSocketMessage(ws, raw){
    if(typeof raw !== 'string' || raw.length > 48000) return;
    let d; try{ d = JSON.parse(raw); }catch(e){ return; }
    const ack = () => { if(d.id) try{ ws.send(JSON.stringify({t:'a', id:d.id})); }catch(e){} };
    // een potjesrelay is alleen voor dat ene potje
    const k = this.kOf(ws), mag = t => okTopic(t) && (!k || t.startsWith('slokkie/v1/' + k + '/'));
    if(d.t === 's' && Array.isArray(d.topics)){
      const s = this.subsOf(ws), nieuw = d.topics.filter(mag).slice(0, 60).filter(t => !s.has(t));
      if(s.size + nieuw.length > 200) return ws.close(1008, 'te veel');
      nieuw.forEach(t => { s.add(t); this.add(ws, t); });
      ws.serializeAttachment({s:[...s], k});
      for(const f of nieuw){
        const w = f.search(/[+#]/);
        if(w < 0){ const m = await this.ctx.storage.get('r:' + f); if(m) ws.send(JSON.stringify({t:'m', topic:f, m, r:1})); }
        else { const lijst = await this.ctx.storage.list({prefix:'r:' + f.slice(0, w), limit:100}); for(const [key, m] of lijst){ const t = key.slice(2); if(past(f, t)) ws.send(JSON.stringify({t:'m', topic:t, m, r:1})); } }
      }
      return ack();
    }
    if(d.t === 'u' && Array.isArray(d.topics)){ const s = this.subsOf(ws); d.topics.forEach(t => { if(s.delete(t)) this.del(ws, t); }); ws.serializeAttachment({s:[...s], k}); return ack(); }
    if(d.t === 'p' && mag(d.topic) && !/[+#]/.test(d.topic)){
      const m = String(d.m ?? '');
      if(d.r){ if(m) await this.ctx.storage.put('r:' + d.topic, m); else await this.ctx.storage.delete('r:' + d.topic); }
      if(m){
        const uit = JSON.stringify({t:'m', topic:d.topic, m, r:0}), naar = new Set(this.idx.get(d.topic) || []);
        const a = d.topic.split('/');
        for(let i = 0; i <= a.length; i++){ const set = this.wild.get(a.slice(0, i).join('/')); if(set) for(const o of set) if(!naar.has(o)) for(const f of this.subsOf(o)) if(past(f, d.topic)){ naar.add(o); break; } }
        for(const o of naar){ try{ o.send(uit); }catch(e){} }
      }
      return ack();
    }
  }
  async dicht(ws){
    const k = this.kOf(ws); this.forget(ws);
    if(k) await this.meld(k, this.ctx.getWebSockets().filter(o => o !== ws).length);
  }
  async webSocketClose(ws){ try{ ws.close(); }catch(e){} await this.dicht(ws); }
  async webSocketError(ws){ await this.dicht(ws); }
}

/* ---------- Teller: potjes per dag, per spel, per speler en de laatste partijen ----------
   Een Durable Object verwerkt alles na elkaar, dus er gaat geen telling verloren als veel groepen tegelijk starten.
   Dagen van voor de teller staan nog in KV (d:datum) en worden de eerste keer overgenomen. */
export class Teller {
  constructor(ctx, env){ this.ctx = ctx; this.env = env; }
  async dag(date){
    let d = await this.ctx.storage.get('d:' + date);
    if(!d){ d = (await this.env.ACC.get('d:' + date, 'json')) || {t:0, m:{}, u:{}}; }
    return d;
  }
  async fetch(req){
    const b = await req.json();
    if(b.op === 'play'){
      const d = await this.dag(b.day);
      d.t = (d.t || 0) + 1; d.m = d.m || {}; d.u = d.u || {}; d.m[b.mode] = (d.m[b.mode] || 0) + 1; d.u[b.who] = (d.u[b.who] || 0) + 1;
      d.g = d.g || []; d.g.push(b.g); if(d.g.length > 600) d.g = d.g.slice(-600);
      d.l = d.l || {}; d.l[b.lang] = (d.l[b.lang] || 0) + 1;
      await this.ctx.storage.put('d:' + b.day, d);
      // oude dagen opruimen (na 400 dagen)
      if(Math.random() < .01){ const oud = await this.ctx.storage.list({prefix:'d:', end:'d:' + new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10)}); if(oud.size) await this.ctx.storage.delete([...oud.keys()]); }
      return Response.json({ok:true});
    }
    // bezoekers en reclame: v = bezoekers, p = keer geopend, am = mensen die reclame zagen, a = getoonde reclames per bron
    if(b.op === 'tel'){
      const k = 'v:' + b.day, d = (await this.ctx.storage.get(k)) || {v:0, p:0, am:0, a:{}};
      if(b.s === 'v'){ d.p++; d.v += b.n; } else { d.a[b.b] = (d.a[b.b] || 0) + 1; d.am += b.n; }
      await this.ctx.storage.put(k, d);
      if(Math.random() < .005){ const oud = await this.ctx.storage.list({prefix:'v:', end:'v:' + new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10)}); if(oud.size) await this.ctx.storage.delete([...oud.keys()].slice(0, 128)); }
      return Response.json({ok:true});
    }
    if(b.op === 'telDagen'){
      const m = await this.ctx.storage.get(b.dates.map(d => 'v:' + d));
      return Response.json(b.dates.map(date => Object.assign({date}, m.get('v:' + date) || {leeg:1, v:0, p:0, am:0, a:{}})));
    }
    if(b.op === 'days'){
      const out = [];
      for(const date of b.dates){ const d = await this.dag(date); out.push(b.kaal ? {m:d.m} : Object.assign({date}, d)); }
      return Response.json(out);
    }
    return Response.json({err:'bad'}, {status:400});
  }
}

/* ---------- Koningsbel: het Hof belt de hele avond spelers op ----------
   Per potje een eigen Durable Object met een wekker. Op een willekeurig moment kiest het Hof iemand die niet hoeft te rijden
   en meldingen aan heeft (of de app net open had), stuurt een pushmelding en schrijft het bevel op. Na afloop ruimt het zichzelf op. */
const HOF_WACHT = {0:[12, 25], 1:[5, 12]}; // minuten tussen twee bevelen: soms, vaak
export class Hof {
  constructor(ctx, env){ this.ctx = ctx; this.env = env; }
  async alarm(){
    const H = await this.ctx.storage.get('h'); if(!H) return;
    const now = Date.now();
    if(now >= H.tot + 12 * 3600e3){ await this.ctx.storage.deleteAll(); return; }
    if(now >= H.tot){ await this.ctx.storage.setAlarm(H.tot + 12 * 3600e3 + 1000); return; }
    await this.bel(H, now);
    const [a, z] = HOF_WACHT[H.vaak]; const next = now + (a + Math.random() * (z - a)) * 60e3;
    await this.ctx.storage.setAlarm(next < H.tot ? next : H.tot + 12 * 3600e3 + 1000);
  }
  async bel(H, now){
    const subs = await Promise.all(H.leden.map(l => this.env.ACC.get('p:' + l.tk, 'json')));
    // eerlijk: iedereen die niet rijdt kan gekozen worden, willekeurig uit wie het minst vaak geroepen is,
    // nooit twee keer achter elkaar dezelfde. Bij gelijke stand gaat wie bereikbaar is (melding of app open) voor
    let kand = H.leden.map((l, i) => i).filter(i => !H.leden[i].rij);
    const vorige = H.bev.length ? H.bev[H.bev.length - 1].i : -1;
    if(kand.length > 1) kand = kand.filter(i => i !== vorige);
    if(!kand.length) return false;
    const min = Math.min(...kand.map(i => H.leden[i].n || 0)); kand = kand.filter(i => (H.leden[i].n || 0) === min);
    const bereik = kand.filter(i => subs[i] || now - H.leden[i].seen < 90e3); if(bereik.length) kand = bereik;
    const i = kand[Math.floor(Math.random() * kand.length)], l = H.leden[i];
    l.n++; H.bev.push({at:now, i, ok:0}); if(H.bev.length > 60) H.bev = H.bev.slice(-60);
    await this.ctx.storage.put('h', H);
    if(subs[i] && this.env.VAPID_PUB && this.env.VAPID_KEY){
      let st = 0; try{ st = await webPush(this.env, subs[i].endpoint); }catch(e){}
      if(st === 404 || st === 410) await this.env.ACC.delete('p:' + l.tk);
    }
    return true;
  }
  stand(H, me){
    return {ok:true, tot:H.tot, klaar:Date.now() >= H.tot ? 1 : 0, host:H.leden[me] && H.leden[me].tk === H.host ? 1 : 0, ik:me,
      leden:H.leden.map(l => ({nm:l.nm, n:l.n, rij:l.rij})), bev:H.bev.slice(-30).map(b => ({at:b.at, i:b.i, ok:b.ok}))};
  }
  async fetch(req){
    const b = await req.json(), now = Date.now();
    if(b.op === 'start'){
      if(await this.ctx.storage.get('h')) return Response.json({err:'bestaat'});
      const H = {g:b.g, host:b.host, tot:now + b.uur * 3600e3, vaak:b.vaak, leden:b.leden, bev:[]};
      await this.ctx.storage.put('h', H);
      const [a, z] = HOF_WACHT[H.vaak]; await this.ctx.storage.setAlarm(now + (a + Math.random() * (z - a)) * 30e3);
      return Response.json({ok:true, g:b.g, tot:H.tot});
    }
    const H = await this.ctx.storage.get('h'); if(!H) return Response.json({err:'weg'});
    const me = H.leden.findIndex(l => l.tk === b.tk); if(me < 0) return Response.json({err:'nee'});
    if(b.op === 'stand'){ H.leden[me].seen = now; await this.ctx.storage.put('h', H); return Response.json(this.stand(H, me)); }
    if(b.op === 'ok'){ for(let j = H.bev.length - 1; j >= 0; j--) if(H.bev[j].i === me && !H.bev[j].ok){ H.bev[j].ok = 1; break; } await this.ctx.storage.put('h', H); return Response.json(this.stand(H, me)); }
    if(H.leden[me].tk !== H.host) return Response.json({err:'nee'});
    if(b.op === 'stop'){ if(now < H.tot){ H.tot = now; await this.ctx.storage.put('h', H); await this.ctx.storage.setAlarm(now + 12 * 3600e3 + 1000); } return Response.json(this.stand(H, me)); }
    if(b.op === 'nu'){
      if(now >= H.tot) return Response.json(this.stand(H, me));
      if(now - (H.nu || 0) < 60e3) return Response.json(Object.assign(this.stand(H, me), {wacht:1}));
      H.nu = now; await this.ctx.storage.put('h', H); await this.bel(H, now);
      return Response.json(this.stand(await this.ctx.storage.get('h'), me));
    }
    return Response.json({err:'bad'});
  }
}
