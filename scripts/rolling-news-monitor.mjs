// Runs inside the existing operations gate; never collects or edits news itself.
// The job-scoped token is never persisted and only calls the existing workflow.
import {createWatchdog} from '../netlify/functions/rolling-news-watchdog.mjs';
const wake=createWatchdog({checkWindow:true,source:'github-operations-recovery',verifyIdle:process.env.NEWSROOM_VERIFY_IDLE==='true',getEnv:key=>key==='GITHUB_AUTOMATION_TOKEN'?process.env.GITHUB_TOKEN||'':''});
await wake(null,{deploy:{context:'production'}});
