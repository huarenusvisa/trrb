// GitHub OIDC tokens are short-lived. Renew during long CHRT reconciliations.
export function createChrtPoster({fetchImpl=fetch,clock=Date.now,environment=process.env}={}) {
  let token='',renewAt=0;
  async function renew() {
    const url=new URL(environment.ACTIONS_ID_TOKEN_REQUEST_URL);
    url.searchParams.set('audience','https://chinahumanrightstracker.org');
    const response=await fetchImpl(url,{headers:{Authorization:`Bearer ${environment.ACTIONS_ID_TOKEN_REQUEST_TOKEN}`},signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw new Error(`OIDC: ${response.status}`);
    const data=await response.json();
    if(!data.value)throw new Error('Missing OIDC identity');
    token=data.value;renewAt=clock()+180000;
  }
  return async function post(records) {
    if(!token||clock()>=renewAt)await renew();
    const send=()=>fetchImpl('https://chinahumanrightstracker.org/api/ingest/trrb',{
      method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
      body:JSON.stringify({records,syncMode:'upsert'}),signal:AbortSignal.timeout(45000),
    });
    let response=await send();
    if(response.status===401){await renew();response=await send();}
    return response;
  };
}
