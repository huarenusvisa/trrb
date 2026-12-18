import test from 'node:test';
import assert from 'node:assert/strict';
import {incidentTransition} from './incident-state.mjs';
test('one notification per distinct incident, reordered repeats stay visible without notifying',()=>{
 const first=incidentTransition(null,['deployment failed','hot worker HTTP 401']);
 assert.equal(first.notify,true);
 const repeat=incidentTransition(first.state,['hot worker HTTP 401','deployment failed','deployment failed']);
 assert.equal(repeat.notify,false);assert.equal(repeat.state.open,true);
 assert.deepEqual(repeat.state.problems,first.state.problems);
 const changed=incidentTransition(repeat.state,['deployment failed']);assert.equal(changed.notify,true);
 const recovered=incidentTransition(changed.state,[]);assert.equal(recovered.notify,false);assert.equal(recovered.recovered,true);
 assert.equal(incidentTransition(recovered.state,[]).changed,false);
 assert.equal(incidentTransition(recovered.state,['deployment failed']).notify,true);
});
