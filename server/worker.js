/* Slokkie accounts: e-mailadres bij een account en "wachtwoord vergeten" met een resetlink.
   Draait als Cloudflare Worker met een KV-namespace ACC en een geheim BREVO_KEY.
   Opslag in KV:
     u:<naam in kleine letters>  {email, ck, upd}   ck = de accountsleutel (hex) uit naam + wachtwoord
     m:<e-mail in kleine letters> <naam in kleine letters>
     t:<token>                    <naam in kleine letters>   (1 uur geldig)
     w:<naam>                     wachttijd tussen twee resetmails */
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
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));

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

export default {
  async fetch(req, env){
    const origin = req.headers.get('origin') || '';
    const cors = {'access-control-allow-origin':ORIGINS.includes(origin) ? origin : SITE, 'access-control-allow-methods':'POST, OPTIONS', 'access-control-allow-headers':'content-type', vary:'origin'};
    if(req.method === 'OPTIONS') return new Response(null, {headers:cors});
    if(req.method !== 'POST') return json({ok:true, app:'slokkie-acc'}, 200, cors);
    let b; try{ b = await req.json(); }catch(e){ return json({err:'bad'}, 400, cors); }
    const path = new URL(req.url).pathname;

    // e-mailadres opslaan of wijzigen. Alleen wie de accountsleutel heeft, mag het record aanpassen
    if(path === '/register'){
      const n = low(b.name), m = low(b.email), ck = String(b.ck || '');
      if(!okName(n) || !okMail(m) || !okCk(ck)) return json({err:'Vul een geldig e-mailadres in.'}, 400, cors);
      const cur = await env.ACC.get('u:' + n, 'json');
      if(cur && !same(cur.ck, ck)) return json({err:'Deze naam is al in gebruik. Kies een andere naam.', taken:true}, 409, cors);
      const other = await env.ACC.get('m:' + m);
      if(other && other !== n) return json({err:'Dit e-mailadres hoort al bij een ander account.'}, 409, cors);
      if(cur && cur.email && cur.email !== m) await env.ACC.delete('m:' + cur.email);
      await env.ACC.put('u:' + n, JSON.stringify({email:m, ck, nm:String(b.name).trim().slice(0, 16), upd:Date.now()}));
      await env.ACC.put('m:' + m, n);
      return json({ok:true}, 200, cors);
    }

    // bestaat deze naam al met een e-mailadres? (bij account maken)
    if(path === '/check'){
      const n = low(b.name); if(!okName(n)) return json({err:'bad'}, 400, cors);
      const cur = await env.ACC.get('u:' + n, 'json');
      return json({taken:!!cur, mine:!!(cur && okCk(String(b.ck || '')) && same(cur.ck, String(b.ck)))}, 200, cors);
    }

    // wachtwoord vergeten: altijd hetzelfde antwoord, zodat niemand kan zien welke accounts bestaan
    if(path === '/forgot'){
      const q = low(b.who);
      const n = q.includes('@') ? await env.ACC.get('m:' + q) : q;
      const cur = n && okName(n) ? await env.ACC.get('u:' + n, 'json') : null;
      if(cur && cur.email && !(await env.ACC.get('w:' + n))){
        const t = token();
        await env.ACC.put('t:' + t, n, {expirationTtl:3600});
        await env.ACC.put('w:' + n, '1', {expirationTtl:120});
        await mail(env, cur.email, cur.nm || n, SITE + '/?reset=' + t);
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
      await env.ACC.put('u:' + n, JSON.stringify({email:cur.email, ck, nm:cur.nm, upd:Date.now()}));
      return json({ok:true, name:cur.nm || n, old:cur.ck}, 200, cors);
    }
    return json({err:'onbekend'}, 404, cors);
  }
};
