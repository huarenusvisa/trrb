import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const root=path.join(process.env.RUNNER_TEMP,'huaren-jobs-signing');
const previous=path.join(root,'previous-keychains.json');
if(fs.existsSync(previous)) {
  const list=JSON.parse(fs.readFileSync(previous,'utf8'));
  execFileSync('security',['list-keychains','-d','user','-s',...list],{stdio:'ignore'});
}
const keychain=path.join(root,'signing.keychain-db');
if(fs.existsSync(keychain)) {try{execFileSync('security',['delete-keychain',keychain],{stdio:'ignore'});}catch{}}
if(process.env.HUAREN_PROFILE_UUID) {
  for(const folder of ['Library/MobileDevice/Provisioning Profiles','Library/Developer/Xcode/UserData/Provisioning Profiles']) fs.rmSync(path.join(process.env.HOME,folder,`${process.env.HUAREN_PROFILE_UUID}.mobileprovision`),{force:true});
}
if(process.env.ASC_KEY_ID) fs.rmSync(path.join(process.env.HOME,'.appstoreconnect/private_keys',`AuthKey_${process.env.ASC_KEY_ID}.p8`),{force:true});
fs.rmSync(root,{recursive:true,force:true});
fs.rmSync(path.join(process.env.RUNNER_TEMP,'tang-mac-auth'),{recursive:true,force:true});
