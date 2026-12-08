const test = require('node:test');
const assert = require('node:assert/strict');
const { slotsFor,addMinutes,isInPeriod,toMinutes } = require('../src/utils/time');
test('30-minute booking creates adjacent slot starts',()=>{
  assert.deepEqual(slotsFor('19:00',90),['19:00:00','19:30:00','20:00:00']);
});
test('time addition wraps midnight',()=>assert.equal(addMinutes('23:30',30),'00:00:00'));
test('lights period includes its start and excludes its end',()=>{
  assert.equal(isInPeriod(toMinutes('18:00'),toMinutes('18:00'),toMinutes('00:00')),true);
  assert.equal(isInPeriod(toMinutes('00:00'),toMinutes('18:00'),toMinutes('00:00')),false);
});
test('overnight period wraps correctly',()=>{
  assert.equal(isInPeriod(30,22*60,6*60),true);
  assert.equal(isInPeriod(12*60,22*60,6*60),false);
});
test('pricing period changes at the configured 18:00 boundary',()=>{
  const dayStart=toMinutes('08:00');
  const lightsStart=toMinutes('18:00');
  const lightsEnd=toMinutes('00:00');
  const at1730=toMinutes('17:30');
  const at1800=toMinutes('18:00');
  assert.equal(isInPeriod(at1730,dayStart,lightsStart),true);
  assert.equal(isInPeriod(at1800,lightsStart,lightsEnd),true);
});
