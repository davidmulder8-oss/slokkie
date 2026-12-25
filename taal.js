/* Slokkie: talen. Nederlands is de bron. Engels komt uit taal-en.js (een woordenboek Nederlands → Engels),
   Brabants en Vlaams worden met regels uit het Nederlands gemaakt. De vertaling gebeurt op het scherm zelf, zodat elke
   telefoon in een groep zijn eigen taal kan hebben, ook als de host een andere taal heeft. */
(function(){
  const LANGS = ['nl', 'vl', 'en', 'bra'];
  let lang = 'nl';
  try{ const s = localStorage.getItem('slokkie-lang'); if(LANGS.includes(s)) lang = s; }catch(e){}
  let EN = null, enRe = null, enLoading = false;
  const cache = new Map();
  const SKIP = {SCRIPT:1, STYLE:1, TEXTAREA:1, INPUT:1, NOSCRIPT:1, SVG:1, svg:1, CODE:1};
  const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  const src = new WeakMap();      // tekstnode → {s: origineel, o: wat wij erin zetten}
  const asrc = new WeakMap();     // element → {attr: {s, o}}

  /* ---------- Engels ---------- */
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function buildEn(){
    const keys = Object.keys(EN).filter(k => /\s/.test(k.trim()) && k.length >= 6).sort((a, b) => b.length - a.length);
    try{ enRe = new RegExp('(^|[^\\p{L}\\p{N}])(' + keys.map(esc).join('|') + ')(?=$|[^\\p{L}\\p{N}])', 'gu'); }catch(e){ enRe = null; }
  }
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  function enWord(t){
    if(EN[t] != null) return EN[t];
    const lo = t.charAt(0).toLowerCase() + t.slice(1);
    if(lo !== t && EN[lo] != null) return cap(EN[lo]);
    return null;
  }
  function toEn(t){
    if(!EN) return t;
    let r = enWord(t); if(r != null) return r;
    // leestekens aan het begin of eind los vertalen
    const m = t.match(/^([\s"'“(¡!?.,:;·…-]*)([\s\S]*?)([\s"'”)!?.,:;·…-]*)$/);
    if(m && m[2] && (m[1] || m[3])){ r = enWord(m[2]); if(r != null) return m[1] + r + m[3]; }
    if(enRe) return t.replace(enRe, (all, pre, k) => pre + EN[k]);
    return t;
  }

  /* ---------- Brabants ---------- */
  const keep = (from, to) => {
    if(from === from.toUpperCase() && from !== from.toLowerCase()) return to.toUpperCase();
    if(from.charAt(0) !== from.charAt(0).toLowerCase()) return to.charAt(0) === "'" ? to : cap(to);
    return to;
  };
  const W = '[A-Za-zÀ-ÿ]';
  const rule = (a, b) => [new RegExp('(^|[^A-Za-zÀ-ÿ\'])(' + a + ')(?![A-Za-zÀ-ÿ])', 'gi'), b];
  const BRA = [
    ['heb jij', 'hedde gij'], ['heb je', 'hedde'], ['ben jij', 'zijde gij'], ['ben je', 'zijde'], ['kun jij', 'kunde gij'], ['kun je', 'kunde'], ['kan je', 'kunde'],
    ['wil jij', 'wilde gij'], ['wil je', 'wilde'], ['moet jij', 'moete gij'], ['moet je', 'moette'], ['ga jij', 'gade gij'], ['ga je', 'gade'], ['zie je', 'ziede'],
    ['weet jij', 'wette gij'], ['weet je', 'wette'], ['doe je', 'doede'], ['drink je', 'drinkte'], ['durf jij', 'durfde gij'], ['durf je', 'durfde'], ['vind je', 'vinde'], ['vind jij', 'vinde gij'],
    ['met je', 'mee oew'], ['op je', 'op oew'], ['in je', 'in oew'], ['van je', 'van oew'], ['aan je', 'aan oew'], ['voor je', 'vur oew'], ['bij je', 'bij oew'], ['naar je', 'naor oew'], ['je eigen', 'oew eigen'], ['zijn eigen', 'zun eigen'],
    ['jij bent', 'gij zijt'], ['je bent', 'ge zijt'], ['jij hebt', 'gij he\u200Dt'], ['je hebt', 'ge he\u200Dt'], ['jij kunt', 'gij kunt'], ['jij mag', 'gij moogt'], ['je mag', 'ge moogt'],
    ['dat is', "da's"], ['het is', "'t is"], ['is het', "is 't"], ['wat is', "wa's"], ['een beetje', "'n bie\u200Dtje"], ['weet ik niet', 'wit ik nie'],
    ['allemaal', 'allemaol'], ['jullie', 'gullie'], ['jouw', 'oew'], ['jou', 'oe'], ['jij', 'gij'], ['je', 'ge'], ['jezelf', 'oewzelf'],
    ['niet', 'nie'], ['niets', 'niks'], ['even', 'efkes'], ['wat', 'wa'], ['dat', 'da'], ['het', "'t"], ['een', "'n"], ['goed', 'goe'], ['heel', 'hil'], ['hele', 'hil'],
    ['met', 'mee'], ['maar', 'mar'], ['ook', 'ok'], ['mijn', "m'n"], ['naar', 'naor'], ['daar', 'daor'], ['waar', 'waor'], ['klaar', 'klaor'], ['gaan', 'gaon'], ['staan', 'staon'],
    ['beetje', 'bie\u200Dtje'], ['weet', 'wit'], ['heeft', 'he\u200Dt'], ['mensen', 'minsen'], ['nu', 'nou'],
    ['spelen', 'speulen'], ['speel', 'speul'], ['speelt', 'speult'], ['speler', 'speulder'], ['spelers', 'speulders'],
    ['jongen', 'jong'], ['meisje', 'mèske'], ['vrienden', 'maten'], ['vriend', 'maat'], ['vriendin', 'maatje'],
    ['hoi', 'hoe ist'], ['doei', 'houdoe'], ['welkom', 'welkom, jonge'], ['proost', 'proost, jonge'], ['gezellig', 'gezellig, jonge'],
    ['mooi', 'schon'], ['moe', 'kapot'], ['snel', 'rap'], ['heel snel', 'hil rap'], ['praten', 'klappen'], ['praat', 'klap'], ['voor', 'vur'], ['maken', 'maoken'], ['jaar', 'jaor'], ['raar', 'raor'], ['zwaar', 'zwaor'], ['kijken', 'kèken'], ['kijk', 'kèk']
  ].map(([a, b]) => rule(a.replace(/ /g, '\\s+'), b));
  // verkleinwoorden: biertje → bierke, glaasje → glaaske, drankje → drankske
  const DIM = [
    [/([rlnm]|aa|ee|oo|uu|ie|ou|ui|ei|ij|au)tje(s?)(?![A-Za-zÀ-ÿ])/g, '$1ke$2'],
    [/([A-Za-zÀ-ÿ]{2,})sje(s?)(?![A-Za-zÀ-ÿ])/g, '$1ske$2'],
    [/([A-Za-zÀ-ÿ]{2,})(k|p)je(s?)(?![A-Za-zÀ-ÿ])/g, (a, b, c, d) => b + c + (c === 'k' ? 'ske' : 'ke') + d]
  ];
  const BRA_EXACT = {Spelen:'Speulen', Vrienden:'Maten', Meer:'Mir', Uitleg:'Uitleg', Proost:'Proost, jonge', 'Proost!':'Proost, jonge!', Sluiten:'Dichtdoen', Annuleren:'Laot mar', 'Laat maar':'Laot mar', Volgende:'Volgende', Opslaan:'Bewaren', Uitloggen:'Houdoe (uitloggen)', 'Nog een keer':"Nog 'n keer", Gedaan:'Gedaon', 'Liever drinken':'Liever zuipen', Klaar:'Klaor', 'Ik ben klaar':'Ik ben klaor', Waarheid:'Waorheid', 'Doen of Waarheid':'Doen of Waorheid', 'Welkom terug':'Welkom terug, jonge', Drinkopoly:'Drinkopoly'};
  function toBra(t){
    const core = t.trim(); if(BRA_EXACT[core]) return t.replace(core, BRA_EXACT[core]);
    let r = t;
    for(const [re, to] of BRA) r = r.replace(re, (all, pre, w) => pre + keep(w, to));
    for(const [re, to] of DIM) r = r.replace(re, to);
    return r;
  }

  /* ---------- Vlaams (tussentaal: ge en gij, uw, gsm, café, pintje, plezant) ---------- */
  const VL_WW = ['kies','denk','zeg','krijg','speel','neem','geef','deel','raad','zit','tik','schrijf','stem','win','verlies','pak','hoor','lees','maak','gooi','drink','vind','durf','doe','zie','ga','sta','kom','wacht','kijk','zoek','koop','typ','druk','vertel','teken','schilder','betaal','begin','stop','draai','wil','kun','zou','mag'];
  const VL_GEEN = /^["'“(]*(als|dan|daarna|nu|wat|wie|waar|waarom|hoe|zodra|terwijl|want|maar|en|of|dus|daar|hier|zo|toen|omdat|tot|totdat|voordat|nadat|wanneer|zolang|ook|straks|soms|meteen|hoeveel|welke|welk|nog|eerst|anders)$/i;
  const VL_T = w => ({ga:'gaat', sta:'staat', doe:'doet', zie:'ziet', wil:'wilt', kun:'kunt', zou:'zoudt', mag:'moogt'})[w] || (/t$/.test(w) ? w : w + 't');
  const VL = [
    ['heb jij', 'hebt gij'], ['heb je', 'hebt ge'], ['ben jij', 'zijt gij'], ['ben je', 'zijt ge'], ['kan je', 'kunt ge'], ['moet jij', 'moet gij'], ['moet je', 'moet ge'], ['weet jij', 'weet gij'], ['weet je', 'weet ge'],
    ...VL_WW.flatMap(w => [[w + ' jij', VL_T(w) + ' gij'], [w + ' je', VL_T(w) + ' ge']]),
    ['met je', 'met uw'], ['op je', 'op uw'], ['in je', 'in uw'], ['van je', 'van uw'], ['aan je', 'aan uw'], ['voor je', 'voor uw'], ['bij je', 'bij uw'], ['naar je', 'naar uw'], ['uit je', 'uit uw'], ['je eigen', 'uw eigen'],
    ['jij bent', 'gij zijt'], ['je bent', 'ge zijt'], ['jij hebt', 'gij hebt'], ['je hebt', 'ge hebt'], ['jij mag', 'gij moogt'], ['je mag', 'ge moogt'], ['jij wilt', 'gij wilt'], ['je wilt', 'ge wilt'],
    ['zin in', 'goesting in'], ['zin om', 'goesting om'], ['heb je zin', 'hebt ge goesting'], ['ik moet nog rijden', 'ik ben de BOB'], ['moet nog rijden', 'is de BOB'], ['moeten nog rijden', 'zijn de BOB'],
    ['een atje', 'een ad fundum'], ['atjes', 'ad fundums'], ['atje', 'ad fundum'], ['jezelf', 'uzelf'], ['jouw', 'uw'], ['jou', 'u'], ['jij', 'gij'], ['je', 'ge'],
    ['telefoons', "gsm's"], ['telefoon', 'gsm'], ['mobieltje', 'gsm'], ['kroegen', 'cafés'], ['kroeg', 'café'], ['kroegentocht', 'cafétocht'], ['leuke', 'plezante'], ['leuk', 'plezant'], ['gaaf', 'tof'], ['gave', 'toffe'],
    ['mooi', 'schoon'], ['mooie', 'schone'], ['snel', 'rap'], ['snelle', 'rappe'], ['praten', 'babbelen'], ['praat', 'babbel'], ['even', 'efkes'], ['jongens', 'gasten'], ['patat', 'frieten'], ['friet', 'frieten'], ['patatje', 'frietje'],
    ['proost', 'schol'], ['hoi', 'hallo'], ['doei', 'salut'], ['wauw', 'amai'], ['wow', 'amai'], ['goh', 'allez'], ['hartstikke', 'echt'], ['vervelend', 'ambetant'], ['balen', 'ambetant'], ['lastig', 'moeilijk'],
    ['bierke', 'pintje'], ['bierkes', 'pintjes']
  ].map(([a, b]) => rule(a.replace(/ /g, '\\s+'), b));
  const VL_EXACT = {Proost:'Schol', 'Proost!':'Schol!', Annuleren:'Laat maar zitten', 'Laat maar':'Laat maar zitten', 'Liever drinken':'Liever een pint', Uitloggen:'Afmelden', 'Ik moet nog rijden':'Ik ben de BOB', Kroegentocht:'Cafétocht', 'Welkom terug':'Welkom terug, maat'};
  function toVl(t){
    const core = t.trim(); if(VL_EXACT[core]) return t.replace(core, VL_EXACT[core]);
    // gebiedende zin (geen vraag): 'Kies je woord' wordt 'Kies uw woord'
    let r = t.split(/(?<=[.!:])\s+/).map(z => /\?\s*$/.test(z) ? z : z.replace(/^(["'“(]*\p{L}+)\s+(je|jouw)(?=\s+\p{L})/u, (all, w, j) => VL_GEEN.test(w) ? all : w + ' ' + (j[0]==='J' ? 'Uw' : 'uw'))).join(' ');
    for(const [re, to] of DIM) r = r.replace(re, to);
    for(const [re, to] of VL) r = r.replace(re, (all, pre, w) => pre + keep(w, to));
    r = r.replace(/(^|[^\p{L}])(ge|gij) ge(?=\s+\p{L})/gu, '$1$2 uw');
    return r;
  }

  /* ---------- toepassen op het scherm ---------- */
  function tr(t){
    if(lang === 'nl' || !t || !/[A-Za-zÀ-ÿ]{2}/.test(t)) return t;
    if(lang === 'en' && !EN) return t;
    const k = lang + '\u0001' + t; let r = cache.get(k);
    if(r == null){
      const lead = t.match(/^\s*/)[0], trail = t.match(/\s*$/)[0], core = t.trim();
      r = lead + (lang === 'en' ? toEn(core) : lang === 'vl' ? toVl(core) : toBra(core)) + trail;
      if(cache.size > 20000) cache.clear();
      cache.set(k, r);
    }
    return r;
  }
  function skipEl(el){
    for(let e = el; e && e.nodeType === 1; e = e.parentNode){
      if(SKIP[e.nodeName] || e.isContentEditable || e.getAttribute('translate') === 'no' || (e.classList && e.classList.contains('notr'))) return true;
    }
    return false;
  }
  function doText(n){
    if(!n.parentNode || skipEl(n.parentNode)) return;
    let rec = src.get(n);
    if(!rec || n.nodeValue !== rec.o){ rec = {s:n.nodeValue, o:null}; src.set(n, rec); }
    const out = tr(rec.s); rec.o = out;
    if(n.nodeValue !== out) n.nodeValue = out;
  }
  function doAttrs(el){
    if(skipEl(el)) return;
    let m = asrc.get(el);
    for(const a of ATTRS){
      if(!el.hasAttribute(a)) continue;
      const v = el.getAttribute(a); if(!m){ m = {}; asrc.set(el, m); }
      let rec = m[a]; if(!rec || v !== rec.o){ rec = m[a] = {s:v, o:null}; }
      const out = tr(rec.s); rec.o = out; if(v !== out) el.setAttribute(a, out);
    }
  }
  function walk(root){
    if(!root) return;
    if(root.nodeType === 3){ doText(root); return; }
    if(root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if(root.nodeType === 1){ if(SKIP[root.nodeName]) return; doAttrs(root); }
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {acceptNode:n => n.nodeType === 1 && SKIP[n.nodeName] ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT});
    let n; while((n = tw.nextNode())){ if(n.nodeType === 3) doText(n); else doAttrs(n); }
  }
  let busy = false;
  const mo = new MutationObserver(list => {
    if(busy) return; busy = true;
    try{
      for(const m of list){
        if(m.type === 'characterData') doText(m.target);
        else if(m.type === 'attributes') doAttrs(m.target);
        else m.addedNodes.forEach(walk);
      }
    } finally { mo.takeRecords(); busy = false; }
  });
  function all(){ busy = true; try{ walk(document.body); } finally { mo.takeRecords(); busy = false; } }
  function start(){
    if(!document.body) return;
    mo.observe(document.body, {childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:ATTRS});
    all();
  }
  function loadEn(){
    if(EN || enLoading) return; enLoading = true;
    const s = document.createElement('script'); s.src = 'taal-en.js?v=48'; s.async = true;
    s.onload = () => { EN = window.SLOKKIE_EN || {}; buildEn(); cache.clear(); if(lang === 'en') all(); };
    s.onerror = () => { enLoading = false; };
    document.head.appendChild(s);
  }
  function set(l){
    if(!LANGS.includes(l)) return;
    lang = l; cache.clear();
    try{ localStorage.setItem('slokkie-lang', l); }catch(e){}
    document.documentElement.lang = l === 'en' ? 'en' : l === 'vl' ? 'nl-BE' : 'nl';
    if(l === 'en') loadEn();
    all();
  }
  // meldingen van de browser ook vertalen
  const oc = window.confirm.bind(window), oa = window.alert.bind(window), op = window.prompt.bind(window);
  window.confirm = m => oc(tr(String(m == null ? '' : m)));
  window.alert = m => oa(tr(String(m == null ? '' : m)));
  window.prompt = (m, d) => op(tr(String(m == null ? '' : m)), d);

  window.SLK_I18N = {get lang(){ return lang; }, set, tr, LANGS, names:{nl:'Nederlands', vl:'Vlaams', en:'English', bra:'Brabants'}};
  if(lang === 'en'){ document.documentElement.lang = 'en'; loadEn(); }
  if(lang === 'vl') document.documentElement.lang = 'nl-BE';
  if(document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
