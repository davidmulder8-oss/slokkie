// Maakt de sleutels voor de pushmeldingen van het Koninklijk Bevel. Eén keer draaien.
// - zet de openbare sleutel in index.html (VAPID_PUB)
// - zet beide sleutels als geheim in de Cloudflare Worker (VAPID_PUB en VAPID_KEY)
// De geheime sleutel komt nergens in de code en wordt niet getoond.
// Draaien vanuit de map Slokkie:  node tools/push-sleutels.mjs
import {webcrypto as wc} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';

const b64u = b => Buffer.from(b).toString('base64url');
const k = await wc.subtle.generateKey({name:'ECDSA', namedCurve:'P-256'}, true, ['sign', 'verify']);
const jwk = await wc.subtle.exportKey('jwk', k.privateKey);
const pub = b64u(Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]));

const zet = (naam, waarde) => {
  const r = spawnSync('npx', ['wrangler', 'secret', 'put', naam], {cwd:'server', input:waarde, stdio:['pipe', 'inherit', 'inherit'], shell:true});
  if(r.status !== 0){ console.error(`\nHet zetten van ${naam} lukte niet. Ben je ingelogd bij Cloudflare? Probeer: npx wrangler login`); process.exit(1); }
};
zet('VAPID_PUB', pub);
zet('VAPID_KEY', jwk.d);

const f = 'index.html', s = readFileSync(f, 'utf8');
const n = s.replace(/const VAPID_PUB = '[^']*';/, `const VAPID_PUB = '${pub}';`);
if(n === s){ console.error('VAPID_PUB niet gevonden in index.html'); process.exit(1); }
writeFileSync(f, n);
console.log('\nKlaar. De sleutels staan in Cloudflare en de openbare sleutel staat in index.html.');
