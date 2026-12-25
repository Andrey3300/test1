import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEMO_HOUSE_EDGE,
  DEMO_MAX_CRASH,
  crashPointFromUniform,
  expectedGrossReturn,
  multiplierAt,
  probabilityToReach,
  sampleCrashPoint
} from '../games/23-aviator/demo-model.mjs';

test('Aviator teaching model maps uniform samples to the declared crash curve', () => {
  assert.equal(DEMO_HOUSE_EDGE, 0.03);
  assert.equal(crashPointFromUniform(0), 0.97);
  assert.equal(crashPointFromUniform(0.03), 1);
  assert.equal(crashPointFromUniform(0.5), 1.94);
  assert.ok(Math.abs(crashPointFromUniform(0.99) - 97) < 1e-10);
  assert.equal(crashPointFromUniform(0.9999999), DEMO_MAX_CRASH);
  assert.equal(sampleCrashPoint(() => 0.5), 1.94);
});

test('fixed-target survival odds and expected gross return match the stated 3% demo margin', () => {
  assert.equal(probabilityToReach(1), 0.97);
  assert.equal(probabilityToReach(2), 0.485);
  assert.equal(probabilityToReach(10), 0.097);
  assert.ok(Math.abs(probabilityToReach(50) - 0.0194) < 1e-12);
  assert.equal(expectedGrossReturn(10, 2), 9.7);
  assert.equal(expectedGrossReturn(25, 5), 24.25);

  for (const target of [1, 1.01, 2, 5, 50]) {
    assert.ok(Math.abs(expectedGrossReturn(7, target) - 7 * (1 - DEMO_HOUSE_EDGE)) < 1e-12);
  }
});

test('uniform midpoint samples reproduce the survival probability without random test flakiness', () => {
  const samples = 10000;
  let reached = 0;
  for (let i = 0; i < samples; i += 1) {
    const u = (i + 0.5) / samples;
    if (crashPointFromUniform(u) >= 2) reached += 1;
  }
  assert.equal(reached / samples, probabilityToReach(2));
});

test('multiplier presentation is monotone and model inputs are validated', () => {
  assert.equal(multiplierAt(-100), 1);
  assert.equal(multiplierAt(0), 1);
  assert.equal(multiplierAt(5000), Math.E);
  assert.throws(() => crashPointFromUniform(1), RangeError);
  assert.throws(() => probabilityToReach(0.9), RangeError);
  assert.throws(() => probabilityToReach(1001), RangeError);
  assert.throws(() => expectedGrossReturn(-1, 2), RangeError);
  assert.throws(() => sampleCrashPoint(3), TypeError);
});
