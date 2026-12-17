import admin from './_shared/supabase-admin.js'

// Wake the same concurrency-controlled workflow only when its collection heartbeat is late.
export const config = { schedule: '8,18,28,38,48,58 * * * *' }
export default async function wake() {
  if ((globalThis.Netlify?.env?.get('CONTEXT') || process.env.CONTEXT) !== 'production') return
  const flags = await admin.rest('automation_controls',{query:{
    select:'control_key',control_key:'in.(global,china_hot)',enabled:'eq.true'
  },timeoutMs:5000})
  if (flags.length !== 2) return
  const recent = await admin.rest('automation_logs',{query:{
    select:'pipeline',pipeline:'in.(rolling-hot-collect,rolling-regular-collect)',
    run_at:'gte.'+new Date(Date.now()-12*60000).toISOString()
  },timeoutMs:5000})
  if (new Set(recent.map(x=>x.pipeline)).size===2) return
  const token=process.env.GITHUB_AUTOMATION_TOKEN || process.env.GH_AUTOMATION_TOKEN
  if(!token) throw Error('Missing newsroom dispatch credential')
  const res=await fetch('https://api.github.com/repos/huarenusvisa/trrb/actions/workflows/rolling-news.yml/dispatches',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
    headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'},
    body:JSON.stringify({ref:'main'})
  })
  if (!res.ok) throw Error('Newsroom dispatch HTTP '+res.status)
  console.info('Rolling newsroom dispatch accepted')
}
