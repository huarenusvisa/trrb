import { readFileSync } from 'node:fs';
import { sign } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

const [version, buildNumber, mode] = process.argv.slice(2);
const { ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH } = process.env;
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
async function get(path) {
  const now = Math.floor(Date.now() / 1000);
  const payload = encode({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' }) + '.' +
    encode({ iss: ASC_ISSUER_ID, iat: now, exp: now + 300, aud: 'appstoreconnect-v1' });
  const signature = sign('sha256', Buffer.from(payload), {
    key: readFileSync(ASC_KEY_PATH), dsaEncoding: 'ieee-p1363'
  }).toString('base64url');
  const res = await fetch('https://api.appstoreconnect.apple.com/v1/' + path, {
    headers: { Authorization: 'Bearer ' + payload + '.' + signature }
  });
  if (!res.ok) throw Error('App Store Connect status check failed: HTTP ' + res.status);
  return res.json();
}
const submitted = new Set(['WAITING_FOR_REVIEW','IN_REVIEW','PENDING_DEVELOPER_RELEASE','PENDING_APPLE_RELEASE','READY_FOR_SALE','READY_FOR_DISTRIBUTION','PROCESSING_FOR_APP_STORE','PROCESSING_FOR_DISTRIBUTION']);
for (let attempt = 0; ; attempt++) {
  const query = new URLSearchParams({ 'filter[platform]':'IOS', 'filter[versionString]':version, include:'build' });
  const result = await get('apps/6744951884/appStoreVersions?' + query);
  const row = result.data[0];
  const id = row?.relationships.build.data?.id;
  const build = result.included?.find(b => b.type === 'builds' && b.id === id)?.attributes.version;
  const state = row?.attributes.appStoreState ?? row?.attributes.appVersionState;
  if (submitted.has(state)) {
    if (String(build) !== buildNumber) throw Error('Apple has a different build under review for this version');
    console.log('APPLE_CONFIRMED version=' + version + ' build=' + build + ' state=' + state);
    break;
  }
  if (mode === 'check') { console.log('Apple state: ' + (state ?? 'version not created')); break; }
  if (attempt >= 19) throw Error('Apple has not confirmed submission: ' + state);
  await delay(15000);
}
