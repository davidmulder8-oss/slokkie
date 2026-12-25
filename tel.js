/* Eigen bezoekersteller, zonder iemand te volgen.
   Dit gaat naar onze server: "iemand opende een pagina" of "er was een reclame te zien", plus of dat vandaag de eerste keer was op dit apparaat.
   Geen naam, geen nummer, geen cookie. Op het apparaat staat alleen de datum van vandaag met een vinkje voor geteld, en dat wordt elke dag overschreven.
   Wie in dit apparaat het beheer gebruikt (de eigenaar) telt niet mee. Nakijken: slokkiespel.nl/beheer.html */
(function(){
  var lokaal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), api = 'https://slokkie-acc.slokkie.workers.dev';
  if(lokaal){ api = new URLSearchParams(location.search).get('accapi'); if(!api) { window.telAdv = function(){}; return; } }
  var K = 'slokkie-tel';
  function stuur(soort, bron){
    try{
      if(navigator.webdriver || /bot|crawl|spider|lighthouse|headless/i.test(navigator.userAgent) || localStorage.getItem('slokkie-beheer')) return;
      var dag = new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Amsterdam', year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date());
      var s = null; try{ s = JSON.parse(localStorage.getItem(K)); }catch(e){}
      if(!s || s.d !== dag) s = {d:dag};
      var nieuw = s[soort] ? 0 : 1; s[soort] = 1;
      localStorage.setItem(K, JSON.stringify(s));   // lukt opslaan niet, dan tellen we niet, anders telt iemand steeds opnieuw
      var t = JSON.stringify({s:soort, n:nieuw, b:bron || ''});
      if(navigator.sendBeacon) navigator.sendBeacon(api + '/tel', t);
      else fetch(api + '/tel', {method:'POST', body:t, keepalive:true, mode:'no-cors'}).catch(function(){});
    }catch(e){}
  }
  window.telAdv = function(bron){ stuur('a', bron); };
  if(document.prerendering) document.addEventListener('prerenderingchange', function(){ stuur('v'); }, {once:true}); else stuur('v');
})();
