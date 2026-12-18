// Shared guarded transport for the Python social publisher. Never prints credentials.
import '../netlify/functions/_shared/paid-api-preload.cjs';
let input='';for await(const chunk of process.stdin){input+=chunk;if(input.length>1000000)throw Error('bounded AI input exceeded');}
try{
 const body=JSON.parse(input);
 const response=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:`Bearer ${process.env.OPENAI_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(40000)});
 const payload=await response.json();
 if(!response.ok)throw Error('AI HTTP '+response.status);
 process.stdout.write(JSON.stringify(payload));
}catch(error){console.error(error.code==='NEWS_BUDGET_DEFERRED'?error.message:'Guarded AI request failed');process.exitCode=1;}
