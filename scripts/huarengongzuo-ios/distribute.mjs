// Distribute only an already uploaded independent 华人工作 build to its existing internal group.
import fs from 'node:fs';
import crypto from 'node:crypto';
const APP='6843123249', BUNDLE='com.huarengongzuo.ios', ISSUER='8447d05f-b28c-4c69-95c4-9cfc13763c78';
const GROUP='08bcfd4a-9a98-4cc9-9986-4b4c68dffc49';
const number=process.env.HUAREN_BUILD_NUMBER;
const expectedVersion=fs.readFileSync('apps/huarengongzuo-ios/project.yml','utf8').match(/^\s*MARKETING_VERSION:\s*([0-9]+\.[0-9]+\.[0-9]+)\s*$/m)?.[1];
if(!expectedVersion)throw Error('A valid project marketing version is required.');
if(!/^\d+$/.test(number||''))throw Error('A numeric existing build is required.');
if(process.env.ASC_ISSUER_ID!==ISSUER)throw Error('Unexpected Apple issuer.');
const privateKey=fs.readFileSync(process.env.ASC_KEY_PATH,'utf8');
function token(){const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url'),now=Math.floor(Date.now()/1000);const raw=`${b64({alg:'ES256',kid:process.env.ASC_KEY_ID,typ:'JWT'})}.${b64({iss:ISSUER,iat:now,exp:now+300,aud:'appstoreconnect-v1'})}`;return `${raw}.${crypto.sign('sha256',Buffer.from(raw),{key:privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url')}`;}
async function apple(resource,method='GET',body){const r=await fetch('https://api.appstoreconnect.apple.com/v1/'+resource,{method,headers:{Authorization:`Bearer ${token()}`,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(30000)});const text=await r.text();const p=text?JSON.parse(text):{};if(!r.ok)throw Error(`Apple ${r.status}: ${p.errors?.map(x=>x.code+': '+(x.detail||x.title)).join('; ')||'request failed'}`);return p;}
const app=(await apple(`apps/${APP}`)).data;
if(app.attributes.bundleId!==BUNDLE||app.attributes.name!=='华人工作')throw Error('App identity mismatch.');
const group=(await apple(`betaGroups/${GROUP}?include=app`)).data;
if(group.relationships.app.data.id!==APP||!group.attributes.isInternalGroup)throw Error('Only the existing app internal group may be used.');
let build;
for(let i=0;i<60;i++){
 const p=await apple(`builds?filter[app]=${APP}&filter[version]=${number}&include=preReleaseVersion&limit=10`);
 const b=p.data.find(x=>x.attributes.version===number);
 if(b?.attributes.processingState==='FAILED'||b?.attributes.processingState==='INVALID')throw Error('Apple processing failed.');
 if(b?.attributes.processingState==='VALID'){
  const version=p.included?.find(x=>x.type==='preReleaseVersions'&&x.id===b.relationships.preReleaseVersion.data.id);
  if(version?.attributes.version!==expectedVersion||b.attributes.expired)throw Error('Unexpected app version or expired build.');
  build=b;break;
 }
 console.log(`Waiting for Apple processing of build ${number} (${i+1}/60).`);
 await new Promise(r=>setTimeout(r,10000));
}
if(!build)throw Error('Apple processing did not complete within ten minutes.');
if(build.attributes.usesNonExemptEncryption==null){const plist=fs.readFileSync('apps/huarengongzuo-ios/Info.plist','utf8');if(!/<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\s*\/>/.test(plist))throw Error('Encryption declaration needs review.');await apple(`builds/${build.id}`,'PATCH',{data:{type:'builds',id:build.id,attributes:{usesNonExemptEncryption:false}}});}
const before=await apple(`betaGroups/${GROUP}/relationships/builds?limit=200`);
if(!before.data.some(x=>x.id===build.id))await apple(`betaGroups/${GROUP}/relationships/builds`,'POST',{data:[{type:'builds',id:build.id}]});
let state;
for(let i=0;i<30;i++){
 const members=await apple(`betaGroups/${GROUP}/relationships/builds?limit=200`);
 const detail=(await apple(`builds/${build.id}/buildBetaDetail`)).data;
 state=detail.attributes.internalBuildState;
 if(members.data.some(x=>x.id===build.id)&&state==='IN_BETA_TESTING')break;
 if(i===29)throw Error(`Group association not ready for testing (${state}).`);
 await new Promise(r=>setTimeout(r,10000));
}
const evidence={app:APP,name:'华人工作',bundleIdentifier:BUNDLE,version:expectedVersion,build:number,buildId:build.id,group:GROUP,internalBuildState:state,verifiedAt:new Date().toISOString()};
fs.mkdirSync('ios-distribution-evidence',{recursive:true});fs.writeFileSync('ios-distribution-evidence/testing.json',JSON.stringify(evidence,null,2));
console.log(JSON.stringify(evidence));
