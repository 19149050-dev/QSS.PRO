
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = file => readFile(new URL(file, import.meta.url),'utf8');
const mod = text => 'data:text/javascript;base64,' + Buffer.from(text).toString('base64');
const moduleUrl = mod((await read('./scopeGeometry.js'))
  .replace('./dinhHoaPlans',mod(await read('./dinhHoaPlans.js')))
  .replace('./g8Zones.json',mod('export default '+await read('./g8Zones.json')))
  .replace('./loggiaZones.json',mod('export default '+await read('./loggiaZones.json'))));
const {LIGHT_PRESETS,emptyScope,scopeZones} = await import(moduleUrl);

test('four wall presets and three ceiling presets use exactly the named geometry in G8/G9 and H9-H12',()=>{
  assert.deepEqual(Object.fromEntries(Object.entries(LIGHT_PRESETS).map(([mode,sets])=>
    [mode,Object.fromEntries(sets.map(({id,groups})=>[id,groups]))])),{
    tuong:{apartment:['rooms'],common:['hall','pkt','ctb'],loggia:['loggia'],outside:['outside']},
    tran:{apartment:['rooms'],common:['hall','wc','ctb'],loggia:['loggia']},
  });
  for(const block of ['G8','G9','H9','H10','H11','H12']) {
    for(const [mode,sets] of Object.entries(LIGHT_PRESETS)) {
      for(const {groups} of sets) {
        const scope={...emptyScope(block),mode,groups};
        const zones=scopeZones(block,scope);
        const visibleGroups=[...new Set(zones.map(z=>z.id.split('-')[0]))].sort();
        assert.deepEqual(visibleGroups,[...groups].sort(),block+' '+mode+' '+groups);
        const first=zones[0].id;
        assert.ok(!scopeZones(block,{...scope,skip:[first]}).some(z=>z.id===first));
      }
    }
  }
});
