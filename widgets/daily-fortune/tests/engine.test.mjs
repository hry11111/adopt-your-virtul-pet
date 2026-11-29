import test from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, normalize, drawForDay, readHistory, saveHistory, STORAGE_KEY, randomIndex } from '../src/engine.js';
import { FORTUNES } from '../src/content.js';
const record = date => ({...FORTUNES[0],date});
const storage = () => { const data = new Map(); return { getItem:key => data.get(key) ?? null, setItem:(key,value) => data.set(key,value) }; };
test('32 complete, unique fortunes with eight per grade',() => {
  assert.equal(FORTUNES.length,32); assert.equal(new Set(FORTUNES.map(f => f.id)).size,32);
  for (const grade of ['大吉','吉','小吉','平安']) assert.equal(FORTUNES.filter(f => f.grade === grade).length,8);
  assert.equal(normalize(FORTUNES.map((f,i) => ({...f,date:`2026-11-${String(i%28+1).padStart(2,'0')}`}))).length,28);
});
test('Shanghai date switches at UTC 16:00',() => {
  assert.equal(dayKey(new Date('2026-11-29T15:59:59Z')),'2026-11-29');
  assert.equal(dayKey(new Date('2026-11-29T16:00:00Z')),'2026-11-30');
  assert.equal(dayKey(new Date('2026-12-31T16:00:00Z')),'2027-01-01');
});
test('same-day draws do not call randomness or change result',() => {
  const first = drawForDay([],'2026-11-29',() => 3);
  const again = drawForDay(first.records,'2026-11-29',() => { throw Error('must not reroll'); });
  assert.equal(again.created,false); assert.deepEqual(again.record,first.record); assert.equal(again.records.length,1);
});
test('new day allows a new draw and retains previous one',() => {
  const result = drawForDay([record('2026-11-29')],'2026-11-30',() => 31);
  assert.equal(result.created,true); assert.equal(result.record.id,FORTUNES[31].id); assert.equal(result.records.length,2);
});
test('save then reload restores exact snapshot before animation',() => {
  const db = storage(); const result = drawForDay([],'2026-11-29',() => 15);
  assert.equal(saveHistory(db,result.records),true);
  assert.deepEqual(readHistory(db).records,result.records);
  assert.deepEqual(drawForDay(readHistory(db).records,'2026-11-29').record,result.record);
});
test('retains latest 30 unique draws sorted by date',() => {
  const rows = Array.from({length:40},(_,i) => record(dayKey(new Date(Date.UTC(2026,9,i+1)))));
  const result = normalize([...rows,rows[39]]);
  assert.equal(result.length,30); assert.equal(result[0].date,rows[39].date); assert.equal(result[29].date,rows[10].date);
});
test('stored snapshot wins a merge with in-memory record',() => {
  const a = record('2026-11-29'); const b = {...FORTUNES[8],date:a.date};
  assert.equal(normalize([a,b])[0].id,b.id);
});
test('blocked storage returns explicit error without throwing',() => {
  const db = {getItem(){throw Error('blocked');},setItem(){throw Error('quota');}};
  assert.deepEqual(readHistory(db),{records:[],error:true}); assert.equal(saveHistory(db,[record('2026-11-29')]),false);
  assert.equal(readHistory(null).error,true);
});
test('corrupt JSON and invalid schemas recover safely',() => {
  const db = storage(); db.setItem(STORAGE_KEY,'{'); assert.equal(readHistory(db).error,true);
  db.setItem(STORAGE_KEY,JSON.stringify({date:'bad'})); assert.deepEqual(readHistory(db),{records:[],error:true});
  db.setItem(STORAGE_KEY,JSON.stringify([record('2026-11-29'),{date:'bad'}]));
  assert.equal(readHistory(db).records.length,1); assert.equal(readHistory(db).error,true);
  assert.equal(normalize([{...record('2026-11-29'),hex:'url(evil)'}]).length,0);
});
test('all 32 indices can be drawn and snapshots contain all fields',() => {
  for(let i=0;i<32;i++) { const result=drawForDay([],'2026-11-29',() => i); assert.deepEqual(result.record,{...FORTUNES[i],date:'2026-11-29'}); }
});
test('secure random indices stay within pool bounds',() => {
  for(let i=0;i<1000;i++) { const value=randomIndex(32); assert.ok(Number.isInteger(value) && value>=0 && value<32); }
});
