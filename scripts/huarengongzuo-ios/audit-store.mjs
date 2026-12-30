// Read-only release preflight. Never print credentials or reviewer details.
import fs from 'node:fs';
import crypto from 'node:crypto';
const appId='6843123249', issuer='8447d05f-b28c-4c69-95c4-9cfc13763c78';
if(process.env.ASC_ISSUER_ID!==issuer)throw Error('Unexpected Apple issuer.');
const key=fs.readFileSync(process.env.ASC_KEY_PATH,'utf8');
const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
function token(){const now=Math.floor(Date.now()/1000),raw=`${b64({alg:'ES256',kid:process.env.ASC_KEY_ID,typ:'JWT'})}.${b64({iss:issuer,iat:now,exp:now+300,aud:'appstoreconnect-v1'})}`;return `${raw}.${crypto.sign('sha256',Buffer.from(raw),{key,dsaEncoding:'ieee-p1363'}).toString('base64url')}`;}
async function get(resource){
 const r=await fetch('https://api.appstoreconnect.apple.com/v1/'+resource,{method:'GET',headers:{Authorization:`Bearer ${token()}`},signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error(`Apple read-only audit failed: HTTP ${r.status}`);
 return r.json();
}
const app=(await get(`apps/${appId}`)).data;
if(app.attributes.bundleId!=='com.huarengongzuo.ios'||app.attributes.name!=='华人工作')throw Error('Independent app identity mismatch.');
const report={checkedAt:new Date().toISOString(),appId,name:app.attributes.name,bundle:app.attributes.bundleId,appInfo:[],versions:[],builds:[]};
for(const info of (await get(`apps/${appId}/appInfos?limit=10`)).data){
 const localizations=(await get(`appInfos/${info.id}/appInfoLocalizations?limit=50`)).data;
 report.appInfo.push({state:info.attributes.appStoreState,localizations:localizations.map(x=>({locale:x.attributes.locale,privacyPolicyUrl:x.attributes.privacyPolicyUrl}))});
}
for(const version of (await get(`apps/${appId}/appStoreVersions?limit=10`)).data){
 const localizations=(await get(`appStoreVersions/${version.id}/appStoreVersionLocalizations?limit=50`)).data;
 report.versions.push({version:version.attributes.versionString,state:version.attributes.appStoreState,platform:version.attributes.platform,localizations:localizations.map(x=>({locale:x.attributes.locale,supportUrl:x.attributes.supportUrl,marketingUrl:x.attributes.marketingUrl,hasDescription:!!x.attributes.description}))});
}
const builds=await get(`builds?filter[app]=${appId}&include=preReleaseVersion&sort=-uploadedDate&limit=10`);
report.builds=builds.data.map(x=>({build:x.attributes.version,processingState:x.attributes.processingState,expired:x.attributes.expired,uploadedDate:x.attributes.uploadedDate,version:builds.included?.find(v=>v.type==='preReleaseVersions'&&v.id===x.relationships.preReleaseVersion.data.id)?.attributes.version}));
const uploads=await get(`apps/${appId}/buildUploads?limit=10`);
report.buildUploads=uploads.data.map(x=>({id:x.id,version:x.attributes.cfBundleShortVersionString,build:x.attributes.cfBundleVersion,uploadedDate:x.attributes.uploadedDate,state:x.attributes.state}));
fs.mkdirSync('ios-store-audit',{recursive:true});
fs.writeFileSync('ios-store-audit/status.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
