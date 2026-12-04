// Scope all Apple writes to the independently registered 华人工作 app.
// Existing team keys/certificates are reused; never revoke or alter other apps' assets.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const TEAM = 'ZJ2LNXPXH3';
const ISSUER = '8447d05f-b28c-4c69-95c4-9cfc13763c78';
const BUNDLE = 'com.huarengongzuo.ios';
const APP = '6843123249';
if (process.env.ASC_ISSUER_ID !== ISSUER) throw new Error('Unexpected Apple developer issuer.');
const privateKey = fs.readFileSync(process.env.ASC_KEY_PATH, 'utf8');
const root = path.join(process.env.RUNNER_TEMP, 'huaren-jobs-signing');
fs.mkdirSync(root, { recursive: true, mode: 0o700 });
const writeSecret = (name, value) => {
  const file = path.join(root, name); fs.writeFileSync(file, value, { mode: 0o600 }); return file;
};
function jwt() {
  const b64 = x => Buffer.from(JSON.stringify(x)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64({alg:'ES256',kid:process.env.ASC_KEY_ID,typ:'JWT'})}.${b64({iss:ISSUER,iat:now,exp:now+300,aud:'appstoreconnect-v1'})}`;
  return `${unsigned}.${crypto.sign('sha256', Buffer.from(unsigned), {key:privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url')}`;
}
async function apple(resource, options = {}) {
  const response = await fetch(`https://api.appstoreconnect.apple.com/v1/${resource}`, {
    ...options, headers: { Authorization: `Bearer ${jwt()}`, 'Content-Type':'application/json' },
  });
  const payload = await response.json();
  if (!response.ok) {
    const safe = payload.errors?.map(e => `${e.code}: ${e.detail ?? e.title}`).join('; ');
    throw new Error(`Apple request failed (HTTP ${response.status}): ${safe || resource}`);
  }
  return payload;
}
const app = (await apple(`apps/${APP}`)).data;
if (app?.attributes?.bundleId !== BUNDLE || app?.attributes?.name !== '华人工作') throw new Error('The Apple app record does not match 华人工作.');
const bundle = (await apple(`bundleIds?filter[identifier]=${BUNDLE}&limit=2`)).data;
if (bundle.length !== 1 || bundle[0].attributes.seedId !== TEAM) throw new Error('Registered bundle ID or team mismatch.');

// Read an existing valid team distribution certificate from the user's EAS project.
const query = `query HuarenJobsSigningSource($appId: String!) {
  app { byId(appId: $appId) { iosAppCredentials {
    appleAppIdentifier { bundleIdentifier }
    appleTeam { appleTeamIdentifier }
    iosAppBuildCredentialsList {
      iosDistributionType
      distributionCertificate { certificateP12 certificatePassword serialNumber developerPortalIdentifier validityNotAfter appleTeam { appleTeamIdentifier } }
    }
  } } }
}`;
const response = await fetch('https://api.expo.dev/graphql', {
  method:'POST', headers:{Authorization:`Bearer ${process.env.EXPO_TOKEN}`,'Content-Type':'application/json'},
  body:JSON.stringify({query,variables:{appId:'cc29573d-d20c-4c3b-a7d6-1bc74838127a'}}),
});
const payload = await response.json();
if (!response.ok || payload.errors) throw new Error('Could not read existing team distribution credentials from EAS.');
const certs = payload.data?.app?.byId?.iosAppCredentials
  ?.filter(row => row.appleAppIdentifier?.bundleIdentifier === 'com.tangrenribao.iosapp' && (!row.appleTeam || row.appleTeam.appleTeamIdentifier === TEAM))
  .flatMap(row => row.iosAppBuildCredentialsList)
  .filter(row => row.iosDistributionType === 'APP_STORE')
  .map(row => row.distributionCertificate)
  .filter(c => c?.certificateP12 && c.appleTeam?.appleTeamIdentifier === TEAM && Date.parse(c.validityNotAfter) > Date.now()+86400000) ?? [];
if (!certs.length) {
  const inventory = (payload.data?.app?.byId?.iosAppCredentials ?? []).map(row => ({
    bundle: row.appleAppIdentifier?.bundleIdentifier, team: row.appleTeam?.appleTeamIdentifier,
    builds: (row.iosAppBuildCredentialsList ?? []).map(b => ({type:b.iosDistributionType, hasCertificate:!!b.distributionCertificate, hasP12:!!b.distributionCertificate?.certificateP12, team:b.distributionCertificate?.appleTeam?.appleTeamIdentifier, expires:b.distributionCertificate?.validityNotAfter}))
  }));
  console.log('Non-secret signing inventory:', JSON.stringify(inventory));
  throw new Error('No reusable, valid App Store distribution certificate is available.');
}
const certificate = certs.sort((a,b) => Date.parse(b.validityNotAfter)-Date.parse(a.validityNotAfter))[0];
const listed = certificate.developerPortalIdentifier
  ? [(await apple(`certificates/${certificate.developerPortalIdentifier}`)).data]
  : (await apple('certificates?limit=200')).data;
const normalizedSerial = value => String(value).replace(/^0+/, '').toUpperCase();
const cert = listed.find(c => normalizedSerial(c.attributes.serialNumber) === normalizedSerial(certificate.serialNumber));
if (!cert || !['DISTRIBUTION','IOS_DISTRIBUTION'].includes(cert.attributes.certificateType)) throw new Error('Existing certificate is not a usable iOS distribution certificate.');
const certObject = new crypto.X509Certificate(Buffer.from(cert.attributes.certificateContent, 'base64'));
if (!certObject.subject.includes(TEAM)) throw new Error('Distribution certificate subject does not match the developer team.');
const signingIdentity = certObject.fingerprint.replaceAll(':','');
const p12 = writeSecret('distribution.p12', Buffer.from(certificate.certificateP12,'base64'));
const keychainPassword = crypto.randomBytes(32).toString('hex');
const keychain = path.join(root,'signing.keychain-db');
// execFileSync never prints expanded command arguments, passwords or key data.
const security = args => {
  try { return execFileSync('security', args, {stdio:['ignore','pipe','pipe']}); }
  catch { throw new Error(`Apple keychain operation failed: ${args[0]}. Secret command arguments are intentionally omitted.`); }
};
writeSecret('keychain-password',keychainPassword);
security(['create-keychain','-p',keychainPassword,keychain]);
security(['set-keychain-settings','-lut','21600',keychain]);
security(['unlock-keychain','-p',keychainPassword,keychain]);
security(['import',p12,'-k',keychain,'-P',certificate.certificatePassword || '', '-T','/usr/bin/codesign','-T','/usr/bin/security']);
security(['set-key-partition-list','-S','apple-tool:,apple:,codesign:','-s','-k',keychainPassword,keychain]);
const previous = security(['list-keychains','-d','user']).toString().match(/"([^"]+)"/g)?.map(s=>s.slice(1,-1)) ?? [];
writeSecret('previous-keychains.json',JSON.stringify(previous));
security(['list-keychains','-d','user','-s',keychain,...previous]);

const name = `Huaren Jobs App Store ${process.env.GITHUB_RUN_ID}`;
const existing = (await apple(`profiles?filter[name]=${encodeURIComponent(name)}&limit=10`)).data;
let profile = existing.find(p => p.attributes.profileState === 'ACTIVE' && p.attributes.profileType === 'IOS_APP_STORE');
if (!profile) profile = (await apple('profiles',{method:'POST',body:JSON.stringify({data:{type:'profiles',attributes:{name,profileType:'IOS_APP_STORE'},relationships:{bundleId:{data:{type:'bundleIds',id:bundle[0].id}},certificates:{data:[{type:'certificates',id:cert.id}]}}}})})).data;
const profileFile = writeSecret('HuarenJobs.mobileprovision', Buffer.from(profile.attributes.profileContent,'base64'));
const decoded = execFileSync('security',['cms','-D','-i',profileFile]);
const plist = writeSecret('profile.plist',decoded);
const readPlist = key => execFileSync('/usr/libexec/PlistBuddy',['-c',`Print :${key}`,plist],{encoding:'utf8'}).trim();
if (readPlist('Entitlements:application-identifier') !== `${TEAM}.${BUNDLE}` || readPlist('TeamIdentifier:0') !== TEAM) throw new Error('Provisioning profile does not match the independent app.');
const uuid = readPlist('UUID');
for (const relative of ['Library/MobileDevice/Provisioning Profiles','Library/Developer/Xcode/UserData/Provisioning Profiles']) {
  const folder = path.join(process.env.HOME,relative); fs.mkdirSync(folder,{recursive:true}); fs.copyFileSync(profileFile,path.join(folder,`${uuid}.mobileprovision`));
}
const options = `<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>method</key><string>app-store-connect</string><key>teamID</key><string>${TEAM}</string><key>signingStyle</key><string>manual</string><key>signingCertificate</key><string>${signingIdentity}</string><key>provisioningProfiles</key><dict><key>${BUNDLE}</key><string>${uuid}</string></dict><key>manageAppVersionAndBuildNumber</key><false/><key>uploadSymbols</key><true/></dict></plist>`;
const exportOptions = writeSecret('ExportOptions.plist',options);
fs.appendFileSync(process.env.GITHUB_ENV,`HUAREN_KEYCHAIN=${keychain}\nHUAREN_PROFILE_UUID=${uuid}\nHUAREN_SIGNING_IDENTITY=${signingIdentity}\nHUAREN_EXPORT_OPTIONS=${exportOptions}\n`);
console.log(`Verified 华人工作 app ${APP}; existing team certificate imported; app-specific distribution profile prepared.`);
