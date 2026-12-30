// Only the verified Auth user ID enters the service-only ownership query.
async function deleteOwnedStorage({userId, rest, requestJson, baseUrl, serviceKey}) {
  for (let pass=0; pass<20; pass++) {
    const rows=await rest('rpc/account_deletion_owned_storage', {method:'POST',body:{p_user_id:userId},timeoutMs:5000});
    if(!Array.isArray(rows))throw Error('Storage ownership could not be verified.');
    if(rows.length===0)return;
    const groups=new Map();
    for(const row of rows){
      if(typeof row.bucket_id!=='string'||!row.bucket_id||typeof row.name!=='string'||!row.name)throw Error('Invalid storage ownership result.');
      if(!groups.has(row.bucket_id))groups.set(row.bucket_id,[]);
      groups.get(row.bucket_id).push(row.name);
    }
    for(const [bucket,paths] of groups){
      await requestJson(`${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}`,{
        method:'DELETE',headers:{apikey:serviceKey,Authorization:`Bearer ${serviceKey}`,'Content-Type':'application/json'},
        body:JSON.stringify({prefixes:paths}),signal:AbortSignal.timeout(10000)
      });
    }
  }
  throw Error('File cleanup is not complete. Retry deletion or contact support.');
}
module.exports={deleteOwnedStorage};
