import test from 'node:test';
import assert from 'node:assert/strict';
import { describe, percentile, probeAnte, GAMES } from '../tools/audit-gates-matrix.mjs';
import { engine21Spin, mulberry32 } from '../lib/engine21.js';
import { bonus21Options } from '../lib/bonus21.js';
import { GATES_FREQUENCIES, gatesOrbChance } from '../lib/gates-frequencies21.js';

test('audit statistics distinguish mean, median, loss and return per purchase cost', () => {
  const r=describe([0,20,40,100,340],100);
  assert.equal(r.meanAwardX,100);
  assert.equal(r.medianAwardX,40);
  assert.equal(r.returnPerCost,1);
  assert.equal(r.lossRate,.6);
  assert.equal(r.breakEvenRate,.2);
  assert.equal(r.profitRate,.2);
  assert.equal(r.zeroRate,.2);
  assert.equal(r.awardBandsBaseStakeX['[100,500)x'],2);
  assert.equal(percentile([], .5),null);
  assert.equal(percentile([10,20], .5),15);
  assert.deepEqual(describe([7],1).normalApprox95Return,[7,7]);
  assert.throws(()=>describe([-1]));
  assert.throws(()=>describe([]));
});

test('all three actual ante bridges preserve the base stake and propagate the API flag', async () => {
  for(const game of GAMES){
    const p=await probeAnte(game);
    assert.equal(p.valid,true);
    assert.equal(p.request.bet,game==='08-gates-super-scatter'?3:2.5);
    assert.equal(p.antePropagated,true);
    assert.equal(p.apiSupportsAnte,true);
    assert.equal(p.actualMathStake,2);
  }
});

test('audit light mode matches production full cycles, including RNG advancement', () => {
  for(const game of GAMES){
    const cases=[{cost:1},{cost:100,bought:true}];
    if(game==='08-gates-super-scatter')cases.push({cost:500,bought:true,purchaseType:1},{cost:1.5,ante:true});
    else cases.push({cost:1.25,ante:true});
    for(const spec of cases){
      const {stake,options}=bonus21Options(game,spec.cost,!!spec.bought,spec.purchaseType??0,!!spec.ante);
      const fullRng=mulberry32(314159),lightRng=mulberry32(314159);
      for(let i=0;i<120;i++){
        const full=engine21Spin(game,fullRng,stake,options);
        const light=engine21Spin(game,lightRng,stake,{...options,light:true});
        for(const key of ['baseWin','featureWin','totalWin','maxWinReached','fs'])assert.deepEqual(light[key],full[key],`${game} ${key}`);
      }
      assert.equal(lightRng(),fullRng());
    }
  }
});

test('fixed purchase frequencies are isolated from natural FS, base play and account data', () => {
  assert.ok(Object.isFrozen(GATES_FREQUENCIES));
  assert.ok(Object.isFrozen(GATES_FREQUENCIES.purchaseFreeOrb));
  for(const game of GAMES){
    assert.equal(gatesOrbChance(game,{}),.004);
    assert.equal(gatesOrbChance(game,{forceFs:true,purchaseType:0}),.004);
    assert.equal(gatesOrbChance(game,{forceFs:true,purchaseType:1}),.004);
    assert.equal(gatesOrbChance(game,{free:true}),.002);
    assert.equal(gatesOrbChance(game,{free:true,ante:true}),.002);
    const chance=gatesOrbChance(game,{free:true,purchaseType:0});
    assert.ok(chance>0&&chance<.002);
    assert.equal(gatesOrbChance(game,{free:true,purchaseType:0,balance:0,targetRtp:200}),chance);
    assert.equal(gatesOrbChance(game,{free:true,purchaseType:0,balance:1e9,targetRtp:1}),chance);
  }
  const chance=gatesOrbChance('08-gates-super-scatter',{free:true,purchaseType:1});
  assert.ok(chance>.003&&chance<.005);
});

test('Super 500x return smoke guard catches the former roughly 40% purchase model', () => {
  let total=0,losses=0,profits=0;
  const count=4000;
  for(const seed of [606060,707070]){
    const rng=mulberry32(seed);
    for(let i=0;i<count/2;i++){
      const r=engine21Spin('08-gates-super-scatter',rng,1,{forceFs:true,purchaseType:1,light:true});
      assert.equal(r.fs.awarded,15);
      assert.ok(r.totalWin>=0&&r.totalWin<=50000);
      total+=r.totalWin;
      if(r.totalWin<500)losses++;else if(r.totalWin>500)profits++;
    }
  }
  const measured=total/(count*500);
  // A broad deterministic regression guard, NOT a certificate of exact RTP.
  assert.ok(measured>.75&&measured<1.2,`500x purchase return smoke: ${measured}`);
  assert.ok(losses>0&&profits>0,'never force all purchases to lose or pay back');
});
