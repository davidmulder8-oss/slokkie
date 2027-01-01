// ---------- muzieklijst: voeg hier nummers toe (titel, artiest, Spotify-URI) ----------
const NUMMERS = [
  {titel: 'Thunderstruck', artiest: 'AC/DC', uri: 'spotify:track:57bgtoPSgt236HzfBOd8kj'},
  {titel: 'Highway to Hell', artiest: 'AC/DC', uri: 'spotify:track:2zYzyRzz6pRmhPzyfMEC8s'},
  {titel: 'Back In Black', artiest: 'AC/DC', uri: 'spotify:track:08mG3Y1vljYA6bvDt4Wqkj'},
  {titel: 'T.N.T.', artiest: 'AC/DC', uri: 'spotify:track:7LRMbd3LEoV5wZJvXT1Lwb'},
  {titel: 'Hells Bells', artiest: 'AC/DC', uri: 'spotify:track:69QHm3pustz01CJRwdo20z'},
  {titel: 'You Shook Me All Night Long', artiest: 'AC/DC', uri: 'spotify:track:2SiXAy7TuUkycRVbbWDEpo'},
  {titel: 'Shoot to Thrill', artiest: 'AC/DC', uri: 'spotify:track:0C80GCp0mMuBzLf3EAXqxv'},
  {titel: 'Voyage voyage', artiest: 'Desireless', uri: 'spotify:track:2d8D7uk3tbAThjRkdfrx9c'},
];
/* Jarvis-app: praten (spraak of tekst) met Jarvis op de computer thuis */
(() => {
const $ = s => document.querySelector(s);
const CFG = window.JARVIS_CFG || {};
const opslag = {get: k => { try{ return localStorage.getItem('jarvis-' + k); }catch(e){ return null; } }, set: (k, v) => { try{ v == null ? localStorage.removeItem('jarvis-' + k) : localStorage.setItem('jarvis-' + k, v); }catch(e){} }};
const LOKAAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const VAST = 'https://slokkie-acc.slokkie.workers.dev/jv';
let API = LOKAAL ? location.origin : VAST;
let TOKEN = opslag.get('token') || '';
let bezig = false, volgt = false, tab = 'vandaag', stem = opslag.get('stem') !== '0', laatsteM = +opslag.get('laatsteM') || 0;

/* ---------- het brein: zijn echte geheugen (Obsidian) als draaiende bol ---------- */
// Elke notitie is een punt, elke map een groter knooppunt, elke [[link]] een lijn. Notities van Jarvis zelf krijgen het accent,
// de nieuwste licht op. Luistert hij: de bol wordt helderder. Denkt hij: er lopen signalen langs de lijnen. Praat hij: hij ademt mee
const Brein = (() => {
  const cv = $('#brein'), cx = cv.getContext('2d'), rustig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let spec = null, W = 0, ringHoek = 0, stem = .18, zweef = {x: 0, y: 0}, knopen = [], lijnen = [], hoek = 0, kantel = -0.35, signalen = [], nieuwste = -1, toestand = 'rust', helder = 0;
  function maat(){ const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); W = r.width; zweef = {x: W / 2, y: W / 2}; cv.width = W * d; cv.height = W * d; cx.setTransform(d, 0, 0, d, 0, 0); }
  // punten gelijkmatig over een bol (Fibonacci)
  function bol(n){ const g = Math.PI * (3 - Math.sqrt(5)); return Array.from({length: n}, (_, i) => { const y = 1 - (i + .5) / n * 2, r = Math.sqrt(1 - y * y), a = i * g; return [Math.cos(a) * r, y, Math.sin(a) * r]; }); }
  function zet(d){
    const groepen = [...new Set(d.knopen.map(k => k.g))];
    const alle = groepen.map(g => ({t: g, g, hub: 1})).concat(d.knopen.map(k => ({t: k.t, g: k.g, m: k.m})));
    // vul aan tot een volle bol met stille punten, zodat een klein geheugen toch een vorm heeft
    const vul = Math.max(0, 90 - alle.length); for(let i = 0; i < vul; i++) alle.push({t: '', g: '', stil: 1});
    const p = bol(alle.length);
    // groepsknopen verspreid, notities dicht bij hun groep
    const vrij = p.map((_, i) => i), neem = v => { let best = 0, bd = 9; vrij.forEach((i, j) => { const q = p[i], dd = (q[0] - v[0]) ** 2 + (q[1] - v[1]) ** 2 + (q[2] - v[2]) ** 2; if(dd < bd){ bd = dd; best = j; } }); return p[vrij.splice(best, 1)[0]]; };
    const hubP = bol(Math.max(1, groepen.length)).map(v => v.map(x => x * .98));
    knopen = alle.map((k, i) => { if(k.hub) return Object.assign(k, {p: neem(hubP[i])}); return k; });
    knopen.forEach(k => { if(!k.p){ const h = knopen.find(x => x.hub && x.g === k.g); k.p = h && !k.stil ? neem(h.p.map(x => x + (Math.random() - .5) * .6)) : neem([Math.random() - .5, Math.random() - .5, Math.random() - .5]); } });
    const off = groepen.length;
    lijnen = d.lijnen.map(([a, b]) => [a + off, b + off]);
    d.knopen.forEach((k, i) => lijnen.push([groepen.indexOf(k.g), i + off]));
    // stille punten: met hun twee dichtste buren, als een fijn netwerk
    knopen.forEach((k, i) => { if(!k.stil) return; const afst = knopen.map((o, j) => [j, (o.p[0] - k.p[0]) ** 2 + (o.p[1] - k.p[1]) ** 2 + (o.p[2] - k.p[2]) ** 2]).filter(x => x[0] !== i).sort((x, y) => x[1] - y[1]); lijnen.push([i, afst[0][0]]); if(Math.random() < .5) lijnen.push([i, afst[1][0]]); });
    let m = 0; knopen.forEach((k, i) => { if(k.m > m){ m = k.m; nieuwste = i; } });
  }
  function teken(t){
    if(!W) maat();
    const R = W * .3, c = W / 2, snel = toestand === 'denkt' ? .006 : toestand === 'luistert' ? .0035 : .0018;
    if(!rustig) hoek += snel;
    helder += ((toestand === 'luistert' ? 1 : toestand === 'denkt' ? .6 : toestand === 'praat' ? .8 : 0) - helder) * .06;
    const adem = toestand === 'praat' ? 1 + Math.sin(t / 140) * .015 : 1;
    const sa = Math.sin(hoek), ca = Math.cos(hoek), sk = Math.sin(kantel), ck = Math.cos(kantel);
    const proj = knopen.map(k => { let [x, y, z] = k.p; [x, z] = [x * ca - z * sa, x * sa + z * ca]; [y, z] = [y * ck - z * sk, y * sk + z * ck]; const f = 2.6 / (2.6 - z); return {x: c + x * R * f * adem, y: c + y * R * f * adem, z, f}; });
    cx.clearRect(0, 0, W, W);
    const rand = R * 1.083 * adem; // de rand van de bol in perspectief
    // hologramringen rond de bol: maatstreepjes, boogsegmenten en een gestippelde buitenring; ze versnellen en pulseren op zijn stem
    if(!rustig) ringHoek += (toestand === 'praat' ? .004 + stem * .03 : toestand === 'denkt' ? .012 : toestand === 'luistert' ? .007 : .0025);
    const puls = .55 + stem * .9, C = 'rgba(95,227,255,';
    cx.save(); cx.translate(c, c);
    const r1 = rand + W * .035, r2 = rand + W * .075, r3 = W * .47;
    // ring 1: dunne cirkel met maatstreepjes
    cx.rotate(ringHoek); cx.strokeStyle = C + (.28 * puls) + ')'; cx.lineWidth = .8; cx.beginPath(); cx.arc(0, 0, r1, 0, 7); cx.stroke();
    for(let i = 0; i < 72; i++){ const a = i / 72 * Math.PI * 2, lang = i % 6 === 0 ? W * .022 : W * .009; cx.strokeStyle = C + ((i % 6 === 0 ? .7 : .3) * puls) + ')'; cx.beginPath(); cx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); cx.lineTo(Math.cos(a) * (r1 + lang), Math.sin(a) * (r1 + lang)); cx.stroke(); }
    // ring 2: drie dikke boogsegmenten die de andere kant op draaien
    cx.rotate(-ringHoek * 2.6); cx.lineWidth = W * .012; cx.lineCap = 'butt'; cx.shadowColor = '#5fe3ff'; cx.shadowBlur = 8 * puls;
    for(let i = 0; i < 3; i++){ const a = i * Math.PI * 2 / 3; cx.strokeStyle = C + (.5 * puls) + ')'; cx.beginPath(); cx.arc(0, 0, r2, a, a + 1.25); cx.stroke(); cx.strokeStyle = C + (.25 * puls) + ')'; cx.beginPath(); cx.arc(0, 0, r2, a + 1.38, a + 1.5); cx.stroke(); }
    cx.shadowBlur = 0;
    // ring 3: gestippelde buitenring met vier markeringen
    cx.rotate(ringHoek * 1.9); cx.lineWidth = 1; cx.setLineDash([2, 7]); cx.strokeStyle = C + (.35 * puls) + ')'; cx.beginPath(); cx.arc(0, 0, r3, 0, 7); cx.stroke(); cx.setLineDash([]);
    for(let i = 0; i < 4; i++){ const a = i * Math.PI / 2; cx.fillStyle = C + (.8 * puls) + ')'; cx.beginPath(); cx.moveTo(Math.cos(a) * (r3 - W * .02), Math.sin(a) * (r3 - W * .02)); cx.lineTo(Math.cos(a + .03) * r3, Math.sin(a + .03) * r3); cx.lineTo(Math.cos(a - .03) * r3, Math.sin(a - .03) * r3); cx.fill(); }
    cx.restore();
    // klokring: zestig streepjes die niet meedraaien, de seconden van deze minuut lichten op
    const nuK = new Date(), sec = nuK.getSeconds() + nuK.getMilliseconds() / 1000, rk = W * .438;
    cx.save(); cx.translate(c, c); cx.lineWidth = Math.max(1.5, W * .005); cx.shadowColor = '#5fe3ff';
    for(let i = 0; i < 60; i++){ const a = i / 60 * Math.PI * 2 - Math.PI / 2, aan = i <= sec, lang = i % 5 === 0 ? W * .024 : W * .014;
      cx.shadowBlur = aan ? 4 : 0; cx.strokeStyle = aan ? `rgba(150,240,255,${i % 5 === 0 ? 1 : .8})` : 'rgba(95,227,255,.16)'; cx.beginPath(); cx.moveTo(Math.cos(a) * rk, Math.sin(a) * rk); cx.lineTo(Math.cos(a) * (rk - lang), Math.sin(a) * (rk - lang)); cx.stroke(); }
    const as = sec / 60 * Math.PI * 2 - Math.PI / 2; cx.fillStyle = '#bff4ff'; cx.shadowColor = '#5fe3ff'; cx.shadowBlur = 8; cx.beginPath(); cx.arc(Math.cos(as) * rk, Math.sin(as) * rk, W * .007, 0, 7); cx.fill(); cx.shadowBlur = 0;
    // stemspectrum: bij luisteren de echte microfoon, bij praten zijn stemgolf
    if(toestand === 'luistert' || toestand === 'praat'){
      let vals = null; if(toestand === 'luistert' && typeof meter !== 'undefined' && meter){ spec = spec || new Uint8Array(meter.frequencyBinCount); meter.getByteFrequencyData(spec); vals = spec; }
      const N = 72; cx.lineWidth = Math.max(1.5, W * .006); cx.lineCap = 'round';
      for(let i = 0; i < N; i++){ const j = i < N / 2 ? i : N - 1 - i; let v;
        if(vals) v = vals[2 + j * 3] / 255; else v = stem * (.35 + .65 * Math.abs(Math.sin(j * .7 + t / 110) * Math.sin(j * .23 - t / 170)));
        const a = i / N * Math.PI * 2 - Math.PI / 2, r0 = rand + W * .006, r1s = r0 + W * .004 + v * W * .045;
        cx.strokeStyle = `rgba(95,227,255,${.35 + v * .6})`; cx.beginPath(); cx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); cx.lineTo(Math.cos(a) * r1s, Math.sin(a) * r1s); cx.stroke(); }
    }
    cx.restore();
    // schil: een zacht volume met licht van linksboven en een haarlijn als rand
    const sh = cx.createRadialGradient(c - rand * .3, c - rand * .35, rand * .05, c, c, rand);
    sh.addColorStop(0, 'rgba(95,227,255,.07)'); sh.addColorStop(.75, 'rgba(95,227,255,.02)'); sh.addColorStop(1, 'rgba(95,227,255,.06)');
    cx.fillStyle = sh; cx.beginPath(); cx.arc(c, c, rand, 0, 7); cx.fill();
    cx.strokeStyle = 'rgba(95,227,255,.22)'; cx.lineWidth = .75; cx.beginPath(); cx.arc(c, c, rand, 0, 7); cx.stroke();
    // lijnen en punten in twee lagen: de achterkant, dan het licht, dan de voorkant
    const lijnLaag = voor => { for(const [a, b] of lijnen){ const p = proj[a], q = proj[b]; if(!p || !q) continue; const zm = (p.z + q.z) / 2; if((zm >= 0) !== voor) continue; const d = (zm + 1) / 2, eigen = knopen[a].g === 'Jarvis' || knopen[b].g === 'Jarvis';
      cx.lineWidth = voor ? .7 : .45;
      cx.strokeStyle = eigen ? `rgba(127,211,230,${.05 + d * d * (.42 + helder * .25)})` : `rgba(150,225,245,${.03 + d * d * (.2 + helder * .1)})`;
      cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(q.x, q.y); cx.stroke(); } };
    const volg = proj.map((p, i) => i).sort((i, j) => proj[i].z - proj[j].z);
    const puntLaag = voor => { for(const i of volg){ const k = knopen[i], p = proj[i]; if((p.z >= 0) !== voor) continue; const d = (p.z + 1) / 2;
      const r = (k.hub ? 3.2 : k.stil ? 1 : 1.9) * p.f, eigen = k.g === 'Jarvis';
      cx.fillStyle = i === nieuwste ? `rgba(127,211,230,${.6 + d * .4})` : eigen ? `rgba(127,211,230,${.2 + d * d * (.65 + helder * .2)})` : k.stil ? `rgba(150,225,245,${.05 + d * d * .25})` : `rgba(200,242,255,${.15 + d * d * (.7 + helder * .15)})`;
      cx.beginPath(); cx.arc(p.x, p.y, r, 0, 7); cx.fill();
      // een klein lichtpuntje op de voorste knopen geeft ze volume
      if(voor && !k.stil && d > .75){ cx.fillStyle = `rgba(255,255,255,${(d - .75) * 1.6})`; cx.beginPath(); cx.arc(p.x - r * .3, p.y - r * .3, r * .38, 0, 7); cx.fill(); }
      if(i === nieuwste){ cx.strokeStyle = `rgba(127,211,230,${.25 + Math.sin(t / 600) * .15})`; cx.lineWidth = 1; cx.beginPath(); cx.arc(p.x, p.y, r + 4, 0, 7); cx.stroke(); }
      if(k.hub && p.z > .55){ cx.fillStyle = `rgba(164,169,176,${(p.z - .55) * 1.6})`; cx.font = '11px "IBM Plex Sans", sans-serif'; cx.textAlign = 'center'; cx.fillText(k.t, p.x, p.y - r - 6); }
    } };
    lijnLaag(false); puntLaag(false);
    // het blauwe licht in het midden: een brede zachte gloed, een kern, en het beweegt en flakkert mee als hij praat
    const praat = toestand === 'praat';
    stem += ((praat ? .55 + .45 * Math.abs(Math.sin(t / 95) * Math.sin(t / 37 + 1.3)) : toestand === 'luistert' ? .35 : toestand === 'denkt' ? .3 + .1 * Math.sin(t / 300) : .18) - stem) * (praat ? .35 : .05);
    const lx = c + (praat ? Math.sin(t / 410) * R * .09 : 0), ly = c + (praat ? Math.cos(t / 530) * R * .07 : 0);
    zweef.x += (lx - zweef.x) * .08; zweef.y += (ly - zweef.y) * .08;
    const halo = cx.createRadialGradient(zweef.x, zweef.y, 0, zweef.x, zweef.y, R * .95);
    halo.addColorStop(0, `rgba(127,211,230,${.07 + stem * .1})`); halo.addColorStop(.5, `rgba(127,211,230,${.025 + stem * .04})`); halo.addColorStop(1, 'rgba(127,211,230,0)');
    cx.fillStyle = halo; cx.beginPath(); cx.arc(zweef.x, zweef.y, R * .95, 0, 7); cx.fill();
    const gr = R * (.22 + stem * .4), gl = cx.createRadialGradient(zweef.x, zweef.y, 0, zweef.x, zweef.y, gr);
    gl.addColorStop(0, `rgba(200,240,250,${.4 + stem * .55})`); gl.addColorStop(.2, `rgba(127,211,230,${.16 + stem * .3})`); gl.addColorStop(.55, `rgba(127,211,230,${.04 + stem * .08})`); gl.addColorStop(1, 'rgba(127,211,230,0)');
    cx.fillStyle = gl; cx.beginPath(); cx.arc(zweef.x, zweef.y, gr, 0, 7); cx.fill();
    cx.fillStyle = `rgba(236,250,253,${.7 + stem * .3})`; cx.beginPath(); cx.arc(zweef.x, zweef.y, 2 + stem * 2.6, 0, 7); cx.fill();
    lijnLaag(true);
    // signalen langs lijnen als hij denkt
    if(toestand === 'denkt' && lijnen.length && Math.random() < .25) signalen.push({l: lijnen[Math.random() * lijnen.length | 0], t: 0});
    signalen = signalen.filter(s => (s.t += .03) < 1);
    for(const s of signalen){ const p = proj[s.l[0]], q = proj[s.l[1]]; if(!p || !q) continue; cx.fillStyle = `rgba(127,211,230,${Math.sin(s.t * Math.PI) * .9})`; cx.beginPath(); cx.arc(p.x + (q.x - p.x) * s.t, p.y + (q.y - p.y) * s.t, 1.6, 0, 7); cx.fill(); }
    puntLaag(true);
    requestAnimationFrame(teken);
  }
  addEventListener('resize', () => { W = 0; });
  zet({knopen: [], lijnen: []}); requestAnimationFrame(teken);
  return {zet, toestand: s => { toestand = s; }};
})();
/* ---------- muziek: eigen speler via de Spotify iFrame API ---------- */
(() => {
  const paneel = $('#mpaneel'), knop = $('#muziek'), fmtT = s => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  let api = null, ctrl = null, laden = null, bron = 'sp', yt = null, ytLaden = null, ytLijst = false, ytT = 0, nr = -1, eigen = null, pos = 0, duur = 0, gepauzeerd = true, sleept = false, volgendeBezig = false, gespeeld = false;
  const zetOpen = open => { paneel.hidden = !open; knop.setAttribute('aria-expanded', open); if(open) start(); };
  knop.onclick = () => zetOpen(paneel.hidden); $('#mdicht').onclick = () => zetOpen(false); $('#mBalkOpen').onclick = () => zetOpen(true);
  // de lijst
  NUMMERS.forEach((n, i) => { const li = document.createElement('li'); li.innerHTML = '<i></i><div><b></b><span></span></div>'; li.querySelector('i').textContent = i + 1; li.querySelector('b').textContent = n.titel; li.querySelector('span').textContent = n.artiest; li.onclick = () => speel(i); $('#mLijst').appendChild(li); });
  // de API pas laden als hij nodig is
  function start(){ if(laden) return laden; laden = new Promise(klaar => {
      window.onSpotifyIframeApiReady = A => { api = A; api.createController($('#mEmbed'), {width: '100%', height: 80, uri: NUMMERS[0].uri}, c => { ctrl = c;
        c.addListener('playback_update', e => { const d = e.data; gepauzeerd = d.isPaused; duur = d.duration / 1000; pos = d.position / 1000; if(!d.isPaused) gespeeld = true; toon();
          if(gespeeld && duur > 0 && pos >= duur - .8 && !volgendeBezig){ volgendeBezig = true; setTimeout(() => { volgendeBezig = false; volgende(); }, 400); } });
        klaar(); }); };
      const sc = document.createElement('script'); sc.src = 'https://open.spotify.com/embed/iframe-api/v1'; sc.async = true; document.head.appendChild(sc); }); return laden; }
  /* ---------- echte Spotify-koppeling (PKCE: alleen de Client ID, geen geheim) ---------- */
  const SP_ID = '2e850266295d45508a62acfab3dd1d4c', SP_TERUG = 'https://slokkiespel.nl/JARVIS/', SPK = 'jarvis-sp';
  const SP_RECHTEN = 'streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state user-read-currently-playing playlist-read-private playlist-read-collaborative user-library-read';
  let sp = null, spSpeler = null, spApparaat = null, spNu = null, spLaden = null;
  try{ sp = JSON.parse(localStorage.getItem(SPK) || 'null'); }catch(e){}
  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function spInloggen(){
    const v = b64(crypto.getRandomValues(new Uint8Array(48))), st = b64(crypto.getRandomValues(new Uint8Array(16)));
    sessionStorage.setItem('jarvis-sp-v', v); sessionStorage.setItem('jarvis-sp-st', st);
    const ch = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
    location.href = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({response_type: 'code', client_id: SP_ID, scope: SP_RECHTEN, redirect_uri: SP_TERUG, state: st, code_challenge_method: 'S256', code_challenge: ch});
  }
  async function spToken(body){
    const r = await fetch('https://accounts.spotify.com/api/token', {method: 'POST', headers: {'content-type': 'application/x-www-form-urlencoded'}, body: new URLSearchParams(Object.assign({client_id: SP_ID}, body))});
    const d = await r.json(); if(!r.ok) throw new Error(d.error_description || d.error || 'token');
    sp = {at: d.access_token, rt: d.refresh_token || (sp && sp.rt), exp: Date.now() + (d.expires_in - 60) * 1000}; localStorage.setItem(SPK, JSON.stringify(sp)); return sp.at;
  }
  async function spAt(){ if(!sp) return null; if(Date.now() < sp.exp) return sp.at; try{ return await spToken({grant_type: 'refresh_token', refresh_token: sp.rt}); }catch(e){ spUitloggen(); return null; } }
  function spUitloggen(){ sp = null; localStorage.removeItem(SPK); try{ spSpeler?.disconnect(); }catch(e){} spSpeler = null; spApparaat = null; spLaden = null; if(bron === 'sdk') bron = 'sp'; spKnoppen(); }
  async function spApi(pad, o = {}){
    const at = await spAt(); if(!at) throw new Error('Spotify is niet gekoppeld');
    const r = await fetch('https://api.spotify.com/v1' + pad, Object.assign({}, o, {headers: Object.assign({authorization: 'Bearer ' + at}, o.body ? {'content-type': 'application/json'} : {})}));
    if(r.status === 204) return null; const d = await r.json().catch(() => null);
    if(!r.ok){ const m = (d && d.error && d.error.message) || ('Spotify gaf fout ' + r.status); throw new Error(/not registered|developer dashboard/i.test(m) || r.status === 403 ? 'Spotify laat je account nog niet toe. Voeg je Spotify-e-mail toe bij User Management van je app op developer.spotify.com.' : m); } return d;
  }
  // terug van het Spotify-inlogscherm
  (async () => { const q = new URLSearchParams(location.search); if(!q.has('code') && !q.has('error')) return;
    const st = sessionStorage.getItem('jarvis-sp-st'), v = sessionStorage.getItem('jarvis-sp-v'); history.replaceState(null, '', location.pathname);
    if(q.get('state') !== st || !v){ return; } sessionStorage.removeItem('jarvis-sp-v'); sessionStorage.removeItem('jarvis-sp-st');
    if(q.has('error')){ $('#mfout').textContent = 'Spotify koppelen is geannuleerd.'; $('#mfout').hidden = false; zetOpen(true); return; }
    try{ await spToken({grant_type: 'authorization_code', code: q.get('code'), redirect_uri: SP_TERUG, code_verifier: v}); spKnoppen(); zetOpen(true); spStart(); }
    catch(e){ $('#mfout').textContent = 'Spotify koppelen mislukte: ' + e.message; $('#mfout').hidden = false; zetOpen(true); } })();
  function spKnoppen(){ const aan = !!sp; $('#spKoppel').hidden = aan; $('#spStand').hidden = !aan; $('#spLijsten').hidden = !aan; $('#spUit').hidden = !aan;
    $('#mlink').placeholder = aan ? 'Zoek een nummer, artiest of playlist' : 'Plak een Spotify- of YouTube-link';
    $('.muitleg').textContent = aan ? 'Spotify is gekoppeld: hele nummers met je eigen account. Op de telefoon speelt hij af via je Spotify-app.' : 'Koppel Spotify voor hele nummers en zoeken. Zonder koppeling: fragmenten van 30 seconden. YouTube-links werken altijd.'; }
  // de speler in de browser (werkt op de pc; telefoons ondersteunt Spotify niet, daar gaat het via de app)
  function spStart(){ if(spLaden) return spLaden; if(!sp) return Promise.resolve(false);
    spLaden = new Promise(klaar => {
      if(matchMedia('(pointer: coarse)').matches) return klaar(false);
      const t = setTimeout(() => klaar(false), 12000);
      window.onSpotifyWebPlaybackSDKReady = () => {
        spSpeler = new Spotify.Player({name: 'Jarvis', volume: 0.7, getOAuthToken: cb => spAt().then(a => a && cb(a))});
        spSpeler.addListener('ready', ({device_id}) => { spApparaat = device_id; clearTimeout(t); klaar(true); });
        spSpeler.addListener('not_ready', () => { spApparaat = null; });
        ['initialization_error', 'authentication_error', 'account_error'].forEach(n => spSpeler.addListener(n, ({message}) => { clearTimeout(t); $('#mfout').textContent = n === 'account_error' ? 'Spotify: hiervoor is Premium nodig.' : 'Spotify-speler: ' + message; $('#mfout').hidden = false; klaar(false); }));
        spSpeler.addListener('player_state_changed', s => { if(!s) return; spNu = s.track_window.current_track; if(bron !== 'sdk') return; gepauzeerd = s.paused; pos = s.position / 1000; duur = s.duration / 1000; toon(); });
        spSpeler.connect();
      };
      const sc = document.createElement('script'); sc.src = 'https://sdk.scdn.co/spotify-player.js'; sc.async = true; document.head.appendChild(sc);
    }); return spLaden; }
  let spT = 0;
  function spVolg(){ clearInterval(spT); spT = setInterval(async () => { if(bron !== 'sdk') return clearInterval(spT);
    if(spSpeler && spApparaat){ const s = await spSpeler.getCurrentState(); if(s){ pos = s.position / 1000; gepauzeerd = s.paused; toon(); } return; }
    try{ const d = await spApi('/me/player'); if(d && d.item){ spNu = {name: d.item.name, artists: d.item.artists, album: d.item.album}; pos = d.progress_ms / 1000; duur = d.item.duration_ms / 1000; gepauzeerd = !d.is_playing; toon(); } }catch(e){} }, 1000); }
  async function spSpeel(wat){
    const ok = await spStart(); let dev = ok ? spApparaat : null;
    if(!dev){ const d = await spApi('/me/player/devices'); const a = (d.devices || []).find(x => x.is_active) || (d.devices || [])[0]; dev = a && a.id; }
    if(!dev){ $('#mfout').textContent = 'Geen Spotify-speler gevonden. Open de Spotify-app op je telefoon en probeer het opnieuw.'; $('#mfout').hidden = false; return false; }
    try{ ctrl?.pause(); }catch(e){} try{ yt?.pauseVideo(); }catch(e){}
    naarBron('sp'); bron = 'sdk'; $('#mfout').hidden = true;
    await spApi('/me/player/play?device_id=' + encodeURIComponent(dev), {method: 'PUT', body: JSON.stringify(/:track:/.test(wat) ? {uris: [wat]} : {context_uri: wat})});
    gepauzeerd = false; spVolg(); return true;
  }
  function spRij(item, kop){ const li = document.createElement('li'); const img = (item.album || item).images; li.innerHTML = '<i></i><div><b></b><span></span></div>';
    const u = img && img.length ? img[img.length - 1].url : ''; if(/^https:\/\/[a-z0-9.-]+\.(scdn\.co|spotifycdn\.com)\//.test(u)){ const im = document.createElement('img'); im.src = u; im.alt = ''; li.querySelector('i').replaceWith(im); }
    li.querySelector('b').textContent = item.name; li.querySelector('span').textContent = kop === 'track' ? item.artists.map(a => a.name).join(', ') : kop === 'playlist' ? 'Playlist' + (item.owner ? ' · ' + item.owner.display_name : '') : 'Artiest';
    li.onclick = () => { nr = -1; eigen = item.uri; spSpeel(item.uri); }; return li; }
  function spToonLijst(groepen){ const ol = $('#mZoek'); ol.innerHTML = ''; groepen.forEach(([titel, soort, items]) => { if(!items.length) return; const k = document.createElement('li'); k.className = 'mzoekkop'; k.textContent = titel; ol.appendChild(k); items.forEach(x => x && ol.appendChild(spRij(x, soort))); }); ol.hidden = !ol.children.length; }
  async function spZoek(q){ const d = await spApi('/search?' + new URLSearchParams({q, type: 'track,playlist,artist', limit: '6'}));
    const tr = (d.tracks?.items || []).filter(Boolean), pl = (d.playlists?.items || []).filter(Boolean).slice(0, 4), ar = (d.artists?.items || []).filter(Boolean).slice(0, 2);
    spToonLijst([['Nummers', 'track', tr], ['Artiesten', 'artist', ar], ['Playlists', 'playlist', pl]]); return {tr, pl, ar}; }
  $('#spKoppel').onclick = spInloggen; $('#spUit').onclick = () => { spUitloggen(); $('#mZoek').hidden = true; };
  $('#spLijsten').onclick = async () => { try{ const d = await spApi('/me/playlists?limit=30'); spToonLijst([['Mijn playlists', 'playlist', (d.items || []).filter(Boolean)]]); }catch(e){ $('#mfout').textContent = e.message; $('#mfout').hidden = false; } };
  spKnoppen(); if(sp) setTimeout(spStart, 2000);
  // voor spraak: "speel ..." zoekt en speelt meteen het beste resultaat
  window.Muziek = {
    gekoppeld: () => !!sp,
    async speel(q){ const r = await spZoek(q); const best = /\b(playlist|lijst)\b/i.test(q) ? r.pl[0] || r.tr[0] : r.tr[0] || r.pl[0]; if(!best) return null; nr = -1; eigen = best.uri; await spSpeel(best.uri); return best.name + (best.artists ? ' van ' + best.artists[0].name : ''); },
    pauze: () => { if(bron === 'sdk' && !gepauzeerd) speelPauze(); else if(bron !== 'sdk' && !gepauzeerd) speelPauze(); },
    door: () => speelPauze(), volgende: () => volgende(), vorige: () => vorige()
  };
  function toon(){
    const ytD = bron === 'yt' && yt?.getVideoData ? yt.getVideoData() : null;
    const spT2 = bron === 'sdk' && spNu ? spNu : null;
    const titel = spT2 ? spT2.name : nr >= 0 ? NUMMERS[nr].titel : ytD ? (ytD.title || 'YouTube') : eigen ? 'Eigen Spotify-link' : 'Kies een nummer', artiest = spT2 ? spT2.artists.map(a => a.name).join(', ') : nr >= 0 ? NUMMERS[nr].artiest : ytD ? (ytD.author || 'YouTube') : eigen ? 'Spotify' : 'AC/DC, Voyage of een eigen link';
    $('#mTitel').textContent = titel; $('#mArtiest').textContent = artiest; $('#mbTitel').textContent = titel + (nr >= 0 || spT2 ? ' · ' + artiest : '');
    if(!sleept){ $('#mSchuif').max = Math.floor(duur); $('#mSchuif').value = Math.floor(pos); $('#mPos').textContent = fmtT(pos); }
    $('#mDuur').textContent = fmtT(duur); $('#mbTijd').textContent = fmtT(pos) + ' / ' + fmtT(duur);
    $('#mbVoortgang').style.setProperty('--p', (duur ? pos / duur * 100 : 0) + '%');
    const speelt = !gepauzeerd; paneel.classList.toggle('speelt', speelt); $('#mBalk').classList.toggle('speelt', speelt);
    document.querySelectorAll('#mLijst li').forEach((li, i) => li.classList.toggle('nu', i === nr));
    $('#mBalk').hidden = nr < 0 && !eigen && bron !== 'sdk';
    const im = spT2 && spT2.album && spT2.album.images; window.MuziekNu = {titel: nr < 0 && !eigen && bron !== 'sdk' && !ytD ? '' : titel, artiest, pos, duur, speelt: !gepauzeerd, beeld: im && im.length ? im[im.length - 1].url : ''}; document.dispatchEvent(new Event('muziek'));
  }
  // YouTube: eigen speler via de IFrame API, de video blijft zichtbaar in het paneel
  function ytStart(){ if(ytLaden) return ytLaden; ytLaden = new Promise(klaar => {
      window.onYouTubeIframeAPIReady = () => { yt = new YT.Player('mYt', {width: '100%', height: '100%', playerVars: {playsinline: 1, rel: 0, modestbranding: 1},
        events: {onReady: () => klaar(), onStateChange: e => { if(e.data === 0 && !ytLijst){ gepauzeerd = true; toon(); } }}}); };
      const sc = document.createElement('script'); sc.src = 'https://www.youtube.com/iframe_api'; sc.async = true; document.head.appendChild(sc); }); return ytLaden; }
  function naarYt(l){ const t = String(l).trim(); let m = t.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/), lijstM = t.match(/[?&]list=([A-Za-z0-9_-]{10,64})/);
    if(!/youtu\.?be/.test(t) || (!m && !lijstM)) return null; return {v: m ? m[1] : null, lijst: lijstM ? lijstM[1] : null}; }
  function naarBron(b){ bron = b; paneel.classList.toggle('yt', b === 'yt'); $('#mYtVak').hidden = b !== 'yt';
    if(b === 'yt'){ try{ ctrl?.pause(); }catch(e){} try{ if(bron === 'yt' && spSpeler) spSpeler.pause(); }catch(e){} clearInterval(ytT); ytT = setInterval(ytBij, 500); } else { clearInterval(ytT); try{ yt?.pauseVideo(); }catch(e){} } }
  function ytBij(){ if(!yt?.getPlayerState) return; const st = yt.getPlayerState(); pos = yt.getCurrentTime() || 0; duur = yt.getDuration() || 0; gepauzeerd = st !== 1 && st !== 3; toon(); }
  async function ytLaad(d){ await ytStart(); naarBron('yt'); nr = -1; eigen = d; ytLijst = !!d.lijst;
    if(d.lijst) yt.loadPlaylist(d.v ? {list: d.lijst, listType: 'playlist', index: 0} : {list: d.lijst, listType: 'playlist'}); else yt.loadVideoById(d.v); toon(); }
  async function laad(uri){ naarBron('sp'); await start(); gespeeld = false; pos = 0; duur = 0; ctrl.loadUri(uri); setTimeout(() => ctrl.play(), 500); toon(); }
  function speel(i){ nr = (i + NUMMERS.length) % NUMMERS.length; eigen = null; if(sp){ spSpeel(NUMMERS[nr].uri).catch(() => laad(NUMMERS[nr].uri)); return; } laad(NUMMERS[nr].uri); }
  function volgende(){ if(bron === 'sdk'){ if(spSpeler && spApparaat) spSpeler.nextTrack(); else spApi('/me/player/next', {method: 'POST'}).catch(() => {}); return; } if(bron === 'yt'){ if(ytLijst) yt.nextVideo(); return; } if(nr >= 0) speel(nr + 1); }
  function vorige(){ if(bron === 'sdk'){ if(spSpeler && spApparaat) spSpeler.previousTrack(); else spApi('/me/player/previous', {method: 'POST'}).catch(() => {}); return; } if(bron === 'yt'){ if(pos > 3 || !ytLijst) yt.seekTo(0, true); else yt.previousVideo(); return; } if(pos > 3 && ctrl) ctrl.seek(0); else if(nr >= 0) speel(nr - 1); }
  async function speelPauze(){ if(bron === 'sdk'){ if(spSpeler && spApparaat) spSpeler.togglePlay(); else spApi(gepauzeerd ? '/me/player/play' : '/me/player/pause', {method: 'PUT'}).catch(() => {}); gepauzeerd = !gepauzeerd; toon(); return; } if(bron === 'yt' && yt){ yt.getPlayerState() === 1 ? yt.pauseVideo() : yt.playVideo(); return; } if(nr < 0 && !eigen) return speel(0); await start(); ctrl.togglePlay(); }
  const zoek = t => { if(bron === 'sdk'){ if(spSpeler && spApparaat) spSpeler.seek(t * 1000); else spApi('/me/player/seek?position_ms=' + Math.round(t * 1000), {method: 'PUT'}).catch(() => {}); return; } if(bron === 'yt'){ yt?.seekTo(t, true); } else if(ctrl) ctrl.seek(t); };
  const spring = d => zoek(Math.max(0, Math.min(duur - 1, pos + d)));
  document.querySelectorAll('[data-m]').forEach(b => b.onclick = ev => { ev.stopPropagation(); ({vorige, volgende, speel: speelPauze, terug: () => spring(-10), vooruit: () => spring(10)})[b.dataset.m](); });
  const sch = $('#mSchuif'); sch.oninput = () => { sleept = true; $('#mPos').textContent = fmtT(+sch.value); }; sch.onchange = () => { sleept = false; zoek(+sch.value); };
  // eigen link: https://open.spotify.com/(intl-nl/)track/ID of spotify:track:ID
  const naarUri = l => { const m = String(l).trim().match(/(?:open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?|spotify:)(playlist|album|track|artist|episode|show)[\/:]([A-Za-z0-9]{10,40})/); return m ? `spotify:${m[1]}:${m[2]}` : null; };
  $('#mform').onsubmit = ev => { ev.preventDefault(); const l = $('#mlink').value, u = naarUri(l), y = u ? null : naarYt(l); if(!u && !y && sp && l.trim()){ $('#mfout').hidden = true; spZoek(l.trim()).catch(e => { $('#mfout').textContent = e.message; $('#mfout').hidden = false; }); return; }
    if(u && sp){ $('#mfout').hidden = true; nr = -1; eigen = u; spSpeel(u).catch(e => { $('#mfout').textContent = e.message; $('#mfout').hidden = false; }); return; }
    $('#mfout').textContent = 'Dit is geen Spotify- of YouTube-link die ik kan afspelen.'; $('#mfout').hidden = !!(u || y); if(!u && !y) return; localStorage.setItem('jarvis-spotify', l.trim()); if(y){ ytLaad(y); return; } nr = -1; eigen = u; laad(u); };
  const bewaard = localStorage.getItem('jarvis-spotify'); if(bewaard) $('#mlink').value = bewaard;
  $('#mopen').onclick = () => { if(matchMedia('(pointer: coarse)').matches){ const t = Date.now(); location.href = 'spotify:'; setTimeout(() => { if(!document.hidden && Date.now() - t < 2500) window.open('https://open.spotify.com', '_blank'); }, 1500); } else window.open('https://open.spotify.com', '_blank', 'noopener'); };
})();
async function laadBrein(){ try{ const r = await api('/api/geheugen'); if(r.ok) Brein.zet(await r.json()); }catch(e){} }

/* ---------- toestand ---------- */
function stand(s, tekst, sub){
  document.body.className = s; Brein.toestand(s);
  tekst = tekst === 'JARVIS' ? 'Jarvis' : tekst.charAt(0) + tekst.slice(1).toLowerCase();
  $('#status').firstChild.nodeValue = tekst;
  $('#sub').textContent = sub || '';
}
const rust = () => { stand('rust', !spraak ? 'TYP EEN OPDRACHT' : gesprek ? 'IN GESPREK' : 'TIK OM TE PRATEN', gesprek && spraak ? 'Ik luister zo weer mee. Tik om te stoppen' : ''); setTimeout(luisterWeer, 600); };
function klok(){ const d = new Date(); $('#klok').textContent = d.toLocaleTimeString('nl-NL', {hour:'2-digit', minute:'2-digit', second:'2-digit'}); aftellen(); }
setInterval(klok, 1000);
function dot(s){ $('#dot').className = 'dot ' + (s || ''); }

/* ---------- gesprek ---------- */
const lijst = $('#lijst');
// telefoon: de hele pagina scrolt mee, alleen het brein (met de status) blijft bovenin staan.
// Op de computer valt de omhulling weg (display: contents), zodat de kolommen blijven zoals ze zijn.
const SMAL = matchMedia('(max-width: 899px)');
(() => { const vast = document.createElement('div'); vast.id = 'vast'; $('#reactor').before(vast); vast.append($('#reactor'), $('#status')); })();
// bestaande code zet lijst.scrollTop; op de telefoon vertalen we dat naar het scrollen van de pagina
(() => { const d = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop'), pag = () => document.scrollingElement || document.documentElement, begin = () => lijst.offsetTop - $('#vast').offsetHeight;
  Object.defineProperty(lijst, 'scrollTop', {configurable: true,
    get(){ return SMAL.matches && !werkAan() ? Math.max(0, pag().scrollTop - begin()) : d.get.call(this); },
    set(v){ if(!SMAL.matches || werkAan()) return d.set.call(this, v); if(v <= 0){ if(tabNet) pag().scrollTop = 0; else if(pag().scrollTop > begin()) pag().scrollTop = Math.max(0, begin()); return; } pag().scrollTop = begin() + v; }});
})();
let tabNet = false;
function typ(el, tekst){ if(RUSTIG || tekst.length > 320){ el.textContent = tekst; return; } el.textContent = ''; el.classList.add('typt'); let i = 0; const per = Math.max(3, Math.ceil(tekst.length / 45));
  const tik = () => { i = Math.min(tekst.length, i + per); el.textContent = tekst.slice(0, i); lijst.scrollTop = lijst.scrollHeight; if(i < tekst.length) setTimeout(tik, 16); else el.classList.remove('typt'); }; tik(); }
function regel(wie, tekst, live){
  if(tab !== 'gesprek') return null;
  if(wie === 'jarvis'){ delen(tekst).forEach(d => { if(d.blok) lijst.appendChild(kaart(d.blok)); else if(d.tekst.trim()){ const el = document.createElement('div'); el.className = 'b jarvis'; lijst.appendChild(el); if(live) typ(el, d.tekst.trim()); else el.textContent = d.tekst.trim(); } }); lijst.scrollTop = lijst.scrollHeight; return; }
  const el = document.createElement('div');
  el.className = wie === 'jij' ? 'b jij' : wie === 'werk' ? 'werk' : 'b sys';
  el.textContent = tekst; lijst.appendChild(el); lijst.scrollTop = lijst.scrollHeight; return el;
}
// tekst en beeldblokken (```jarvis {...}```) uit elkaar halen
function delen(t){
  const uit = [], re = /```jarvis\s*([\s\S]*?)```/g; let m, i = 0;
  while((m = re.exec(t))){ uit.push({tekst: t.slice(i, m.index)}); try{ uit.push({blok: JSON.parse(m[1])}); }catch(e){ uit.push({tekst: m[1]}); } i = re.lastIndex; }
  uit.push({tekst: t.slice(i)}); return uit;
}
const spreekTekst = t => delen(t).filter(d => !d.blok).map(d => d.tekst).join(' ').replace(/```[\s\S]*?```/g, '').trim();
const el = (tag, cls, txt) => { const e = document.createElement(tag); if(cls) e.className = cls; if(txt != null) e.textContent = txt; return e; };
const getal = v => typeof v === 'number' ? v : parseFloat(String(v).replace(/\./g, '').replace(',', '.')) || 0;
const kort = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'K' : n >= 1e3 ? (n / 1e3).toFixed(1).replace('.', ',') + 'K' : String(Math.round(n));
// een beeldkaart: cijfers, staafgrafiek, lijngrafiek, stappen, afbeelding of filmpje
function kaart(b){
  const k = el('div', 'kaart ' + (b.type || ''));
  if(b.titel) k.appendChild(el('h4', 'mono', String(b.titel).toUpperCase()));
  const items = Array.isArray(b.items) ? b.items.slice(0, 12) : [];
  if(b.type === 'getallen'){ const r = el('div', 'getallen'); r.style.gridTemplateColumns = `repeat(${Math.min(items.length, 4) === 4 ? 2 : Math.min(items.length, 3)}, 1fr)`; items.slice(0, 4).forEach(x => { const c = el('div', 'getal'); c.append(el('b', '', x.waarde), el('span', '', x.label)); if(x.verschil) c.appendChild(el('i', /^-|daal/i.test(x.verschil) ? 'min' : 'plus', x.verschil)); r.appendChild(c); }); k.appendChild(r); }
  else if(b.type === 'staaf'){ const max = Math.max(1, ...items.map(x => getal(x.waarde))); items.forEach((x, i) => { const r = el('div', 'rij'); const bar = el('div', 'bar'); const f = el('i'); f.style.width = (getal(x.waarde) / max * 100) + '%'; f.style.animationDelay = (i * 70) + 'ms'; bar.appendChild(f); r.append(el('span', '', x.label), bar, el('b', 'mono', typeof x.waarde === 'number' ? kort(x.waarde) : x.waarde)); k.appendChild(r); }); }
  else if(b.type === 'lijn'){ const w = (b.waarden || []).map(getal).slice(0, 60), lab = (b.labels || []).slice(0, 60); if(w.length > 1){ const W = 320, H = 130, max = Math.max(...w), min = Math.min(0, ...w), x = i => 10 + i * (W - 20) / (w.length - 1), y = v => H - 18 - (v - min) / ((max - min) || 1) * (H - 36);
      const pts = w.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
      let svg = `<svg viewBox="0 0 ${W} ${H}" class="lijnsvg"><defs><linearGradient id="lg${Date.now() % 1e5}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#5fe3ff" stop-opacity=".35"/><stop offset="1" stop-color="#5fe3ff" stop-opacity="0"/></linearGradient></defs>`;
      const gid = svg.match(/id="(lg\d+)"/)[1];
      [0, .5, 1].forEach(f => { const yy = 18 + f * (H - 36); svg += `<line x1="10" x2="${W - 10}" y1="${yy}" y2="${yy}" stroke="rgba(95,227,255,.12)"/>`; });
      svg += `<polygon points="${x(0)},${H - 18} ${pts} ${x(w.length - 1)},${H - 18}" fill="url(#${gid})"/><polyline points="${pts}" fill="none" stroke="#5fe3ff" stroke-width="2" stroke-linejoin="round" class="teken"/>`;
      const hi = w.indexOf(max); svg += `<circle cx="${x(hi)}" cy="${y(max)}" r="4" fill="#bff4ff"/><text x="${Math.min(W - 40, Math.max(10, x(hi) - 14))}" y="${Math.max(12, y(max) - 8)}" fill="#bff4ff" font-size="11" font-family="Share Tech Mono">${kort(max)}</text>`;
      const stap = Math.ceil(lab.length / 6); lab.forEach((l, i) => { if(i % stap === 0 || i === lab.length - 1) svg += `<text x="${x(i)}" y="${H - 3}" fill="rgba(191,244,255,.55)" font-size="10" text-anchor="middle" font-family="Share Tech Mono">${String(l).replace(/[<&"]/g, '').slice(0, 8)}</text>`; });
      k.insertAdjacentHTML('beforeend', svg + '</svg>'); } }
  else if(b.type === 'nieuws'){ items.forEach(x => { const n = el(/^https:\/\//.test(x.url || '') ? 'a' : 'div', 'nieuwsitem'); if(n.tagName === 'A'){ n.href = x.url; n.target = '_blank'; n.rel = 'noopener noreferrer'; } n.append(el('b', '', x.kop || ''), el('small', 'mono', String(x.bron || '').toUpperCase())); if(x.wat) n.appendChild(el('p', '', x.wat)); k.appendChild(n); }); }
  else if(b.type === 'stappen'){ const o = el('ol', 'stappen'); items.forEach(x => o.appendChild(el('li', '', typeof x === 'string' ? x : x.tekst || x.label || ''))); k.appendChild(o); }
  else if(b.type === 'afbeelding' || b.type === 'video'){ const m = el(b.type === 'video' ? 'video' : 'img', 'media'); if(b.type === 'video'){ m.controls = true; m.playsInline = true; } m.alt = b.onderschrift || ''; laadBestand(b.pad).then(u => { m.src = u; }).catch(() => { m.replaceWith(el('p', 'mat', 'Bestand niet gevonden')); }); k.appendChild(m); if(b.onderschrift) k.appendChild(el('p', 'onder', b.onderschrift)); }
  else k.appendChild(el('pre', 'mono', JSON.stringify(b, null, 1)));
  return k;
}
const bestanden = {};
async function laadBestand(p){ if(bestanden[p]) return bestanden[p]; const r = await api('/api/bestand?p=' + encodeURIComponent(p || '')); if(!r.ok) throw new Error('weg'); return (bestanden[p] = URL.createObjectURL(await r.blob())); }
async function api(pad, o = {}){
  const r = await fetch(API + pad, Object.assign({}, o, {headers: Object.assign({'x-jarvis': TOKEN, 'content-type': 'application/json'}, o.headers || {})}));
  if(r.status === 401){ TOKEN = ''; opslag.set('token', null); slot(true); throw new Error('Geen toegang'); }
  return r;
}
async function laadGesprek(){
  if(tab !== 'gesprek') return;
  const r = await api('/api/gesprek'); const {regels} = await r.json();
  if(tab !== 'gesprek') return;
  lijst.innerHTML = '';
  if(!regels.length){ lijst.innerHTML = '<p class="leeg">Zeg of typ wat Jarvis moet doen.<br>Bijvoorbeeld: maak een TikTok over Kerstquiz.</p>'; return; }
  regels.forEach(x => regel(x.wie, x.tekst));
}
// antwoorden komen binnen als stroom: tekst, bezig, klaar
async function lees(r){
  const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', alles = '';
  for(;;){
    const {value, done} = await rd.read(); if(done) break;
    buf += dec.decode(value, {stream: true});
    let i; while((i = buf.indexOf('\n\n')) >= 0){
      const blok = buf.slice(0, i); buf = buf.slice(i + 2);
      const type = (blok.match(/^event: (.*)$/m) || [])[1], data = (blok.match(/^data: (.*)$/m) || [])[1];
      if(!type || !data) continue; const d = JSON.parse(data);
      if(type === 'tekst'){ regel('jarvis', d.tekst, true); alles += d.tekst + ' '; spreek(d.tekst); if(!praat) stand('denkt', 'BEZIG', spreekTekst(d.tekst).split('\n')[0]); }
      if(type === 'bezig'){ regel('werk', d.wat); stand('denkt', 'BEZIG', d.wat); }
    }
  }
  return alles;
}
// terwijl Jarvis bezig is: los versturen. De computer antwoordt meteen kort en pakt het daarna op (of stopt bij "stop")
async function tussendoor(tekst){
  if(tab !== 'gesprek'){ zetTab('gesprek'); await laadGesprek().catch(() => {}); }
  regel('jij', tekst);
  try{ const r = await api('/api/zeg', {method: 'POST', body: JSON.stringify({tekst})}); if(r.ok) await lees(r); }catch(e){}
}
async function zeg(tekst){
  tekst = tekst.trim(); if(!tekst) return;
  if(tab !== 'gesprek'){ zetTab('gesprek'); await laadGesprek().catch(() => {}); }
  if(bezig){ tussendoor(tekst); return; }
  if(!API){ regel('sys', 'Jarvis is niet bereikbaar. Staat de computer aan?'); return; }
  bezig = true; dot('bezig'); stopSpreken(); setKnop(); denkHardop();
  if(lijst.querySelector('.leeg')) lijst.innerHTML = '';
  regel('jij', tekst); stand('denkt', 'BEZIG', 'Even denken');
  try{
    const mee = groetGezegd && Date.now() - groetGezegd.at < 20 * 60000 ? '(Bij het opstarten zei Jarvis: "' + groetGezegd.tekst + '". Dit is het antwoord van meneer.) ' : ''; groetGezegd = null;
    const r = await api('/api/zeg', {method: 'POST', body: JSON.stringify({tekst: mee + tekst})});
    if(r.status === 409){ regel('sys', 'Jarvis is nog bezig met de vorige opdracht.'); }
    else if(!r.ok){ regel('sys', 'Dat lukte niet (' + r.status + ').'); }
    else await lees(r);
  }catch(e){ if(e.message !== 'Geen toegang') regel('sys', 'Geen verbinding met Jarvis.'); }
  bezig = false; dot(); setKnop(); if(!praat && !speelt) rust();
  setTimeout(volg, 1200); // stond er iets in de wachtrij, dan meteen meekijken
  setTimeout(laadBrein, 4000); setTimeout(() => { if(tab === 'agenda') laadAgenda(); }, 1500);
  setTimeout(ctxNu, 1500); setTimeout(ctxNu, 60000);
}
// klus loopt nog (app was even dicht): weer meekijken
async function volg(){
  if(volgt || bezig) return; volgt = true;
  try{ const r = await api('/api/volg'); if(r.status === 200){ if(tab !== 'gesprek') zetTab('gesprek'); bezig = true; dot('bezig'); setKnop(); stand('denkt', 'BEZIG', 'Jarvis is nog aan het werk'); await laadGesprek(); await lees(r); bezig = false; await laadGesprek(); } }catch(e){}
  volgt = false; dot(); setKnop(); if(!praat) rust();
}

/* ---------- meldingen ---------- */
async function laadMeldingen(toon){
  try{
    const r = await api('/api/meldingen'); const {meldingen} = await r.json();
    const nieuw = meldingen.filter(m => m.at > laatsteM);
    $('#nieuwM').className = nieuw.length && tab !== 'meld' ? 'ja' : '';
    if(nieuw.length && document.hidden && 'Notification' in window && Notification.permission === 'granted') nieuw.slice(0, 3).forEach(m => new Notification('Jarvis: ' + m.titel, {body: m.tekst, icon: 'icoon-192.png', tag: 'j' + m.at}));
    if(toon){
      lijst.innerHTML = meldingen.length ? '' : '<p class="leeg">Nog geen meldingen.</p>';
      meldingen.forEach(m => { const el = document.createElement('div'); el.className = 'm ' + (m.soort || ''); const b = document.createElement('b'), p = document.createElement('p'), s = document.createElement('small');
        b.textContent = m.titel; p.textContent = m.tekst; s.textContent = new Date(m.at).toLocaleString('nl-NL', {weekday:'short', hour:'2-digit', minute:'2-digit'}); el.append(b, p, s); lijst.appendChild(el); });
      if(meldingen[0]){ laatsteM = meldingen[0].at; opslag.set('laatsteM', laatsteM); }
    }
  }catch(e){}
}
/* ---------- vandaag: het overzicht van de dag ---------- */
document.documentElement.classList.toggle('vandaag', tab === 'vandaag');
// Alleen echte bronnen. Ontbreekt er een, dan staat er een rustige notitie in plaats van verzonnen cijfers
const WEERWOORD = c => c === 0 ? 'helder' : c <= 2 ? 'licht bewolkt' : c === 3 ? 'bewolkt' : c <= 48 ? 'mist' : c <= 57 ? 'motregen' : c <= 67 ? 'regen' : c <= 77 ? 'sneeuw' : c <= 82 ? 'buien' : c <= 86 ? 'sneeuwbuien' : 'onweer';
const groet = () => { const u = new Date().getHours(); return u < 6 ? 'Goedenacht' : u < 12 ? 'Goedemorgen' : u < 18 ? 'Goedemiddag' : 'Goedenavond'; };
const mk = (tag, cls, tekst) => { const e = document.createElement(tag); if(cls) e.className = cls; if(tekst != null) e.textContent = tekst; return e; };
// lijniconen uit Lucide (MIT), alleen in de kaartkoppen
const IKOON = {
  dag: '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M8 13h.01"/><path d="M12 13h.01"/><path d="M16 13h.01"/><path d="M8 17h.01"/><path d="M12 17h.01"/><path d="M16 17h.01"/>',
  klok: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  groei: '<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/>',
  staaf: '<path d="M5 21v-6"/><path d="M12 21V3"/><path d="M19 21V9"/>',
  krant: '<path d="M15 18h-5"/><path d="M18 14h-8"/><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9a2 2 0 0 1 2-2h2"/><rect width="8" height="4" x="10" y="6" rx="1"/>',
  zon: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>'
};
const KAARTIKOON = {'Vandaag': 'zon', 'De komende dagen': 'dag', 'Deadlines en taken': 'klok', 'Slokkie, accounts': 'groei', 'TikTok @slokkiespel': 'staaf', 'Ochtendpost': 'krant'};
function vkaart(titel, sub){ const k = mk('section', 'vk'); const h = mk('header'); const h4 = mk('h4', '', titel); if(KAARTIKOON[titel]) h4.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" aria-hidden="true">${IKOON[KAARTIKOON[titel]]}</svg>`); h.appendChild(h4); if(sub) h.appendChild(mk('small', 'mono', sub)); k.appendChild(h); return k; }
function afsRij(x, uit){ const r = mk('div', 'vr' + (uit ? ' nu' : '') + (x.taak ? ' taak' : ''));
  r.appendChild(mk('span', 'tijd mono', x.heleDag ? (x.taak ? 'deadline' : 'hele dag') : x.van + (x.tot ? '\n' + x.tot : '')));
  const w = mk('div'); w.appendChild(mk('b', '', x.titel)); const meta = [x.plek, x.vast ? 'rooster' : ''].filter(Boolean).join(' · ');
  if(uit){ const m = Math.round((x.start - Date.now()) / 60000); w.appendChild(mk('i', '', m > 0 ? (m < 90 ? 'over ' + m + ' min' : 'hierna') : 'nu bezig')); }
  if(meta) w.appendChild(mk('small', '', meta)); r.appendChild(w); return r; }
function accountsLijn(punten){
  const ns = 'http://www.w3.org/2000/svg', W = 320, H = 96, P = 4;
  const xs = punten.map(p => p[0]), ys = punten.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys) || 1;
  const X = t => P + (t - x0) / Math.max(1, x1 - x0) * (W - 2 * P), Y = v => H - P - (v - y0) / Math.max(1, y1 - y0) * (H - 2 * P - 8);
  const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H + 18}`); svg.setAttribute('class', 'lijnsvg');
  const d = punten.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('');
  [0, .5, 1].forEach(f => { const l = document.createElementNS(ns, 'line'); l.setAttribute('x1', P); l.setAttribute('x2', W - P); l.setAttribute('y1', P + 8 + f * (H - 2 * P - 8)); l.setAttribute('y2', P + 8 + f * (H - 2 * P - 8)); l.setAttribute('stroke', 'rgba(232,234,237,.06)'); svg.appendChild(l); });
  const pad = document.createElementNS(ns, 'path'); pad.setAttribute('d', d); pad.setAttribute('fill', 'none'); pad.setAttribute('stroke', '#7fd3e6'); pad.setAttribute('stroke-width', '2'); pad.setAttribute('stroke-linejoin', 'round'); pad.setAttribute('class', 'teken'); svg.appendChild(pad);
  const eind = document.createElementNS(ns, 'circle'); eind.setAttribute('cx', X(x1)); eind.setAttribute('cy', Y(ys[ys.length - 1])); eind.setAttribute('r', 3.5); eind.setAttribute('fill', '#7fd3e6'); svg.appendChild(eind);
  [[x0, 'start'], [x1, 'end']].forEach(([t, a]) => { const tx = document.createElementNS(ns, 'text'); tx.setAttribute('x', a === 'start' ? P : W - P); tx.setAttribute('y', H + 14); tx.setAttribute('text-anchor', a); tx.setAttribute('fill', '#737981'); tx.setAttribute('font-size', '11'); tx.setAttribute('font-family', 'IBM Plex Mono, monospace'); tx.textContent = new Date(t).toLocaleTimeString('nl-NL', {hour: '2-digit', minute: '2-digit'}); svg.appendChild(tx); });
  return svg;
}
async function laadVandaag(){
  const t0 = performance.now(); let d; try{ d = await (await api('/api/vandaag')).json(); }catch(e){ if(tab === 'vandaag') lijst.innerHTML = '<p class="leeg">Het overzicht is nu niet te laden.</p>'; return; }
  if(tab !== 'vandaag') return;
  const top = lijst.scrollTop, f = document.createDocumentFragment(), nu = new Date();
  // begroeting en datum
  const kop = mk('div', 'vkop'); kop.appendChild(mk('h2', '', groet() + ', David'));
  kop.appendChild(mk('div', 'vdatum', nu.toLocaleDateString('nl-NL', {weekday: 'long', day: 'numeric', month: 'long'}).replace(/^./, c => c.toUpperCase())));
  if(d.weer){ const w = d.weer; kop.appendChild(mk('p', '', `${w.temp}° en ${WEERWOORD(w.code)} in Veen. Vandaag ${w.min}° tot ${w.max}°, regenkans ${w.regen}%.`));
    const rij = mk('div', 'uren'); w.uren.forEach(([u, t, r]) => { const c = mk('div'); c.appendChild(mk('span', 'mono', u)); c.appendChild(mk('b', 'mono', t + '°')); const bar = mk('i'); bar.style.setProperty('--r', (r || 0) / 100); bar.title = 'Regenkans ' + r + '%'; c.appendChild(bar); rij.appendChild(c); }); kop.appendChild(rij); }
  else kop.appendChild(mk('p', 'mat', 'Het weer is nu niet op te halen.'));
  f.appendChild(kop);
  // meldingenbalk: de laatste meldingen lopen voorbij
  try{ const {meldingen} = await (await api('/api/meldingen')).json(); const laatste = (meldingen || []).slice(-6).reverse();
    if(laatste.length){ const bal = mk('div', 'tikker'); bal.appendChild(mk('span', 'tlabel', 'Meldingen')); const baan = mk('div', 'tbaan'), loop = mk('div', 'tloop');
      const vul = () => laatste.forEach(m => { const it = mk('span', 'titem'); it.appendChild(mk('b', 'mono', new Date(m.at).toLocaleTimeString('nl-NL', {hour: '2-digit', minute: '2-digit'}))); it.appendChild(document.createTextNode(' ' + m.titel)); loop.appendChild(it); });
      vul(); vul(); loop.style.setProperty('--duur', Math.max(20, laatste.length * 7) + 's'); baan.appendChild(loop); bal.appendChild(baan); bal.onclick = () => kies('meld'); f.appendChild(bal); } }catch(e){}
  // volgende afspraak met aftelklok
  const komend = [...d.agenda, ...d.morgen].filter(x => !x.heleDag && !x.taak && x.start > Date.now()).sort((a, b) => a.start - b.start)[0];
  const va = vkaart('Volgende afspraak', komend ? new Date(komend.start).toLocaleDateString('nl-NL', {weekday: 'short', day: 'numeric', month: 'short'}) : null); va.classList.add('vvolg');
  if(komend){ const tel = mk('div', 'aftel mono'); tel.dataset.tot = komend.start; va.appendChild(tel); va.appendChild(mk('p', 'vtitel', komend.titel + (komend.plek ? ' · ' + komend.plek : ''))); va.appendChild(mk('p', 'mat', 'Begint om ' + komend.van + (komend.tot ? ', tot ' + komend.tot : ''))); }
  else va.appendChild(mk('p', 'mat', 'Geen afspraak met een tijd in de komende dagen.'));
  f.appendChild(va);
  // snelle vragen
  const snel = mk('div', 'snel'); [['Wat staat er vandaag?', 'Wat staat er vandaag en morgen in mijn agenda?'], ['Hoe gaat Slokkie?', 'Hoe gaat Slokkie vandaag? Laat de beheercijfers zien.'], ['Nieuws drankwereld', 'Wat is het belangrijkste nieuws uit de drankwereld van vandaag?'], ['TikTok-cijfers', 'Hoe doen mijn TikToks het? Laat de cijfers zien.']]
    .forEach(([l, v]) => { const b = mk('button', '', l); b.onclick = () => { geefVrij(); zeg(v); }; snel.appendChild(b); }); f.appendChild(snel);
  // agenda
  const ag = vkaart('Vandaag', d.agenda.length ? d.agenda.length + (d.agenda.length === 1 ? ' punt' : ' punten') : null);
  const volgende = d.agenda.find(x => !x.heleDag && !x.taak);
  if(d.agenda.length) d.agenda.forEach(x => ag.appendChild(afsRij(x, x === volgende))); else ag.appendChild(mk('p', 'mat', 'Niets meer gepland vandaag.'));
  f.appendChild(ag);
  // de komende dagen, elke dag met zijn datum, ook als er niets staat
  const wk = vkaart('De komende dagen');
  for(let i = 1; i <= 6; i++){
    const dd = new Date(); dd.setDate(dd.getDate() + i); const ds = dd.toLocaleDateString('sv-SE'), xs = d.morgen.filter(x => x.dag === ds);
    const r = mk('div', 'wdag' + (dd.getDay() % 6 === 0 ? ' weekend' : '')); const dk = mk('div', 'wdk');
    dk.appendChild(mk('span', '', i === 1 ? 'morgen' : dd.toLocaleDateString('nl-NL', {weekday: 'short'}))); dk.appendChild(mk('b', 'mono', dd.getDate())); dk.appendChild(mk('span', '', dd.toLocaleDateString('nl-NL', {month: 'short'}).replace('.', '')));
    const w = mk('div', 'wlijst');
    if(xs.length) xs.forEach(x => { const e = mk('div', 'wi' + (x.taak ? ' taak' : '')); e.appendChild(mk('span', 'mono', x.heleDag ? (x.taak ? 'deadline' : 'hele dag') : x.van)); e.appendChild(mk('b', '', x.titel + (x.plek ? ' · ' + x.plek : ''))); w.appendChild(e); });
    else w.appendChild(mk('p', 'mat', 'Niets gepland'));
    r.append(dk, w); wk.appendChild(r);
  }
  f.appendChild(wk);
  if(d.deadlines.length){ const k = vkaart('Deadlines en taken'); d.deadlines.forEach(t => { const r = mk('div', 'vr taak'); r.appendChild(mk('span', 'tijd mono', t.dag ? new Date(t.dag + 'T00:00').toLocaleDateString('nl-NL', {day: 'numeric', month: 'short'}) : 'taak')); const w = mk('div'); w.appendChild(mk('b', '', t.titel)); r.appendChild(w); k.appendChild(r); }); f.appendChild(k); }
  // Slokkie
  const sl = vkaart('Slokkie, accounts', 'laatste 24 uur');
  if(d.slokkie.length > 1){ const a = d.slokkie, eerst = a[0][1], laatst = a[a.length - 1][1]; const g = mk('div', 'vgetal'); g.appendChild(mk('b', 'mono', laatst.toLocaleString('nl-NL'))); g.appendChild(mk('span', (laatst - eerst) >= 0 ? 'plus' : 'min', (laatst - eerst >= 0 ? '+' : '') + (laatst - eerst) + ' in ' + Math.round((a[a.length - 1][0] - a[0][0]) / 3600000) + ' uur')); sl.appendChild(g); sl.appendChild(accountsLijn(a)); }
  else sl.appendChild(mk('p', 'mat', 'Nog te weinig metingen. Elk uur komt er een punt bij.'));
  f.appendChild(sl);
  // TikTok
  const tt = vkaart('TikTok @slokkiespel', d.tiktok ? 'rapport ' + new Date(d.tiktok.datum + 'T00:00').toLocaleDateString('nl-NL', {day: 'numeric', month: 'short'}) : null);
  if(d.tiktok){ const g = mk('div', 'getallen'); d.tiktok.items.forEach(x => { const e = mk('div', 'getal'); e.appendChild(mk('b', '', x.waarde)); e.appendChild(mk('span', '', x.label)); if(x.verschil) e.appendChild(mk('i', /^-/.test(x.verschil) ? 'min' : 'plus', x.verschil)); g.appendChild(e); }); tt.appendChild(g); }
  else tt.appendChild(mk('p', 'mat', 'Nog geen TikTok-rapport. De ochtendpost leest TikTok Studio elke dag om 08:00.'));
  f.appendChild(tt);
  // ochtendpost
  const op = vkaart('Ochtendpost', d.post ? new Date(d.post.at).toLocaleDateString('nl-NL', {weekday: 'short', day: 'numeric', month: 'short'}) : null);
  op.appendChild(d.post ? mk('p', '', d.post.tekst) : mk('p', 'mat', 'Morgen om 08:00 de eerste, met uw agenda, Slokkie, TikTok en het drankennieuws.'));
  f.appendChild(op);
  if(d.weer){ const w = d.weer, wp = vkaart('Weer in Veen', 'open-meteo'); const rij = mk('div', 'weerrij');
    const kompas = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); kompas.setAttribute('viewBox', '0 0 100 100'); kompas.setAttribute('class', 'kompas');
    kompas.innerHTML = `<circle cx="50" cy="50" r="44" class="k1"/><circle cx="50" cy="50" r="30" class="k2"/><g class="veeg"><path d="M50 50 L50 6 A44 44 0 0 1 81 19 Z"/></g>${[0, 90, 180, 270].map(a => `<text x="${50 + Math.sin(a * Math.PI / 180) * 36}" y="${53 - Math.cos(a * Math.PI / 180) * 36}">${'NOZW'[a / 90]}</text>`).join('')}<g transform="rotate(${(w.richting + 180) % 360} 50 50)"><path class="pijl" d="M50 22 L56 40 L50 36 L44 40 Z"/><line x1="50" y1="36" x2="50" y2="74" class="pijl"/></g>`;
    kompas.style.setProperty('--wind', Math.max(2, 12 - w.wind / 4) + 's'); rij.appendChild(kompas);
    const st = mk('div', 'weerst'); [[w.temp + '°', 'nu, voelt als ' + w.voelt + '°'], [w.wind + ' km/u', 'wind uit het ' + WINDNAAM(w.richting) + (w.vlagen ? ', vlagen ' + w.vlagen : '')], [w.regen + '%', 'regenkans vandaag'], [w.zonOp + ' – ' + w.zonOnder, 'zon op en onder']].forEach(([g, l]) => { const e = mk('div'); e.appendChild(mk('b', 'mono', g)); e.appendChild(mk('span', '', l)); st.appendChild(e); });
    rij.appendChild(st); wp.appendChild(rij); f.appendChild(wp); }
  const sy = vkaart('Systeem', 'live'); const sg = mk('div', 'sysrij');
  [[d.systeem.bezig ? 'bezig' : 'online', 'server thuis', d.systeem.bezig ? 'oranje' : 'groen'], [d.systeem.ctx + '%', 'contextvenster'], [d.systeem.notities, 'notities in geheugen'], [Math.round(performance.now() - t0) + ' ms', 'verbinding']].forEach(([g, l, k]) => { const e = mk('div'); const b = mk('b', 'mono' + (k ? ' ' + k : ''), g); e.appendChild(b); e.appendChild(mk('span', '', l)); sg.appendChild(e); });
  const balk = mk('div', 'ctxbalk'); const vul2 = mk('i'); vul2.style.width = Math.min(100, d.systeem.ctx) + '%'; balk.appendChild(vul2); sy.append(sg, balk); f.appendChild(sy);
  aftellen();
  f.appendChild(mk('p', 'vvoet mono', `Geheugen ${d.systeem.notities} notities · contextvenster ${d.systeem.ctx}%` + (d.systeem.bezig ? ' · Jarvis is bezig' : '')));
  if(tab !== 'vandaag') return;
  lijst.innerHTML = ''; lijst.appendChild(f); lijst.scrollTop = top;
}

/* ---------- agenda ---------- */
const DAGNAAM = d => { const v = new Date(); v.setHours(0, 0, 0, 0); const x = new Date(d + 'T00:00'), n = Math.round((x - v) / 86400000);
  const lang = x.toLocaleDateString('nl-NL', {weekday: 'long', day: 'numeric', month: 'long'}); return n === 0 ? 'Vandaag, ' + lang : n === 1 ? 'Morgen, ' + lang : lang.charAt(0).toUpperCase() + lang.slice(1); };
async function laadAgenda(){
  try{
    const {items, taken} = await (await api('/api/agenda?dagen=14')).json(); if(tab !== 'agenda') return;
    const eerst = !lijst.querySelector('.dag'); lijst.innerHTML = ''; requestAnimationFrame(() => { if(eerst) lijst.scrollTop = 0; });
    if(!items.length && !taken.length){ lijst.innerHTML = '<p class="leeg">Nog niets in de agenda.<br>Zeg bijvoorbeeld: dinsdag om negen uur heb ik les.</p>'; return; }
    const nu = Date.now(); let volgende = items.find(x => !x.heleDag && !x.taak && (x.eind || x.start + 3600000) > nu);
    const perDag = {}; items.forEach(x => (perDag[x.dag] = perDag[x.dag] || []).push(x));
    for(const [d, xs] of Object.entries(perDag)){
      const blok = document.createElement('section'); blok.className = 'dag'; const h = document.createElement('h3'); h.textContent = DAGNAAM(d); blok.appendChild(h);
      xs.forEach(x => { const r = document.createElement('div'); r.className = 'afs' + (x === volgende ? ' nu' : '') + (x.vast ? ' vast' : '') + (x.taak ? ' taak' : '');
        const t = document.createElement('span'); t.className = 'tijd mono'; t.textContent = x.heleDag ? (x.taak ? 'deadline' : 'hele dag') : x.van + (x.tot ? '\n' + x.tot : '');
        const w = document.createElement('div'), b = document.createElement('b'); b.textContent = x.titel; w.appendChild(b);
        const meta = [x.plek, x.vast ? 'rooster' : ''].filter(Boolean).join(' · ');
        if(x === volgende){ const m = Math.round((x.start - nu) / 60000); const z = document.createElement('i'); z.textContent = m > 0 ? (m < 90 ? 'over ' + m + ' min' : 'hierna') : 'nu bezig'; w.appendChild(z); }
        if(meta){ const sm = document.createElement('small'); sm.textContent = meta; w.appendChild(sm); }
        r.append(t, w); blok.appendChild(r); });
      lijst.appendChild(blok);
    }
    if(taken.length){ const blok = document.createElement('section'); blok.className = 'dag'; blok.innerHTML = '<h3>Taken zonder datum</h3>'; taken.forEach(x => { const r = document.createElement('div'); r.className = 'afs taak'; r.innerHTML = '<span class="tijd mono">taak</span>'; const b = document.createElement('b'); b.textContent = x.titel; const w = document.createElement('div'); w.appendChild(b); r.appendChild(w); blok.appendChild(r); }); lijst.appendChild(blok); }
  }catch(e){ lijst.innerHTML = '<p class="leeg">De agenda is nu niet te laden.</p>'; }
}
// aftelklokken: elk element met data-tot telt elke seconde af
function aftellen(){ document.querySelectorAll('[data-tot]').forEach(el => { let s = Math.round((+el.dataset.tot - Date.now()) / 1000);
  if(s <= 0){ el.textContent = 'nu bezig'; return; } const d = Math.floor(s / 86400); s %= 86400; const u = Math.floor(s / 3600); s %= 3600; const m = Math.floor(s / 60); s %= 60;
  el.textContent = (d ? d + 'd ' : '') + String(u).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'); }); }
const WINDNAAM = g => ['noord', 'noordoost', 'oost', 'zuidoost', 'zuid', 'zuidwest', 'west', 'noordwest'][Math.round(((g % 360) + 360) % 360 / 45) % 8];
let introT; function intro(){ const l = $('#lijst'); l.classList.add('intro'); clearTimeout(introT); introT = setTimeout(() => l.classList.remove('intro'), 1400); }
setTimeout(() => { const b = $('#boot'); if(b) b.remove(); }, 2800);
function zetTab(t){ if(t !== 'gesprek' && werkAan()) werkDicht(); if(t !== 'winst') winstWeg(); tab = t; intro(); document.documentElement.classList.toggle('vandaag', t === 'vandaag'); dispatchEvent(new Event('resize')); [['tVandaag', 'vandaag'], ['tGesprek', 'gesprek'], ['tMeld', 'meld'], ['tAgenda', 'agenda'], ['tWinst', 'winst']].forEach(([id, n]) => $('#' + id).classList.toggle('aan', t === n)); }
function kies(t){
  zetTab(t); tabNet = true; lijst.scrollTop = 0; tabNet = false;
  if(t === 'vandaag') laadVandaag();
  else if(t === 'meld'){ $('#nieuwM').className = ''; laadMeldingen(true); pushAan(true); }
  else if(t === 'agenda') laadAgenda();
  else if(t === 'winst') winstSlot(true);
  else laadGesprek().catch(() => {});
}
$('#tAgenda').onclick = () => kies('agenda');
$('#tVandaag').onclick = () => kies('vandaag');
$('#tGesprek').onclick = () => kies('gesprek');
$('#tMeld').onclick = () => kies('meld');
$('#tWinst').onclick = () => kies('winst');

/* ---------- werkmodus: het gesprek in een eigen HUD-venster, met klok, taken, systeem en ontwerpopdrachten ---------- */
const werkPlek = {}; let werkT = 0, werkTik = 0;
function werkAan(){ return document.documentElement.classList.contains('werk'); }
function werkOpen(){
  if(werkAan()) return;
  if(!$('#wPop').hidden) $('#wTerug').onclick();
  ['vast', 'lijst', 'f'].forEach(id => { const e = $('#' + id), p = document.createComment(id); e.before(p); werkPlek[id] = p; });
  $('#wkReactor').appendChild($('#vast')); $('#wkMidden').append($('#lijst'), $('#f'));
  $('#werk').hidden = false; document.documentElement.classList.add('werk'); $('#werkKnop').setAttribute('aria-expanded', 'true');
  if(tab !== 'gesprek') kies('gesprek'); else lijst.scrollTop = lijst.scrollHeight;
  werkTik = 0; werkKlok(); werkT = setInterval(werkKlok, 1000); werkData(); werkIndeling();
}
function werkDicht(){
  if(!werkAan()) return; clearInterval(werkT); werkVrijUit();
  ['vast', 'lijst', 'f'].forEach(id => werkPlek[id].replaceWith($('#' + id)));
  $('#werk').hidden = true; document.documentElement.classList.remove('werk'); $('#werkKnop').setAttribute('aria-expanded', 'false');
  dispatchEvent(new Event('resize')); lijst.scrollTop = lijst.scrollHeight;
}
function werkKlok(){
  const nu = new Date(), p = n => String(n).padStart(2, '0');
  $('#wkTijd').textContent = p(nu.getHours()) + ':' + p(nu.getMinutes()); $('#wkSec').textContent = p(nu.getSeconds());
  if(++werkTik % 60 === 0) werkData(); teleBij();
  if(werkTik > 1 && nu.getSeconds() !== 0) return;
  $('#wkDatum').textContent = nu.toLocaleDateString('nl-NL', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'}).replace(/^./, c => c.toUpperCase());
  // weekstrook, maandag eerst
  const wk = $('#wkWeek'); wk.replaceChildren(); const ma = new Date(nu); ma.setDate(nu.getDate() - (nu.getDay() + 6) % 7);
  ['Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za', 'Zo'].forEach(n => wk.appendChild(mk('span', '', n)));
  for(let i = 0; i < 7; i++){ const d = new Date(ma); d.setDate(ma.getDate() + i); wk.appendChild(mk('b', d.toDateString() === nu.toDateString() ? 'nu' : '', String(d.getDate()))); }
  // het jaar: hoeveel is er al voorbij
  const begin = new Date(nu.getFullYear(), 0, 1), eind = new Date(nu.getFullYear() + 1, 0, 1), dag = Math.floor((nu - begin) / 864e5) + 1, totaal = Math.round((eind - begin) / 864e5);
  const t = new Date(Date.UTC(nu.getFullYear(), nu.getMonth(), nu.getDate())); t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7)); const week = Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
  $('#wkJaarRing').style.strokeDasharray = (dag / totaal * 100).toFixed(1) + ' 100';
  $('#wkJaarNog').textContent = 'Nog ' + (totaal - dag) + (totaal - dag === 1 ? ' dag' : ' dagen');
  $('#wkJaarSub').textContent = `in ${nu.getFullYear()} · week ${week} · dag ${dag} van ${totaal}`;
}
async function werkData(){
  const t0 = performance.now(); let d; try{ d = await (await api('/api/vandaag')).json(); }catch(e){ return; }
  const ms = Math.round(performance.now() - t0);
  const tk = $('#wkTaken'); tk.replaceChildren();
  (d.deadlines || []).slice(0, 6).forEach(t => { const li = mk('li'); li.appendChild(mk('span', '', t.dag ? new Date(t.dag + 'T00:00').toLocaleDateString('nl-NL', {day: 'numeric', month: 'short'}) : 'taak')); li.appendChild(mk('div', '', t.titel)); tk.appendChild(li); });
  if(!tk.children.length) tk.appendChild(mk('li', 'mat', 'Geen open taken.'));
  const sy = $('#wkSys'); sy.replaceChildren(); const s = d.systeem || {};
  [['Server thuis', s.bezig ? 'bezig' : 'online', s.bezig ? 60 : 100], ['Contextvenster', (s.ctx ?? 0) + '%', s.ctx || 0], ['Notities', String(s.notities ?? 0), Math.min(100, (s.notities || 0) / 2)], ['Verbinding', ms + ' ms', Math.max(5, 100 - ms / 10)]]
    .forEach(([l, w, pct]) => { const r = mk('div'); r.appendChild(mk('span', '', l)); r.appendChild(mk('b', '', w)); const bar = mk('i'); bar.style.setProperty('--w', pct + '%'); r.appendChild(bar); sy.appendChild(r); });
  const we = $('#wkWeer'); we.replaceChildren();
  if(d.weer){ const w = d.weer; we.appendChild(mk('b', '', w.temp + '°')); we.appendChild(mk('span', '', `${WEERWOORD(w.code).replace(/^./, c => c.toUpperCase())}, ${w.min}° tot ${w.max}° · regen ${w.regen}%` + (w.wind != null ? ` · wind ${w.wind} km/u` : ''))); }
  else we.appendChild(mk('span', '', 'Het weer is nu niet op te halen.'));
  if(document.documentElement.classList.contains('vrij') && !localStorage.getItem(POSK)) zetPosities();
}
$('#werkKnop').onclick = () => werkAan() ? werkDicht() : werkOpen();

/* ---------- muis en toetsenbord: 3 uur vrij na een tik van meneer ---------- */
let muisTot = 0, muisT = 0;
function muisToon(){
  const k = $('#muisKnop'), rest = muisTot - Date.now(); clearTimeout(muisT);
  if(rest > 0){ k.setAttribute('aria-pressed', 'true'); $('#muisTijd').textContent = Math.floor(rest / 3600000) + ':' + String(Math.floor(rest / 60000) % 60).padStart(2, '0') + ':' + String(Math.floor(rest / 1000) % 60).padStart(2, '0'); muisT = setTimeout(muisToon, 1000); }
  else { k.setAttribute('aria-pressed', 'false'); $('#muisTijd').textContent = ''; }
}
$('#muisKnop').onclick = async () => {
  if(!TOKEN) return; const aan = !(muisTot > Date.now());
  if(aan && !confirm('Jarvis 3 uur je muis en toetsenbord laten besturen?\nHij doet dat alleen als je er zelf om vraagt.')) return;
  try{ const r = await (await api('/api/muis', {method: 'POST', body: JSON.stringify({aan})})).json(); muisTot = r.aan ? r.tot : 0; }catch(e){ muisTot = 0; }
  muisToon();
};
async function muisStand(){ try{ const r = await (await api('/api/muis')).json(); muisTot = r.aan ? r.tot : 0; muisToon(); }catch(e){} }
setTimeout(muisStand, 2500);

/* ---------- ZELFVERNIETIGINGSPROTOCOL: eerste druk wapent, tweede druk binnen 5 seconden legt alles plat ---------- */
let noodT = 0;
$('#noodKnop').onclick = async () => {
  const k = $('#noodKnop');
  if(!k.classList.contains('scherp')){ k.classList.add('scherp'); clearTimeout(noodT); noodT = setTimeout(() => k.classList.remove('scherp'), 5000); return; }
  clearTimeout(noodT); k.classList.remove('scherp'); stopSpreken(); try{ micUit(); }catch(e){}
  try{ await api('/api/noodstop', {method: 'POST'}); }catch(e){}
  muisTot = 0; muisToon(); TOKEN = ''; try{ opslag.set('token', null); localStorage.removeItem('jarvis-token'); }catch(e){}
  $('#noodScherm').hidden = false;
};

/* ---------- vrij werkblad op de pc: vensters slepen en schalen, plakken, HUD en telemetrie ---------- */
const DICHTK = 'jarvis-werk-dicht', VRIJ = matchMedia('(min-width: 900px)'), POSK = 'jarvis-werk-pos', KAARTK = 'jarvis-werk-kaarten', blad = $('.wkraster'), alle = s => [...document.querySelectorAll(s)];
let zTop = 10, hudRaf = 0, pingT = 0, stroomT = 0, sessie = 0, toetsen = [], muisPx = 0, muisVorig = null, fps = 60, fpsN = 0, fpsT = 0, accu = null, pings = [], kaarten = null;
const leesJ = (k, d) => { try{ return JSON.parse(localStorage.getItem(k)) ?? d; }catch(e){ return d; } };
function toast(t){ const e = mk('div', 'wktoast', t); $('#werk').appendChild(e); setTimeout(() => e.remove(), 2600); }
function bewaarPos(){ const o = {}; alle('#werk [data-id]').forEach(p => { if(!p.style.left) return; o[p.dataset.id] = {x: p.offsetLeft, y: p.offsetTop, w: p.offsetWidth, h: (p.dataset.r || p.dataset.id === 'gesprek') ? p.offsetHeight : 0, z: +p.style.zIndex || 1}; }); localStorage.setItem(POSK, JSON.stringify(o)); }
const opnieuwMaat = (() => { let r = 0; return () => { if(!r) r = requestAnimationFrame(() => { r = 0; dispatchEvent(new Event('resize')); }); }; })();
function maakVenster(p){
  if(p.querySelector(':scope > .wkkop')) return;
  const kop = mk('div', 'wkkop'); kop.appendChild(mk('span', '', p.dataset.titel || 'Venster')); kop.appendChild(mk('em', '', p.dataset.id.slice(0, 6).toUpperCase()));
  const ikoon = (cls, lbl, pad, klik) => { const b = mk('button', 'wkx ' + cls); b.type = 'button'; b.setAttribute('aria-label', lbl); b.title = lbl; b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + pad + '</svg>'; b.onclick = e => { e.stopPropagation(); klik(b); }; kop.appendChild(b); return b; };
  const KLEIN = '<path d="M5 12h14"/>', GROOT = '<rect x="5" y="5" width="14" height="14" rx="2"/>', TERUG = '<path d="M9 5h10v10"/><rect x="5" y="9" width="10" height="10" rx="2"/>';
  ikoon('wkmink', 'Verkleinen', KLEIN, b => { const aan = p.classList.toggle('wkmin'); p.classList.remove('wkmax'); b.title = aan ? 'Uitklappen' : 'Verkleinen'; b.setAttribute('aria-label', b.title); opnieuwMaat(); });
  ikoon('wkmaxk', 'Vergroten', GROOT, b => { const aan = p.classList.toggle('wkmax'); p.classList.remove('wkmin'); p.style.zIndex = ++zTop; b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (aan ? TERUG : GROOT) + '</svg>'; b.title = aan ? 'Terug naar normaal' : 'Vergroten'; b.setAttribute('aria-label', b.title); opnieuwMaat(); });
  kop.addEventListener('dblclick', e => { if(!e.target.closest('button')) kop.querySelector('.wkmaxk').click(); });
  if(!['brein', 'gesprek'].includes(p.dataset.id) && !p.classList.contains('wkplak')){ const x = mk('button', 'wkx'); x.type = 'button'; x.setAttribute('aria-label', 'Venster sluiten'); x.title = 'Sluiten';
    x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
    x.onclick = e => { e.stopPropagation(); p.classList.add('wkweg'); const d = leesJ(DICHTK, []); if(!d.includes(p.dataset.id)){ d.push(p.dataset.id); localStorage.setItem(DICHTK, JSON.stringify(d)); } toast('Venster gesloten. Terughalen: Indeling herstellen'); };
    kop.appendChild(x); }
  p.prepend(kop); const grip = mk('div', 'wkgrip'); p.appendChild(grip);
  p.addEventListener('pointerdown', () => { p.style.zIndex = ++zTop; }, true);
  kop.addEventListener('pointerdown', e => { if(e.target.closest('button') || !VRIJ.matches) return; e.preventDefault(); kop.setPointerCapture(e.pointerId);
    const sx = e.clientX, sy = e.clientY, ox = p.offsetLeft, oy = p.offsetTop;
    kop.onpointermove = m => { p.style.left = Math.max(80 - p.offsetWidth, Math.min(blad.clientWidth - 80, ox + m.clientX - sx)) + 'px'; p.style.top = Math.max(0, Math.min(blad.clientHeight - 36, oy + m.clientY - sy)) + 'px'; };
    kop.onpointerup = () => { kop.onpointermove = kop.onpointerup = null; bewaarPos(); }; });
  grip.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); grip.setPointerCapture(e.pointerId);
    const sx = e.clientX, sy = e.clientY, ow = p.offsetWidth, oh = p.offsetHeight;
    grip.onpointermove = m => { p.style.width = Math.max(180, ow + m.clientX - sx) + 'px'; p.style.height = Math.max(80, oh + m.clientY - sy) + 'px'; p.dataset.r = 1; if(p.dataset.id === 'brein'){ p.style.height = ''; delete p.dataset.r; opnieuwMaat(); } };
    grip.onpointerup = () => { grip.onpointermove = grip.onpointerup = null; bewaarPos(); opnieuwMaat(); }; });
}
function zetPosities(){
  const W = blad.clientWidth, H = blad.clientHeight, s = leesJ(POSK, {}), L = 16, Lw = Math.round(Math.min(300, W * .21)), Rw = Math.round(Math.min(330, W * .23)), Rx = W - Rw - 16, cl = L + Lw + 28, cw = Rx - 28 - cl;
  const S = Math.round(Math.max(220, Math.min(cw * .46, H * .40, 440))), by = Math.round(S * .3) + 30, gy = Math.min(H - 240, by + S + 118), def = {brein: {x: cl + cw / 2 - S / 2, y: by, w: S}, gesprek: {x: cl, y: gy, w: cw, h: H - gy - 6}};
  const kol = (ids, x, w) => { let y = 0; ids.forEach(id => { const p = $(`#werk [data-id="${id}"]`); if(!p) return; p.style.width = w + 'px'; p.style.height = ''; def[id] = {x, y, w}; y += p.offsetHeight + 12; }); };
  kol(['klok', 'muz', 'sys', 'tele'], L, Lw); kol(['ont', 'taken', 'weer', 'jaar', 'graf'], Rx, Rw);
  alle('#werk [data-id]').forEach(p => { const id = p.dataset.id, q = s[id] || def[id] || {x: cl + 40, y: 40, w: 320}; delete p.dataset.r;
    p.style.left = Math.max(80 - q.w, Math.min(W - 80, q.x)) + 'px'; p.style.top = Math.max(0, Math.min(H - 36, q.y)) + 'px'; p.style.width = q.w + 'px'; p.style.height = q.h ? q.h + 'px' : ''; if(q.h && id !== 'gesprek') p.dataset.r = 1;
    p.style.zIndex = q.z || 1; zTop = Math.max(zTop, q.z || 1); });
}
function werkIndeling(){
  const v = VRIJ.matches && werkAan(); document.documentElement.classList.toggle('vrij', v);
  if(v){ if(!kaarten){ kaarten = leesJ(KAARTK, []); kaarten.forEach(toonKaart); } alle('#werk [data-id]').forEach(maakVenster); const dicht = leesJ(DICHTK, []); alle('#werk [data-id]').forEach(p => p.classList.toggle('wkweg', dicht.includes(p.dataset.id))); sessie = sessie || Date.now(); teleBij(); zetPosities();
    if(!hudRaf) hudRaf = requestAnimationFrame(hud); clearInterval(pingT); ping(); pingT = setInterval(ping, 4000); teleBij(); }
  else werkVrijUit(true);
  opnieuwMaat(); lijst.scrollTop = lijst.scrollHeight;
}
function werkVrijUit(alleenStijl){
  clearInterval(pingT); clearInterval(stroomT); cancelAnimationFrame(hudRaf); hudRaf = 0;
  alle('#werk [data-id]').forEach(p => { p.style.left = p.style.top = p.style.width = p.style.height = p.style.zIndex = ''; });
  document.documentElement.classList.remove('vrij');
}
VRIJ.addEventListener('change', () => { if(werkAan()) werkIndeling(); });
$('#wkReset').onclick = () => { localStorage.removeItem(POSK); localStorage.removeItem(DICHTK); alle('#werk .wkweg').forEach(p => p.classList.remove('wkweg')); zetPosities(); opnieuwMaat(); toast('Indeling hersteld'); };

/* plakken en slepen: afbeeldingen en tekst worden losse kaarten, alleen in deze browser bewaard */
function bewaarKaarten(){ try{ localStorage.setItem(KAARTK, JSON.stringify(kaarten)); return true; }catch(e){ toast('Opslag vol. Gooi eerst een paar kaarten weg.'); return false; } }
function toonKaart(k, x, y){
  const p = mk('div', 'wkpaneel wkplak'); p.dataset.id = k.id; p.dataset.titel = k.soort === 'beeld' ? 'Afbeelding' : 'Notitie';
  if(k.soort === 'beeld'){ const i = document.createElement('img'); i.src = k.src; i.alt = 'Geplakte afbeelding'; i.draggable = false; p.appendChild(i); }
  else{ const t = document.createElement('textarea'); t.value = k.tekst || ''; t.placeholder = 'Typ of plak hier'; let w = 0; t.oninput = () => { k.tekst = t.value; clearTimeout(w); w = setTimeout(bewaarKaarten, 400); }; p.appendChild(t); }
  blad.appendChild(p); maakVenster(p); const kop = p.querySelector('.wkkop');
  if(k.soort !== 'beeld'){ const n = mk('button', '', 'Naar Jarvis'); n.type = 'button'; n.onclick = () => { if((k.tekst || '').trim()) zeg(k.tekst); }; kop.insertBefore(n, kop.lastChild); }
  const weg = mk('button', '', 'Weg'); weg.type = 'button'; weg.onclick = () => { kaarten = kaarten.filter(q => q.id !== k.id); bewaarKaarten(); p.remove(); bewaarPos(); }; kop.appendChild(weg);
  if(x != null){ p.style.left = Math.max(0, Math.min(blad.clientWidth - 200, x)) + 'px'; p.style.top = Math.max(0, Math.min(blad.clientHeight - 120, y)) + 'px'; p.style.width = (k.w || 300) + 'px'; p.style.zIndex = ++zTop; }
  return p;
}
function nieuweKaart(k, x, y){
  if(!kaarten) kaarten = leesJ(KAARTK, []);
  k.id = 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); kaarten.push(k);
  if(!bewaarKaarten()){ kaarten.pop(); return null; }
  const r = blad.getBoundingClientRect(), n = kaarten.length % 6;
  const p = toonKaart(k, x != null ? x - r.left - 40 : r.width / 2 - 150 + n * 26, y != null ? y - r.top - 16 : 80 + n * 26); bewaarPos(); return p;
}
async function plakBeeld(f, x, y){
  if(!f || f.size > 30e6){ toast('Die afbeelding is te groot.'); return; }
  try{ const b = await createImageBitmap(f), m = Math.min(1, 1100 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * m); c.height = Math.round(b.height * m);
    c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); nieuweKaart({soort: 'beeld', src: c.toDataURL('image/webp', .84), w: Math.min(380, c.width)}, x, y); }
  catch(e){ toast('Deze afbeelding kon niet worden geladen.'); }
}
$('#wkNotitie').onclick = () => { const p = nieuweKaart({soort: 'tekst', tekst: ''}); p?.querySelector('textarea').focus(); };
document.addEventListener('paste', e => {
  if(!werkAan() || !VRIJ.matches || e.target.closest?.('input,textarea,[contenteditable]')) return;
  const beeld = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith('image/'));
  if(beeld){ e.preventDefault(); plakBeeld(beeld.getAsFile()); return; }
  const t = e.clipboardData?.getData('text/plain'); if(t && t.trim()){ e.preventDefault(); nieuweKaart({soort: 'tekst', tekst: t.slice(0, 20000)}); }
});
const werkEl = $('#werk'); let sleepDiep = 0;
werkEl.addEventListener('dragenter', e => { if(!VRIJ.matches) return; e.preventDefault(); sleepDiep++; werkEl.classList.add('sleep'); });
werkEl.addEventListener('dragleave', () => { if(--sleepDiep <= 0){ sleepDiep = 0; werkEl.classList.remove('sleep'); } });
werkEl.addEventListener('dragover', e => { if(VRIJ.matches) e.preventDefault(); });
werkEl.addEventListener('drop', e => { if(!VRIJ.matches) return; e.preventDefault(); sleepDiep = 0; werkEl.classList.remove('sleep');
  const fs = [...(e.dataTransfer?.files || [])].filter(f => f.type.startsWith('image/')).slice(0, 8);
  if(fs.length){ fs.forEach((f, i) => plakBeeld(f, e.clientX + i * 30, e.clientY + i * 30)); return; }
  const t = e.dataTransfer?.getData('text/plain'); if(t && t.trim()) nieuweKaart({soort: 'tekst', tekst: t.slice(0, 20000)}, e.clientX, e.clientY); });

/* telemetrie: echte, rare cijfers */
addEventListener('keydown', () => { if(werkAan()) toetsen.push(Date.now()); });
function zonTijden(d, lat = 51.77, lon = 5.10){ const r = Math.PI / 180, n = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5), g = 2 * Math.PI / 365 * (n - 1);
  const eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
  const dc = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
  const ha = Math.acos(Math.cos(90.833 * r) / (Math.cos(lat * r) * Math.cos(dc)) - Math.tan(lat * r) * Math.tan(dc)) / r, tz = -d.getTimezoneOffset();
  return [720 - 4 * (lon + ha) - eq + tz, 720 - 4 * (lon - ha) - eq + tz]; }
const hm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.round(m % 60)).padStart(2, '0');
function maan(d){ const sy = 29.530588853, leeftijd = (((d - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % sy + sy) % sy, licht = (1 - Math.cos(2 * Math.PI * leeftijd / sy)) / 2;
  const naam = ['Nieuwe maan', 'Wassende sikkel', 'Eerste kwartier', 'Wassende maan', 'Volle maan', 'Afnemende maan', 'Laatste kwartier', 'Afnemende sikkel'][Math.floor((leeftijd / sy) * 8 + .5) % 8]; return naam + ' · ' + Math.round(licht * 100) + '%'; }
function teleBij(){
  if(!document.documentElement.classList.contains('vrij')) return;
  const nu = new Date(), [op, onder] = zonTijden(nu), tot = Math.max(0, Math.floor((new Date(nu.getFullYear() + 1, 0, 1) - nu) / 1000)), sec = Math.floor((Date.now() - sessie) / 1000);
  toetsen = toetsen.filter(t => Date.now() - t < 60000); const bel = alle('#lijst .b'), woorden = bel.reduce((a, b) => a + (b.textContent.match(/\S+/g) || []).length, 0);
  const rijen = [['Seconden tot ' + (nu.getFullYear() + 1), tot.toLocaleString('nl-NL'), 'groot'], ['Werksessie', `${Math.floor(sec / 3600)}:${String(Math.floor(sec / 60) % 60).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`],
    ['Zon op · onder Veen', hm(op) + ' · ' + hm(onder)], ['Daglengte', hm(onder - op) + ' u'], ['Maan', maan(nu)], ['Berichten in beeld', bel.length], ['Woorden in gesprek', woorden.toLocaleString('nl-NL')],
    ['Toetsaanslagen per minuut', toetsen.length], ['Kaarten op werkblad', (kaarten || []).length]];
  const dl = $('#wkTele'); if(dl.children.length !== rijen.length * 2){ dl.replaceChildren(); rijen.forEach(() => { dl.appendChild(mk('dt')); dl.appendChild(mk('dd')); }); }
  rijen.forEach(([l, w, k], i) => { dl.children[i * 2].textContent = l; const dd = dl.children[i * 2 + 1]; dd.textContent = w; dd.className = k || ''; });
}
async function ping(){
  const t0 = performance.now(); try{ const s = await (await api('/api/status')).json(); pings.push(Math.round(performance.now() - t0)); toonCtx(s); }catch(e){ pings.push(0); }
  pings = pings.slice(-40); const c = $('#wkGraf'), r = Math.min(2, devicePixelRatio), w = c.clientWidth, h = c.clientHeight; if(!w || !h) return;
  c.width = w * r; c.height = h * r; const g = c.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0);
  const geldig = pings.filter(Boolean), max = Math.max(50, ...geldig) * 1.2;
  g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1; for(let i = 1; i < 4; i++){ g.beginPath(); g.moveTo(0, h * i / 4); g.lineTo(w, h * i / 4); g.stroke(); }
  g.beginPath(); pings.forEach((v, i) => { const x = w * i / 39, y = h - 4 - (v / max) * (h - 8); i ? g.lineTo(x, y) : g.moveTo(x, y); });
  g.strokeStyle = '#5fe3ff'; g.lineWidth = 2; g.stroke();
  const lx = w * (pings.length - 1) / 39, ly = h - 4 - (pings.at(-1) / max) * (h - 8); g.fillStyle = '#fff'; g.beginPath(); g.arc(lx, ly, 3.5, 0, 7); g.fill();
  if(geldig.length) $('#wkGrafTxt').textContent = `nu ${pings.at(-1)} ms · min ${Math.min(...geldig)} · gem ${Math.round(geldig.reduce((a, b) => a + b, 0) / geldig.length)} · max ${Math.max(...geldig)}`;
}

/* HUD: grote ringen rond de kern en lijnen naar elk venster */
function hud(t){
  if(!document.documentElement.classList.contains('vrij')){ hudRaf = 0; return; } hudRaf = requestAnimationFrame(hud);
  if(document.hidden || t - fpsT < 32) return; fpsT = t;
  const c = $('#wkHud'), r = Math.min(2, devicePixelRatio), W = c.clientWidth, H = c.clientHeight; if(c.width !== W * r || c.height !== H * r){ c.width = W * r; c.height = H * r; }
  const g = c.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H);
  const rc = $('#reactor').getBoundingClientRect(), bb = c.getBoundingClientRect(), cx = rc.left + rc.width / 2 - bb.left, cy = rc.top + rc.height / 2 - bb.top, R = rc.width / 2, a = RUSTIG ? 0 : t / 1000, PI2 = Math.PI * 2;
  ringPlaats(cx, cy, R, c.offsetLeft, c.offsetTop); const RN = R * 1.3;
  g.lineWidth = 1;
  // dradenkruis over het hele werkblad
  g.strokeStyle = 'rgba(95,227,255,.07)'; g.beginPath(); g.moveTo(0, cy); g.lineTo(W, cy); g.moveTo(cx, 0); g.lineTo(cx, H); g.stroke();
  // lijnen naar vensters
  alle('#werk [data-id]').forEach((p, i) => { if(p.dataset.id === 'brein' || !p.offsetWidth) return; const q = p.getBoundingClientRect(), x0 = q.left - bb.left, y0 = q.top - bb.top;
    const px = Math.max(x0, Math.min(cx, x0 + q.width)), py = Math.max(y0, Math.min(cy, y0 + q.height)), hk = Math.atan2(py - cy, px - cx), sx = cx + Math.cos(hk) * (RN + 40), sy = cy + Math.sin(hk) * (RN + 40);
    if(Math.hypot(px - cx, py - cy) < (RN + 44)) return;
    g.setLineDash([3, 5]); g.lineDashOffset = -a * 20; g.strokeStyle = 'rgba(95,227,255,.32)'; g.beginPath(); g.moveTo(sx, sy); g.lineTo(px, py); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#5fe3ff'; g.fillRect(px - 3, py - 3, 6, 6); g.fillRect(sx - 2, sy - 2, 4, 4);
    const lp = .5 + .5 * Math.sin(a * 1.3 + i); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(sx + (px - sx) * lp, sy + (py - sy) * lp, 1.8, 0, PI2); g.fill(); });

}
/* ---------- ring met snelkoppelingen rond de kern (alleen op de pc) ---------- */
const WK_IC = {"trending-up": "<path d=\"M16 7h6v6\" /> <path d=\"m22 7-8.5 8.5-5-5L2 17\" />", "message-square": "<path d=\"M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z\" />", "calendar": "<path d=\"M8 2v4\" /> <path d=\"M16 2v4\" /> <rect width=\"18\" height=\"18\" x=\"3\" y=\"4\" rx=\"2\" /> <path d=\"M3 10h18\" />", "newspaper": "<path d=\"M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2\" /> <path d=\"M18 14h-8\" /> <path d=\"M15 18h-5\" /> <path d=\"M10 6h8v4h-8V6Z\" />", "chart-no-axes-combined": "<path d=\"M12 16v5\" /> <path d=\"M16 14v7\" /> <path d=\"M20 10v11\" /> <path d=\"m22 3-8.646 8.646a.5.5 0 0 1-.708 0L9.354 8.354a.5.5 0 0 0-.707 0L2 15\" /> <path d=\"M4 18v3\" /> <path d=\"M8 14v7\" />", "clapperboard": "<path d=\"M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z\" /> <path d=\"m6.2 5.3 3.1 3.9\" /> <path d=\"m12.4 3.4 3.1 4\" /> <path d=\"M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z\" />", "music": "<path d=\"M9 18V5l12-2v13\" /> <circle cx=\"6\" cy=\"18\" r=\"3\" /> <circle cx=\"18\" cy=\"16\" r=\"3\" />", "youtube": "<path d=\"M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17\" /> <path d=\"m10 15 5-3-5-3z\" />", "scan-eye": "<path d=\"M3 7V5a2 2 0 0 1 2-2h2\" /> <path d=\"M17 3h2a2 2 0 0 1 2 2v2\" /> <path d=\"M21 17v2a2 2 0 0 1-2 2h-2\" /> <path d=\"M7 21H5a2 2 0 0 1-2-2v-2\" /> <circle cx=\"12\" cy=\"12\" r=\"1\" /> <path d=\"M18.944 12.33a1 1 0 0 0 0-.66 7.5 7.5 0 0 0-13.888 0 1 1 0 0 0 0 .66 7.5 7.5 0 0 0 13.888 0\" />", "folder-down": "<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\" /> <path d=\"M12 10v6\" /> <path d=\"m15 13-3 3-3-3\" />", "sticky-note": "<path d=\"M16 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8Z\" /> <path d=\"M15 3v4a2 2 0 0 0 2 2h4\" />", "folder-open": "<path d=\"m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2\" />", "skip-back": "<polygon points=\"19 20 9 12 19 4 19 20\" /> <line x1=\"5\" x2=\"5\" y1=\"19\" y2=\"5\" />", "skip-forward": "<polygon points=\"5 4 15 12 5 20 5 4\" /> <line x1=\"19\" x2=\"19\" y1=\"5\" y2=\"19\" />", "play": "<polygon points=\"6 3 20 12 6 21 6 3\" />", "pause": "<rect x=\"14\" y=\"4\" width=\"4\" height=\"16\" rx=\"1\" /> <rect x=\"6\" y=\"4\" width=\"4\" height=\"16\" rx=\"1\" />"};
const RING = [
  ['GESPREK', 'message-square', () => { $('#in').focus(); }],
  ['AGENDA', 'calendar', () => zeg('Wat staat er vandaag en morgen in mijn agenda?')],
  ['NIEUWS', 'newspaper', () => zeg('Nieuws drankwereld')],
  ['SLOKKIE', 'chart-no-axes-combined', () => zeg('Hoe gaat Slokkie?')],
  ['TIKTOK', 'clapperboard', () => zeg('TikTok-cijfers')],
  ['MUZIEK', 'music', () => $('#muziek').click()],
  ['YOUTUBE', 'youtube', () => window.open('https://www.youtube.com', '_blank', 'noopener')],
  ['SCHERM', 'scan-eye', () => zeg('Maak een schermafbeelding en vertel kort wat er op mijn scherm staat.')],
  ['DOWNLOADS', 'folder-down', () => zeg('Laat zien wat er in mijn downloads opgeruimd kan worden. Ruim nog niets op.')],
  ['NOTITIE', 'sticky-note', () => $('#wkNotitie').click()],
  ['PROJECTEN', 'folder-open', () => zeg('Open de map Websites op mijn pc.')],
  ['WINST', 'trending-up', () => zetTab('winst')]
];
const ringKnoppen = RING.map(([naam, ic, doe]) => { const b = mk('button', 'wknode'); b.type = 'button'; b.setAttribute('aria-label', naam.charAt(0) + naam.slice(1).toLowerCase());
  b.innerHTML = '<span><svg viewBox="0 0 24 24" aria-hidden="true">' + WK_IC[ic] + '</svg></span><small></small>'; b.querySelector('small').textContent = naam.charAt(0) + naam.slice(1).toLowerCase();
  b.onclick = e => { e.stopPropagation(); doe(); }; $('#wkRing').appendChild(b); return b; });
$('#wkRing').insertAdjacentHTML('afterbegin', '<svg id="wkKern" class="kern" aria-hidden="true"></svg>');

// kern zoals het voorbeeld: dunne ringen, draaiende bogen, maatstreepjes en de naam in het midden
const hoek = (i, n) => (120 + i * 300 / (n - 1)) * Math.PI / 180; // onderin een opening voor STANDBY
function kernSvg(cx, cy, Rc, Rn, n){
  const P = Math.PI, pt = (r, a) => (cx + Math.cos(a) * r).toFixed(1) + ' ' + (cy + Math.sin(a) * r).toFixed(1);
  const boog = (r, a0, a1) => `M${pt(r, a0)}A${r} ${r} 0 ${a1 - a0 > P ? 1 : 0} 1 ${pt(r, a1)}`;
  let s = `<circle class="kr0" cx="${cx}" cy="${cy}" r="${Rn}"/>`;
  // schaalring: elke 5 graden een streepje, elke 30 graden een lange
  let d = '', d2 = ''; const rs = Rc * 1.24;
  for(let g = 0; g < 360; g += 3){ const a = g * P / 180; if(g % 30) d += `M${pt(rs, a)}L${pt(rs + 4, a)}`; else d2 += `M${pt(rs - 3, a)}L${pt(rs + 9, a)}`; }
  s += `<path class="kschaal" d="${d}"/><path class="kschaal2" d="${d2}"/>`;
  s += `<g class="kdraai" style="transform-origin:${cx}px ${cy}px"><path class="kboog" d="${boog(Rc * 1.11, -1.9, -.7)}"/><path class="kboog2" d="${boog(Rc * 1.11, 1.2, 2.6)}"/></g>`;
  s += `<circle class="kring" cx="${cx}" cy="${cy}" r="${Rc}"/><circle class="kr2" cx="${cx}" cy="${cy}" r="${Rc * .93}"/>`;
  s += `<circle class="kklik" cx="${cx}" cy="${cy}" r="${Rc * 1.2}"/>`;
  s += `<text class="knaam" x="${cx}" y="${cy}" style="font-size:${Math.max(14, Rc * .15).toFixed(1)}px">J.A.R.V.I.S.</text>`;
  return s;
}
function zetKnoppen(knoppen, cx, cy, Rn){ const n = knoppen.length;
  knoppen.forEach((b, i) => { const a = hoek(i, n); b.style.left = (cx + Math.cos(a) * Rn) + 'px'; b.style.top = (cy + Math.sin(a) * Rn) + 'px'; b.classList.add('klaar'); }); }
document.addEventListener('click', e => { if(e.target.classList && e.target.classList.contains('kklik')) R.onclick(); });
let ringSleutel = '';
// geluidsgolf rond de kern: beweegt mee als meneer praat (microfoon) of als Jarvis praat
const golven = new Map(); let golfLoopt = false, golfSterkte = 0, golfSpec = null;
function golfPlaats(svg, cx, cy, Rc){
  if(!svg) return; let g = golven.get(svg);
  if(!g){ const c = document.createElement('canvas'); c.className = 'kgolf'; c.setAttribute('aria-hidden', 'true'); svg.after(c); g = {c}; golven.set(svg, g); }
  const pr = svg.parentNode.getBoundingClientRect(), sr = svg.getBoundingClientRect(), ox = sr.left - pr.left - svg.parentNode.clientLeft, oy = sr.top - pr.top - svg.parentNode.clientTop;
  const z = Math.ceil(Rc * 2.5), dpr = devicePixelRatio || 1; Object.assign(g, {Rc, z});
  g.c.width = z * dpr; g.c.height = z * dpr; Object.assign(g.c.style, {width: z + 'px', height: z + 'px', left: (ox + cx - z / 2) + 'px', top: (oy + cy - z / 2) + 'px'});
  golfStart();
}
function golfStart(){ if(!golfLoopt){ golfLoopt = true; requestAnimationFrame(golfTeken); } }
const golfOud = new Float32Array(120);
function golfTeken(t){
  const wie = document.body.classList.contains('luistert') ? 'jij' : document.body.classList.contains('praat') ? 'jarvis' : '';
  golfSterkte += ((wie ? 1 : 0) - golfSterkte) * .12;
  const N = 120; let spec = null;
  if(wie === 'jij' && meter){ golfSpec = golfSpec || new Uint8Array(meter.frequencyBinCount); meter.getByteFrequencyData(golfSpec); spec = golfSpec; }
  const env = .55 + .45 * Math.abs(Math.sin(t / 95) * Math.sin(t / 37 + 1.3));
  for(let i = 0; i < N; i++){
    const m = i < N / 2 ? i : N - 1 - i; let v;
    if(spec){ const b = 2 + Math.floor(m / (N / 2) * 90); v = Math.min(1, spec[b] / 190); }
    else if(wie === 'jarvis'){ v = env * (.35 + .65 * Math.abs(Math.sin(t / 70 + m * .55) * Math.sin(t / 113 + m * .23))); }
    else v = 0;
    golfOud[i] += (v - golfOud[i]) * (v > golfOud[i] ? .5 : .15);
  }
  const kleur = wie === 'jarvis' ? '232,238,240' : '95,227,255';
  golven.forEach(g => {
    const c = g.c; if(!c.isConnected || !c.offsetParent) return; const x = c.getContext('2d'), dpr = devicePixelRatio || 1, h = g.z / 2;
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, g.z, g.z); if(golfSterkte < .01) return;
    x.lineWidth = 2; x.lineCap = 'round'; const r0 = g.Rc * 1.03, max = g.Rc * .17;
    for(let i = 0; i < N; i++){
      const a = -Math.PI / 2 + i / N * Math.PI * 2, l = 1 + golfOud[i] * max * golfSterkte;
      x.strokeStyle = `rgba(${kleur},${(.25 + .6 * golfOud[i]) * golfSterkte})`;
      x.beginPath(); x.moveTo(h + Math.cos(a) * r0, h + Math.sin(a) * r0); x.lineTo(h + Math.cos(a) * (r0 + l), h + Math.sin(a) * (r0 + l)); x.stroke();
    }
  });
  if(golfSterkte < .01 && !wie && golfOud.every(v => v < .01)){ golfLoopt = false; return; }
  requestAnimationFrame(golfTeken);
}
new MutationObserver(golfStart).observe(document.body, {attributes: true, attributeFilter: ['class']});
function ringPlaats(cx, cy, R, ox, oy){
  const k = Math.round(cx) + ',' + Math.round(cy) + ',' + Math.round(R); if(k === ringSleutel) return; ringSleutel = k;
  const x = ox + cx, y = oy + cy, Rc = R * .52, Rn = R * 1.3;
  $('#wkKern').innerHTML = kernSvg(x, y, Rc, Rn, ringKnoppen.length); golfPlaats($('#wkKern'), x, y, Rc); zetKnoppen(ringKnoppen, x, y, Rn);
  const st = $('#wkStand'); st.style.left = x + 'px'; st.style.top = (y + Rc * 1.36 + 10) + 'px';
}
$('#wkStand').onclick = () => R.onclick();
// dezelfde ring op het gewone pc-scherm, rond het brein links
const hoofdKnoppen = RING.map(([naam, ic, doe]) => { const b = mk('button', 'wknode'); b.type = 'button'; b.setAttribute('aria-label', naam.charAt(0) + naam.slice(1).toLowerCase());
  b.innerHTML = '<span><svg viewBox="0 0 24 24" aria-hidden="true">' + WK_IC[ic] + '</svg></span><small></small>'; b.querySelector('small').textContent = naam.charAt(0) + naam.slice(1).toLowerCase();
  b.onclick = e => { e.stopPropagation();
    if(naam === 'NOTITIE'){ werkOpen(); setTimeout(() => $('#wkNotitie').click(), 400); return; }
    if(naam === 'GESPREK'){ zetTab('gesprek'); setTimeout(() => $('#in').focus(), 50); return; }
    doe(); };
  $('#hoofdRing').appendChild(b); return b; });
$('#hrStand').onclick = () => R.onclick();

// rechterkolom op de pc: klok en wat er speelt
function zijKlok(){ const n = new Date(); $('#zijTijd').textContent = String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0'); $('#zijSec').textContent = String(n.getSeconds()).padStart(2, '0');
  $('#zijDatum').textContent = n.toLocaleDateString('nl-NL', {weekday: 'long', day: 'numeric', month: 'long'}); }
zijKlok(); setInterval(() => { if(!document.hidden && $('#zij').offsetParent) zijKlok(); }, 1000);
document.addEventListener('muziek', () => { const m = window.MuziekNu || {};
  $('#zijMuzT').textContent = m.titel || 'Niets speelt'; $('#zijMuzA').textContent = m.titel ? m.artiest : 'Tik op Muziek in de ring';
  $('#zijMuzP').style.width = (m.duur ? Math.min(100, m.pos / m.duur * 100) : 0) + '%'; $('#zijMuz').classList.toggle('speelt', !!m.speelt); });
$('#zijMuz').onclick = e => { const b = e.target.closest('[data-zm]'); if(!b){ $('#muziek').click(); return; } e.stopPropagation(); const k = document.querySelector('#mpaneel [data-m="' + b.dataset.zm + '"]'); if(k) k.click(); };
let hrSleutel = '';
function hoofdRingBij(){
  const hr = $('#hoofdRing'), aan = VRIJ.matches && !werkAan() && !!TOKEN && !$('#slot').classList.contains('aan');
  hr.classList.toggle('aan', aan); document.documentElement.classList.toggle('metring', aan); if(!aan){ hrSleutel = ''; const c2 = $('#cijfers'); if(c2.parentNode === $('#zij')) $('#status').after(c2); return; }
  const rc = $('#reactor').getBoundingClientRect(); if(!rc.width) return;
  const m = $('main').getBoundingClientRect(), cij = $('#cijfers'), onder = cij && !cij.hidden && cij.offsetHeight ? cij.getBoundingClientRect().top : innerHeight - 20;
  const midden = innerWidth >= 1200, cij2 = $('#cijfers');
  if(midden && cij2.parentNode !== $('#zij')) $('#zij').appendChild(cij2);
  if(!midden && cij2.parentNode === $('#zij')) $('#status').after(cij2);
  const cx = rc.left + rc.width / 2;
  let boven = 64, cy, Rn;
  if(midden){ const f = $('#f').getBoundingClientRect(); boven = rc.top + 8; const bodem = f.top - 8; cy = (boven + bodem) / 2; Rn = Math.max(150, Math.min(rc.width / 2 - 60, (bodem - boven) / 2 - 46)); }
  else { cy = (boven + onder) / 2 + 6; Rn = Math.max(150, Math.min(cx - 56, m.left - cx - 52, (onder - boven) / 2 - 44)); }
  const Rc = Rn / 1.78;
  const k = [cx, cy, Rn].map(Math.round).join(','); if(k === hrSleutel) return; hrSleutel = k;
  $('#hrLijnen').innerHTML = kernSvg(cx, cy, Rc, Rn, hoofdKnoppen.length); golfPlaats($('#hrLijnen'), cx, cy, Rc); zetKnoppen(hoofdKnoppen, cx, cy, Rn);
  const st = $('#hrStand'), binnen = Rn < 230; st.classList.toggle('binnen', binnen); st.style.left = cx + 'px'; st.style.top = (binnen ? cy + Rc * .38 : cy + Rn - 22) + 'px';
}
setInterval(() => { if(!document.hidden) hoofdRingBij(); }, 300); addEventListener('resize', hoofdRingBij); addEventListener('scroll', hoofdRingBij, {passive: true});
const STANDTXT = {rust: 'Standby', luistert: 'Luistert', denkt: 'Denkt na', praat: 'Spreekt'};
new MutationObserver(() => { const c = document.body.className.split(' ')[0]; alle('.wkstand b').forEach(e => e.textContent = STANDTXT[c] || 'Standby');
  alle('.wkstand small').forEach(e => e.textContent = c === 'rust' || !STANDTXT[c] ? 'Tik of zeg “Jarvis”' : c === 'luistert' ? 'Ik luister, meneer' : c === 'denkt' ? 'Een ogenblik' : 'Tik om te onderbreken'); }).observe(document.body, {attributes: true, attributeFilter: ['class']});
// muziekvenster in de werkmodus
const fmtM = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
document.addEventListener('muziek', () => { const m = window.MuziekNu || {}; const p = $('#werk [data-id="muz"]'); if(!p) return;
  $('#wkMuzT').textContent = m.titel || 'Niets speelt'; $('#wkMuzA').textContent = m.titel ? m.artiest : 'Tik op Muziek in de ring';
  $('#wkMuzP').style.width = (m.duur ? Math.min(100, m.pos / m.duur * 100) : 0) + '%'; $('#wkMuzPos').textContent = fmtM(m.pos); $('#wkMuzDuur').textContent = fmtM(m.duur);
  p.classList.toggle('speelt', !!m.speelt); const h = $('#wkHoes');
  if(/^https:\/\/[a-z0-9.-]+\.(scdn\.co|spotifycdn\.com)\//.test(m.beeld || '')){ if(h.src !== m.beeld) h.src = m.beeld; h.hidden = false; } else h.hidden = true; });
$('#werk [data-id="muz"] .wkmuzk').onclick = e => { const b = e.target.closest('[data-wm]'); if(!b) return; e.stopPropagation();
  const knop = document.querySelector('#mpaneel [data-m="' + b.dataset.wm + '"]'); if(knop) knop.click(); };

$('#wkDicht').onclick = werkDicht;
addEventListener('keydown', e => { if(e.key === 'Escape' && werkAan() && $('#wPop').hidden && $('#mpaneel').hidden) werkDicht(); });
$('#wkOnt').onclick = e => { const b = e.target.closest('button'); if(!b) return;
  if(b.dataset.stuur){ zeg(b.dataset.stuur); return; }
  const i = $('#in'); i.value = b.dataset.p; i.focus(); i.setSelectionRange(i.value.length, i.value.length); };

/* ---------- winst: elke keer opnieuw de code, cijfers verdwijnen na 5 minuten ---------- */
var winstT = 0;
const euro = c => { const n = Number(c || 0) / 100; return (n < 0 ? '-' : '') + '€' + Math.abs(n).toLocaleString('nl-NL', {minimumFractionDigits: 2, maximumFractionDigits: 2}); };
const kostenSleutel = () => 'jarvis-kosten-' + new Date().toISOString().slice(0, 7);
function winstWeg(){ clearTimeout(winstT); winstT = 0; $('#wPop').hidden = true; $('#wCode').value = ''; if(tab === 'winst') winstSlot(false); }
function winstSlot(vraag){
  lijst.replaceChildren(); const w = mk('section', 'vk wslot'); w.appendChild(mk('h4', '', 'Winst')); w.appendChild(mk('p', '', 'De cijfers zijn vergrendeld. Voer je code in om ze te zien.'));
  const b = mk('button', 'mknop', 'Code invoeren'); b.type = 'button'; b.onclick = () => winstVraag(); w.appendChild(b); lijst.appendChild(w);
  if(vraag) winstVraag();
}
function winstVraag(){ $('#wFout').hidden = true; $('#wCode').value = ''; $('#wPop').hidden = false; setTimeout(() => $('#wCode').focus(), 50); }
$('#wTerug').onclick = () => { $('#wPop').hidden = true; $('#wCode').value = ''; };
$('#wPop').onclick = ev => { if(ev.target === $('#wPop')) $('#wTerug').onclick(); };
$('#wForm').onsubmit = async ev => {
  ev.preventDefault(); const veld = $('#wCode'); if(!veld.value) return;
  const knop = $('#wForm .wopen'); knop.disabled = true;
  try{
    // gewone fetch: een verkeerde code mag de app niet uitloggen
    const r = await fetch(API + '/api/winst', {method: 'POST', headers: {'x-jarvis': TOKEN, 'content-type': 'application/json'}, body: JSON.stringify({code: veld.value})});
    veld.value = '';
    const d = await r.json().catch(() => ({}));
    if(!r.ok){ $('#wFout').textContent = d.fout || 'Dat lukte niet.'; $('#wFout').hidden = false; veld.focus(); return; }
    $('#wPop').hidden = true; if(tab === 'winst') winstToon(d);
    clearTimeout(winstT); winstT = setTimeout(() => winstWeg(), 5 * 60000);
  }catch(e){ veld.value = ''; $('#wFout').textContent = 'De computer thuis is niet bereikbaar.'; $('#wFout').hidden = false; }
  finally{ knop.disabled = false; }
};
function winstToon(d){
  const f = document.createDocumentFragment(), o = d.omzet || {}, bs = d.bestellingen || {};
  const kosten = Math.round(Number(localStorage.getItem(kostenSleutel()) || 0));
  // hoofdkaart: omzet en winst
  const pAant = d.premiumBest ?? bs.premium ?? 0, vAant = d.vipBest ?? bs.vip ?? 0;
  const k1 = vkaart('Omzet', 'echt betaald'); const groot = mk('div', 'wgroot'); groot.textContent = euro(o.totaal ?? 0); k1.appendChild(groot);
  k1.appendChild(mk('p', 'wsub', `${o.n ?? 0} betaalde bestellingen`));
  k1.appendChild(mk('p', 'wsub', `Premium: ${euro(o.premium ?? 0)}`));
  k1.appendChild(mk('p', 'wsub', `VIP: ${euro(o.vip ?? 0)}`));
  if(bs.unpaid != null || bs.wacht != null) k1.appendChild(mk('p', 'wsub', `Nog niet betaald: ${Number(bs.unpaid || 0) + Number(bs.wacht || 0)}`));
  const winstR = mk('div', 'wraster'); winstR.style.marginTop = '16px';
  const maandSl = new Date().toISOString().slice(0, 7), dezeMaand = ((o.maanden || {})[maandSl] || {}).c || 0;
  const wv = mk('div'); const wb = mk('b'); wb.textContent = euro(dezeMaand - kosten); wv.append(wb, mk('span', '', kosten ? 'Winst deze maand (omzet min kosten)' : 'Winst deze maand (zonder kosten)'));
  const ov = mk('div'); const ob = mk('b'); ob.textContent = euro(dezeMaand); ov.append(ob, mk('span', '', 'Omzet deze maand'));
  winstR.append(wv, ov); k1.appendChild(winstR);
  const kr = mk('div', 'wkosten'); const ki = document.createElement('input'); ki.type = 'text'; ki.inputMode = 'decimal'; ki.placeholder = 'Kosten deze maand, bijv. 12,50'; ki.setAttribute('aria-label', 'Kosten deze maand');
  if(kosten) ki.value = (kosten / 100).toLocaleString('nl-NL', {minimumFractionDigits: 2});
  const kb = mk('button', 'mknop', 'Bewaar'); kb.type = 'button';
  kb.onclick = () => { const c = Math.round(parseFloat(ki.value.replace(/\./g, '').replace(',', '.')) * 100); if(isNaN(c) || c <= 0) localStorage.removeItem(kostenSleutel()); else localStorage.setItem(kostenSleutel(), c); winstToon(d); };
  kr.append(ki, kb); k1.appendChild(kr); f.appendChild(k1);
  // verdeling premium / vip
  const k2 = vkaart('Verdeling'); const r2 = mk('div', 'wraster');
  [[euro(o.premium ?? 0), 'Omzet Premium'], [euro(o.vip ?? 0), 'Omzet VIP'], [pAant, 'Premium-bestellingen'], [vAant, 'VIP-bestellingen']].forEach(([g, l]) => { const e = mk('div'); const b = mk('b'); b.textContent = g; e.append(b, mk('span', '', l)); r2.appendChild(e); });
  k2.appendChild(r2); f.appendChild(k2);
  // per maand
  const mnd = Object.entries(o.maanden || {}).sort((a, b) => a[0] < b[0] ? -1 : 1).slice(-6);
  if(mnd.length){ const k3 = vkaart('Per maand'); const lm = mk('div', 'wmaand'); const max = Math.max(...mnd.map(([, v]) => v.c), 1);
    mnd.forEach(([m, v]) => { const r = mk('div'); r.appendChild(mk('span', '', new Date(m + '-01T00:00').toLocaleDateString('nl-NL', {month: 'short', year: '2-digit'}))); const bar = mk('i'); bar.style.setProperty('--w', (v.c / max * 100) + '%'); r.appendChild(bar); const b = mk('b'); b.textContent = euro(v.c); r.appendChild(b); lm.appendChild(r); });
    k3.appendChild(lm); f.appendChild(k3); }
  // accounts en schatting
  const k4 = vkaart('Accounts'); const r4 = mk('div', 'wraster');
  [[d.premium ?? 0, 'Premium-accounts'], [d.vip ?? 0, 'VIP-accounts'], [bs.open ?? 0, 'Open bestellingen']].forEach(([g, l]) => { const e = mk('div'); const b = mk('b'); b.textContent = g; e.append(b, mk('span', '', l)); r4.appendChild(e); });
  k4.appendChild(r4);
  k4.appendChild(mk('p', 'wuitleg', 'Omzet is wat er echt betaald is. Accounts met een code of cadeau tellen niet mee.'));
  f.appendChild(k4);
  f.appendChild(mk('p', 'wtijd', 'Bijgewerkt ' + new Date(d.at || Date.now()).toLocaleTimeString('nl-NL', {hour: '2-digit', minute: '2-digit'}) + ' · verdwijnt na 5 minuten'));
  lijst.replaceChildren(f); lijst.scrollTop = 0;
}

/* ---------- spraak ---------- */
// De microfoon blijft open zolang het gesprek aan staat. De app hoort zelf wanneer u begint en stopt met praten,
// neemt die zin op en stuurt hem naar de computer thuis. Daar zet Whisper hem om in tekst (niets gaat naar andere diensten)
const kanOpnemen = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
let spraak = kanOpnemen, luistert = false, praat = false, gesprek = false;
let mic = null, ctxA = null, meter = null, rec = null, stukken = [], vadT = 0, ruis = 0.01, boven = 0, stilSinds = 0, recStart = 0, verwerkt = 0, verhaal = [], stilNaPraten = 0;
// gesproken opdrachten voor de app zelf
async function muziekOpdracht(t){
  if(!window.Muziek || !Muziek.gekoppeld()) return false;
  const s = t.trim().replace(/^(jarvis|hey jarvis|oké jarvis)[,.!]?\s*/i, '').replace(/[.!?]+$/, '');
  if(/^(pauzeer|pauze|stop) (de )?muziek$|^muziek (uit|stop|pauze)$/i.test(s)){ Muziek.pauze(); regel('sys', 'Muziek gepauzeerd'); return true; }
  if(/^(volgende nummer|volgend nummer|skip)$/i.test(s)){ Muziek.volgende(); regel('sys', 'Volgende nummer'); return true; }
  if(/^(vorige nummer|vorig nummer)$/i.test(s)){ Muziek.vorige(); regel('sys', 'Vorige nummer'); return true; }
  const m = s.match(/^(?:speel|draai)\s+(?:eens\s+|even\s+|maar\s+)?(.+?)(?:\s+(?:af|op))?(?:\s+(?:op|via)\s+spotify)?$/i);
  if(!m || /^(het |de )?(volume|geluid)\b/i.test(m[1])) return false;
  regel('jij', t);
  try{ const n = await Muziek.speel(m[1]); regel('sys', n ? 'Speelt nu: ' + n : 'Niets gevonden op Spotify voor "' + m[1] + '"'); }catch(e){ regel('sys', 'Spotify: ' + e.message); }
  return true;
}
function gesproken(t){
  if(/^(stop met (mee)?luisteren|niet meer luisteren|gesprek uit|gespreksmodus uit)\b/i.test(t)){ zetGesprek(false); return; }
  if(/^nieuw gesprek\.?$/i.test(t)){ nieuwGesprek(); return; }
  muziekOpdracht(t).then(ja => { if(!ja) zeg(t); });
}
function toonMicFout(t){ const e = mk('div', 'micfout', t); document.body.appendChild(e); setTimeout(() => e.remove(), 9000); e.onclick = () => e.remove(); }
async function micAan(){
  if(mic) return true;
  // meteen laten zien dat de tik aankomt, en niet eeuwig wachten op een verstopte toestemmingsvraag
  stand('denkt', 'MICROFOON STARTEN', 'Sta de microfoon toe als de browser erom vraagt');
  try{ const t = await navigator.permissions?.query({name: 'microphone'}); if(t && t.state === 'denied') throw Object.assign(new Error('geblokkeerd'), {name: 'NotAllowedError'}); }catch(e){ if(e.name === 'NotAllowedError'){ micFout(e); return false; } }
  try{
    let wacht; const tijd = new Promise((_, nee) => { wacht = setTimeout(() => nee(Object.assign(new Error('geen antwoord'), {name: 'Wacht'})), 9000); });
    mic = await Promise.race([navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1}}), tijd]); clearTimeout(wacht);
  }catch(e){ micFout(e); return false; }
  ctxA = new (window.AudioContext || window.webkitAudioContext)(); await ctxA.resume().catch(() => {});
  return micVerder();
}
function micFout(e){
  {
    // duidelijk in beeld, ook op Vandaag: waarom praten niet lukt
    const n = e && e.name, uitleg = n === 'NotFoundError' || n === 'OverconstrainedError' ? ['GEEN MICROFOON', 'Deze computer vindt geen microfoon. Sluit er een aan of kies er een in Windows bij Geluid.']
      : n === 'NotReadableError' ? ['MICROFOON BEZET', 'Een ander programma gebruikt de microfoon. Sluit dat en tik opnieuw.']
      : n === 'Wacht' ? ['MICROFOON WACHT', 'De browser wacht op uw toestemming. Klik op het microfoon- of slotje-icoon in de adresbalk, kies Toestaan en tik opnieuw.']
      : ['MICROFOON GEBLOKKEERD', 'Klik op het slotje links van het adres, zet Microfoon op Toestaan en herlaad de pagina.'];
    stand('rust', uitleg[0], uitleg[1]); regel('sys', uitleg[1]); toonMicFout(uitleg[1]); }
}
async function micVerder(){
  const bron = ctxA.createMediaStreamSource(mic); meter = ctxA.createAnalyser(); meter.fftSize = 1024; bron.connect(meter);
  ruis = 0.01; vadT = setInterval(vad, 50); return true;
}
function micUit(){
  clearInterval(vadT); try{ if(rec && rec.state !== 'inactive') rec.stop(); }catch(e){} rec = null;
  if(mic) mic.getTracks().forEach(t => t.stop()); mic = null; try{ ctxA.close(); }catch(e){} ctxA = null; luistert = false;
}
const buf = new Float32Array(1024);
function niveau(){ meter.getFloatTimeDomainData(buf); let s = 0; for(let i = 0; i < buf.length; i++) s += buf[i] * buf[i]; return Math.sqrt(s / buf.length); }
// stemdetectie: ruisniveau bijhouden, praten = ruim boven de ruis
function vad(){
  if(!meter) return;
  const n = niveau(), nu = Date.now();
  // niet luisteren terwijl Jarvis zelf praat (anders hoort hij zichzelf)
  if(praat || speelt){ if(rec) stopOpname(true); boven = 0; stilNaPraten = nu; return; }
  if(nu - stilNaPraten < 700) return; // even wachten tot de galm van Jarvis weg is
  if(!rec) ruis = ruis * 0.97 + Math.min(n, 0.05) * 0.03;
  const drempel = Math.max(0.012, ruis * 3);
  if(!rec){
    boven = n > drempel ? boven + 1 : 0;
    if(boven >= 2) startOpname();
    else if(!bezig && !verwerkt) stand('luistert', 'IK LUISTER', 'Praat maar. Tik om het gesprek te stoppen');
  } else {
    if(n > drempel * 0.7) stilSinds = nu;
    // lange verhalen: elke 25 seconden een stuk afknippen en meteen verder opnemen; pas na 2,2 seconde stilte versturen
    if(nu - recStart > 25000 && nu - stilSinds < 2200){ stopOpname(false, true); startOpname(true); }
    else if(nu - stilSinds > 2200) stopOpname(false);
  }
}
function startOpname(verder){
  stukken = []; recStart = Date.now(); if(!verder) stilSinds = recStart;
  const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', ''].find(t => !t || MediaRecorder.isTypeSupported(t));
  try{ rec = new MediaRecorder(mic, type ? {mimeType: type, audioBitsPerSecond: 32000} : {}); }catch(e){ rec = null; return; }
  rec.ondataavailable = e => { if(e.data && e.data.size) stukken.push(e.data); };
  const dezeRec = rec;
  const mijnStukken = stukken;
  rec.onstop = () => {
    if(dezeRec._weg) return;
    const b = new Blob(mijnStukken, {type: dezeRec.mimeType || 'audio/webm'});
    verhaal.push(zetOm(b));
    if(!dezeRec._deel) verstuurVerhaal();
  };
  rec.start(250); luistert = true; stand('luistert', 'IK LUISTER', verhaal.length ? 'Ga door, ik luister...' : 'Ik hoor u...');
}
function stopOpname(weg, deel){ const r = rec; rec = null; luistert = false; if(!r) return; r._weg = weg; r._deel = deel; if(weg) verhaal = []; try{ r.stop(); }catch(e){} }
// één stuk opname naar tekst (op de computer thuis)
async function zetOm(blob){
  if(blob.size < 2500) return '';
  try{ const r = await fetch(API + '/api/hoor', {method: 'POST', headers: {'x-jarvis': TOKEN, 'content-type': blob.type || 'audio/webm'}, body: blob}); const d = await r.json(); return d.tekst || ''; }catch(e){ return ''; }
}
// alle stukken van het verhaal op volgorde aan elkaar en dan pas naar Jarvis
async function verstuurVerhaal(){
  const mijn = verhaal; verhaal = []; verwerkt++;
  if(!bezig) stand('denkt', 'EVEN LUISTEREN', mijn.length > 1 ? 'Ik zet uw verhaal om in tekst' : 'Ik zet het om in tekst');
  const t = (await Promise.all(mijn)).join(' ').replace(/\s+/g, ' ').trim();
  verwerkt--;
  if(t.replace(/[^a-z0-9]/gi, '').length > 1) gesproken(t);
  else if(!bezig && !speelt && !praat && !verwerkt) rust();
}
// heeft geen nut meer, maar wordt elders nog aangeroepen
function luisterWeer(){}
async function zetGesprek(aan){
  if(aan && !(await micAan())) return;
  gesprek = aan; $('#luister').classList.toggle('aan', aan);
  if(!aan) micUit();
  regel('sys', aan ? 'Gesprek aan. Praat maar, ik luister mee tot u weer op de reactor tikt. Ook terwijl ik bezig ben.' : 'Gesprek uit.');
  if(!bezig && !speelt) rust();
}
async function nieuwGesprek(){ if(bezig) return; await api('/api/nieuw', {method: 'POST'}).catch(() => {}); laadGesprek().catch(() => {}); stand('rust', 'NIEUW GESPREK', ''); setTimeout(rust, 1500); }
// Jarvis praat: de computer maakt een mp3, die speelt hier af. Eén audiospeler, die bij de eerste tik wordt vrijgegeven
const speler = new Audio(); speler.preload = 'auto';
const STIL = 'data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYzLjE2LjEwMAAAAAAAAAAAAAAA//NwxAAAAAAAAAAAAEluZm8AAAAPAAAACAAAA/oAR0dHR0dHR0dHR0dHYmJiYmJiYmJiYmJifHx8fHx8fHx8fHx8fJaWlpaWlpaWlpaWlrGxsbGxsbGxsbGxsbHLy8vLy8vLy8vLy8vl5eXl5eXl5eXl5eXl////////////////AAAAAExhdmM2My4yNAAAAAAAAAAAAAAAAALy1AAAAAAAAAP6UGv0YAAAAAAAAAAAAAAAAAD/80DEAAAAA0gAAAAATEFNRTQuMFVVVVVVVVVVVVVVVUxBTUU0LjBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsRbAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUU0LjBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQMSkAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQuMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxKMAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQuMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NAxKQAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FNC4wVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80LEowAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FNC4wVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80DEpAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsSjAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==';
let vrij = false, rij = [], speelt = false;
function geefVrij(){ if(vrij) return; vrij = true; try{ speler.src = STIL; speler.play().catch(() => {}); }catch(e){} try{ speechSynthesis.speak(new SpeechSynthesisUtterance(' ')); }catch(e){} }
function stopSpreken(){ rij = []; speelt = false; try{ speler.pause(); }catch(e){} try{ speechSynthesis.cancel(); }catch(e){} praat = false; }
function spreek(t){
  t = spreekTekst(t); if(!stem || !t) return;
  // eerst de eerste zin (klinkt snel), daarna de rest in één vloeiend stuk
  const zinnen = t.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]*/g) || [t]; let blok = '';
  zinnen.forEach((z, i) => { if(blok && (i === 1 || (blok + z).length > 900)){ rij.push(maak(blok)); blok = ''; } blok += z; }); if(blok.trim()) rij.push(maak(blok));
  if(!speelt) volgende();
}
// meteen iets zeggen terwijl hij nadenkt, zodat het gesprek vloeiend voelt; de zinnetjes liggen al klaar
const DENK = ['Een ogenblik, meneer.', 'Zeer wel, meneer. Ik denk even na.', 'Momentje, meneer, ik kijk het voor u na.', 'Uiteraard, meneer. Een ogenblikje.', 'Ik ben aan het nadenken, meneer.', 'Laat mij dat even voor u uitzoeken, meneer.'];
let denkKlaar = null, denkVorige = -1;
function denkVoorbereid(){ if(!denkKlaar && TOKEN && API) denkKlaar = DENK.map(t => maak(t)); }
function denkHardop(){
  if(!stem) return; denkVoorbereid(); if(!denkKlaar) return;
  let i; do{ i = Math.floor(Math.random() * DENK.length); }while(i === denkVorige && DENK.length > 1); denkVorige = i;
  const z = denkKlaar[i]; denkKlaar[i] = maak(DENK[i]); rij.unshift({tekst: z.tekst, mp3: z.mp3}); if(!speelt) volgende();
}
function maak(tekst){ return {tekst, mp3: api('/api/stem', {method: 'POST', body: JSON.stringify({tekst})}).then(r => r.ok ? r.blob() : null).catch(() => null)}; }
async function volgende(){
  const z = rij.shift(); if(!z){ speelt = false; praat = false; if(!luistert) bezig ? stand('denkt', 'BEZIG', '') : rust(); return; }
  speelt = true; const b = await z.mp3; if(!speelt) return;
  praat = true; stand('praat', 'JARVIS', z.tekst.trim());
  if(b){ const u = URL.createObjectURL(b); speler.src = u; speler.onended = speler.onerror = () => { URL.revokeObjectURL(u); volgende(); }; speler.play().catch(() => reserve(z.tekst)); }
  else reserve(z.tekst);
}
// lukt de stem van de computer niet, dan de stem van de telefoon
function reserve(t){
  if(!('speechSynthesis' in window)){ volgende(); return; }
  const u = new SpeechSynthesisUtterance(t), v = speechSynthesis.getVoices().filter(v => /^nl/i.test(v.lang)); if(v.length) u.voice = v[0];
  u.lang = 'nl-NL'; u.onend = u.onerror = () => volgende(); speechSynthesis.speak(u);
}
// één tik op de reactor: gesprek aan (Jarvis blijft luisteren en antwoorden). Nog een tik: gesprek uit
const R = $('#reactor');
R.addEventListener('contextmenu', e => e.preventDefault());
R.onclick = () => {
  geefVrij();
  if(!TOKEN) return;
  if(!spraak){ stand('rust', 'TYP EEN OPDRACHT', 'Deze browser kan niet opnemen. Gebruik Chrome of Edge.'); toonMicFout('Deze browser kan geen geluid opnemen. Open Jarvis in Chrome of Edge.'); $('#in').focus(); return; }
  if(gesprek){ stopSpreken(); zetGesprek(false); return; }
  zetGesprek(true);
};
// de tekst onder het rondje (Tik om te praten) werkt ook als knop
$('#status').onclick = () => R.onclick();
document.addEventListener('pointerdown', geefVrij, {once: true});
document.addEventListener('pointerup', () => { if(TOKEN && 'Notification' in window && Notification.permission === 'default') pushAan(true); }, {once: true});
function setKnop(){
  const k = $('#stuur');
  if(bezig){ k.className = 'knop stop'; k.type = 'button'; k.setAttribute('aria-label', 'Stoppen'); k.innerHTML = '<svg viewBox="0 0 24 24"><rect x="5" y="5" width="14" height="14" rx="2"/></svg>'; }
  else { k.className = 'knop'; k.type = 'submit'; k.setAttribute('aria-label', 'Versturen'); k.innerHTML = '<svg viewBox="0 0 24 24"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg>'; }
}
$('#stuur').onclick = e => { if(bezig){ e.preventDefault(); api('/api/stop', {method: 'POST'}).catch(() => {}); regel('sys', 'Gestopt.'); } };
$('#f').onsubmit = e => { e.preventDefault(); const i = $('#in'); const t = i.value; i.value = ''; i.blur(); muziekOpdracht(t).then(ja => { if(!ja) zeg(t); }); };
function zetStem(){ $('#stem').classList.toggle('uit', !stem); }
$('#stem').onclick = () => { stem = !stem; opslag.set('stem', stem ? '1' : '0'); zetStem(); if(!stem) stopSpreken(); };
zetStem();
$('#luister').onclick = () => { geefVrij(); zetGesprek(!gesprek); };
document.addEventListener('visibilitychange', () => { if(document.hidden && gesprek) zetGesprek(false); });

/* ---------- verbinden en inloggen ---------- */
// het adres van de computer thuis wisselt. De computer zet het ondertekend klaar op de Slokkie-relay; de app controleert de handtekening
async function zoekAdres(){
  if(LOKAAL || !CFG.relay || !CFG.sleutel) return API;
  return new Promise(ok => {
    let klaar = false; const t = setTimeout(() => { if(!klaar){ klaar = true; try{ ws.close(); }catch(e){} ok(API); } }, 6000);
    const ws = new WebSocket(CFG.relay + '?k=' + CFG.kanaal);
    ws.onopen = () => ws.send(JSON.stringify({t: 's', id: 1, topics: ['slokkie/v1/' + CFG.kanaal + '/adres']}));
    ws.onmessage = async e => {
      let d; try{ d = JSON.parse(e.data); }catch(x){ return; } if(d.t !== 'm') return;
      try{
        const m = JSON.parse(d.m);
        if(!/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(m.u)) return;
        const key = await crypto.subtle.importKey('jwk', CFG.sleutel, {name: 'ECDSA', namedCurve: 'P-256'}, false, ['verify']);
        const sig = Uint8Array.from(atob(m.s), c => c.charCodeAt(0));
        const echt = await crypto.subtle.verify({name: 'ECDSA', hash: 'SHA-256'}, key, sig, new TextEncoder().encode(m.u + '|' + m.t));
        if(echt && !klaar){ klaar = true; clearTimeout(t); ws.close(); opslag.set('api', m.u); ok(m.u); }
      }catch(x){}
    };
    ws.onerror = () => {};
  });
}
function slot(aan, tekst){ $('#slot').classList.toggle('aan', aan); if(tekst) $('#slotTekst').textContent = tekst; if(aan) setTimeout(() => $('#code').focus(), 100); }
$('#slot').onsubmit = async e => {
  e.preventDefault(); const code = $('#code').value.trim(); if(!code) return;
  if(!API){ slot(true, 'Jarvis is niet bereikbaar. Staat de computer thuis aan?'); return; }
  try{
    const r = await fetch(API + '/api/login', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({code})});
    const d = await r.json().catch(() => ({}));
    if(r.ok && d.token){ TOKEN = d.token; opslag.set('token', TOKEN); $('#code').value = ''; slot(false); begin(); }
    else { $('#code').value = ''; slot(true, d.fout || 'Verkeerde code'); }
  }catch(x){ slot(true, 'Geen verbinding met Jarvis'); }
};
// meldingen op het slot van de telefoon, ook als de app dicht is
async function pushAan(vraag){
  try{
    if(!TOKEN) return;
    if(!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)){ if(vraag) regel('sys', 'Deze telefoon kan geen meldingen ontvangen. Op een iPhone: zet Jarvis eerst op je beginscherm (Deel, Zet op beginscherm) en open hem daar.'); return; }
    let mag = Notification.permission;
    if(mag === 'default' && vraag) mag = await Notification.requestPermission();
    if(mag !== 'granted') return;
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(VAPID.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))});
    if(opslag.get('push') === sub.endpoint) return;
    const r = await api('/api/push-aan', {method: 'POST', body: JSON.stringify({ep: sub.endpoint})});
    if(r.ok){ opslag.set('push', sub.endpoint); regel('sys', 'Meldingen staan aan, ook als de app dicht is.'); }
    else regel('sys', 'Meldingen aanzetten lukte niet (' + r.status + ').');
  }catch(e){ if(vraag !== 'stil') regel('sys', 'Meldingen aanzetten lukte niet: ' + (e.message || e)); }
}
const VAPID = 'BDn7OQcw_p2h94MCG2rBWBtrKm-7qIWS3jKxPO7QWjga8OB0-K6F5fW9dlT4kVUNEeHssDz1XyO8zKNDesdCibU';
// de service worker leest hiermee de nieuwste melding als er een push binnenkomt
function deelMetSw(){ try{ caches.open('jarvis').then(c => c.put('cfg', new Response(JSON.stringify({api: API, token: TOKEN})))); }catch(e){} }
// live cijferbalk: nu spelen, accounts (+ vandaag), bezoekers en potjes van vandaag
const fmt = n => Number(n || 0).toLocaleString('nl-NL');
const RUSTIG = matchMedia('(prefers-reduced-motion: reduce)').matches;
// cijfers tellen op van de oude naar de nieuwe waarde
function telOp(el, n){ n = Number(n || 0); const van = Number((el.textContent || '').replace(/\D/g, '')) || 0; if(RUSTIG || van === n){ el.textContent = fmt(n); return; }
  const t0 = performance.now(), duur = 900; const stap = t => { const f = Math.min(1, (t - t0) / duur), e = 1 - Math.pow(1 - f, 3); el.textContent = fmt(Math.round(van + (n - van) * e)); if(f < 1) requestAnimationFrame(stap); }; requestAnimationFrame(stap); }
async function cijfers(){
  try{
    const d = await (await api('/api/cijfers')).json(); if(d.fout) return;
    telOp($('#cNu'), d.nu); telOp($('#cAcc'), d.accounts); telOp($('#cBez'), d.bezoekers); telOp($('#cPot'), d.potjes);
    $('#cErbij').textContent = d.erbij != null ? 'Accounts, ' + (d.erbij >= 0 ? '+' : '') + d.erbij + ' vandaag' : 'Accounts';
    $('#cijfers').hidden = false;
  }catch(e){}
}
$('#cijfers').onclick = () => { if(!bezig) zeg('Hoe gaat Slokkie vandaag? Laat de beheercijfers zien.'); };
setInterval(() => { if(TOKEN && API && !document.hidden) cijfers(); }, 30000);
function toonCtx(s){ const e = $('#ctx'); if(!e || s.ctx == null) return; e.hidden = false; e.title = 'Contextvenster: bij ' + s.vol + '% vat Jarvis het gesprek samen in zijn geheugen en begint fris';
  e.querySelector('i').style.width = Math.min(100, s.ctx / s.vol * 100) + '%'; e.querySelector('span').textContent = s.samenvatten ? 'ordenen' : Math.round(s.ctx / s.vol * 100) + '%'; }
async function ctxNu(){ try{ toonCtx(await (await api('/api/status')).json()); }catch(e){} }
// begroeting bij het opstarten: tijd van de dag, een feestdag en een persoonlijke vraag
let groetGezegd = null, gegroet = false;
function feestdag(d){
  const m = d.getMonth() + 1, g = d.getDate();
  const vast = {'1-1': 'Gelukkig nieuwjaar, meneer.', '2-14': 'Fijne Valentijnsdag, meneer.', '4-27': 'Fijne Koningsdag, meneer.', '5-5': 'Fijne Bevrijdingsdag, meneer.', '12-5': 'Fijne Sinterklaasavond, meneer.', '12-24': 'Fijne kerstavond, meneer.', '12-25': 'Fijne eerste kerstdag, meneer.', '12-26': 'Fijne tweede kerstdag, meneer.', '12-31': 'Fijne oudejaarsdag, meneer. Nog even en het is ' + (d.getFullYear() + 1) + '.'};
  if(vast[m + '-' + g]) return vast[m + '-' + g];
  if(m === 12 && g >= 27) return 'Fijne dagen tussen kerst en oud en nieuw.';
  // Pasen (Meeus), Hemelvaart en Pinksteren
  const j = d.getFullYear(), a = j % 19, b = Math.floor(j / 100), c = j % 100, dd = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), gg = Math.floor((b - f + 1) / 3), h = (19 * a + b - dd - gg + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, mm = Math.floor((a + 11 * h + 22 * l) / 451);
  const pasen = new Date(j, Math.floor((h + l - 7 * mm + 114) / 31) - 1, ((h + l - 7 * mm + 114) % 31) + 1), dag = Math.round((new Date(j, m - 1, g) - pasen) / 864e5);
  return {0: 'Vrolijk Pasen, meneer.', 1: 'Fijne tweede paasdag, meneer.', 39: 'Fijne Hemelvaartsdag, meneer.', 49: 'Fijne Pinksteren, meneer.', 50: 'Fijne tweede pinksterdag, meneer.'}[dag] || '';
}
const kies1 = a => a[Math.floor(Math.random() * a.length)];
async function begroeting(){
  if(gegroet) return; gegroet = true;
  const nu = new Date(), u = nu.getHours(), wd = nu.getDay();
  let d = null; try{ d = await (await api('/api/vandaag')).json(); }catch(e){}
  const delen = [groet() + ', meneer.'], fd = feestdag(nu); if(fd) delen.push(fd);
  const vragen = u < 6 ? ['Nog laat op, meneer. Kan ik u ergens mee helpen voor u gaat slapen?', 'Zo laat nog aan het werk, meneer? Waar bent u mee bezig?', 'U slaapt nog niet, meneer. Is er iets dat u bezighoudt?']
    : u < 12 ? ['Goed geslapen, meneer?', 'Hoe begint uw dag, meneer?', 'Waar wilt u vandaag mee beginnen, meneer?', 'Heeft u al ontbeten, meneer?']
    : u < 18 ? ['Hoe gaat uw dag tot nu toe, meneer?', 'Hoe verloopt de middag, meneer?', 'Bent u lekker opgeschoten vandaag, meneer?']
    : ['Hoe was uw dag, meneer?', 'Hoe is uw avond, meneer?', 'Nog plannen voor vanavond, meneer?', 'Heeft u een goede dag gehad, meneer?'];
  if(wd === 5 && u >= 15) vragen.push('Het is vrijdag, meneer. Al plannen voor het weekend?');
  if(wd === 1 && u >= 6 && u < 12) vragen.push('Een nieuwe week, meneer. Waar wilt u deze week werk van maken?');
  if(d){
    const nuMs = Date.now(), k = [...(d.agenda || [])].filter(x => !x.heleDag && !x.taak && x.start > nuMs && x.start - nuMs < 3 * 36e5).sort((a, b) => a.start - b.start)[0];
    if(k) vragen.push('Om ' + k.van + ' staat ' + k.titel + ' gepland, meneer. Bent u er klaar voor?');
    if(d.weer && d.weer.regen >= 70 && u >= 6 && u < 20) delen.push('Vandaag is de kans op regen ' + d.weer.regen + ' procent, dus neem gerust een jas mee.');
  }
  delen.push(kies1(vragen));
  const tekst = delen.join(' '); groetGezegd = {tekst, at: Date.now()};
  stand('praat', 'JARVIS', tekst); setTimeout(() => { if(!speelt && !bezig) rust(); }, 9000);
  if(!stem) return;
  const z = maak(tekst), zegNu = () => { rij.push(z); if(!speelt) volgende(); };
  // de browser laat geluid pas toe na een tik; mag het al, dan meteen, anders bij de eerste tik of toets
  let mag = false; try{ const t = new Audio(STIL); await t.play(); t.pause(); mag = true; }catch(e){}
  if(mag){ vrij = true; zegNu(); return; }
  const eenmaal = () => { removeEventListener('pointerdown', eenmaal, true); removeEventListener('keydown', eenmaal, true); geefVrij(); setTimeout(zegNu, 150); };
  addEventListener('pointerdown', eenmaal, true); addEventListener('keydown', eenmaal, true);
}
async function begin(){
  setTimeout(begroeting, 1500);
  deelMetSw(); pushAan(false); laadBrein(); cijfers(); setTimeout(denkVoorbereid, 3000); setTimeout(intro, RUSTIG ? 0 : 2000);
  try{
    const r = await api('/api/status'); const s = await r.json(); dot(s.bezig ? 'bezig' : ''); toonCtx(s);
    if(tab === 'vandaag') laadVandaag(); else await laadGesprek(); laadMeldingen(false); if(s.bezig) volg(); else rust();
  }catch(e){ if(e.message !== 'Geen toegang'){ dot('uit'); stand('rust', 'OFFLINE', 'De computer thuis is niet bereikbaar'); } }
}
async function start(){
  stand('rust', 'VERBINDEN', '');
  API = LOKAAL ? location.origin : VAST;
  if(!API){ dot('uit'); stand('rust', 'OFFLINE', 'De computer thuis is niet bereikbaar'); }
  if(!TOKEN){ slot(true, API ? 'Voer je code in' : 'Jarvis is niet bereikbaar. Staat de computer thuis aan?'); return; }
  begin();
}
start();
setInterval(() => { if(TOKEN && API && !document.hidden){ if(!bezig) volg(); laadMeldingen(tab === 'meld'); if(Date.now() % 60000 < 8000 && !bezig){ if(tab === 'agenda') laadAgenda(); if(tab === 'vandaag') laadVandaag(); } } }, 8000);
document.addEventListener('visibilitychange', () => { if(!document.hidden && TOKEN) start(); });
if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
// ---------- Jarvis-app op de pc: mijn scherm klein, en bediening vanaf de telefoon ----------
(() => {
  const APP = window.jarvisApp, paneel = $('#pcPaneel'), knop = $('#pcKnop');
  async function doe(actie){
    if(APP){ APP[actie === 'toon' ? 'toon' : actie](); return; }
    try{ await api('/api/pcapp', {method: 'POST', body: JSON.stringify({actie})}); $('#pcStand').textContent = actie === 'stop' ? 'Gestopt, muis ingetrokken' : actie === 'opzij' ? 'Jarvis staat opzij' : 'Jarvis staat voor'; }catch(e){}
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-pc]'); if(b){ e.preventDefault(); doe(b.dataset.pc); } });
  if(APP){
    document.documentElement.classList.add('inapp'); const kaart = $('#mijnScherm'); kaart.hidden = false;
    const v = kaart.querySelector('video');
    const start = async () => { try{ const s = await navigator.mediaDevices.getDisplayMedia({video: {frameRate: 8}, audio: false}); v.srcObject = s; s.getVideoTracks()[0].onended = () => setTimeout(start, 2000); }catch(e){ setTimeout(start, 5000); } };
    start();
    addEventListener('keydown', e => { if(e.key === 'Escape' && !document.querySelector('dialog[open]')) APP.stop(); });
    APP.bij(m => { if(m.k === 'stop'){ try{ stopSpreken(); }catch(e){} stand('rust', 'Gestopt', 'Muis en toetsenbord ingetrokken'); } });
    return;
  }
  knop.onclick = () => { paneel.hidden = !paneel.hidden; knop.setAttribute('aria-expanded', String(!paneel.hidden)); };
  document.addEventListener('pointerdown', e => { if(!paneel.hidden && !paneel.contains(e.target) && !knop.contains(e.target)){ paneel.hidden = true; knop.setAttribute('aria-expanded', 'false'); } });
  async function kijk(){ if(!TOKEN || !API || document.hidden) return; try{ const s = await (await api('/api/pcapp')).json(); knop.hidden = !s.draait; if(!s.draait){ paneel.hidden = true; } else if(paneel.hidden) $('#pcStand').textContent = s.voor ? 'Jarvis staat voor op de pc' : 'Jarvis staat opzij op de pc'; }catch(e){} }
  setTimeout(kijk, 2500); setInterval(kijk, 8000);
})();
})();


