import test from 'node:test';import assert from 'node:assert/strict';
import {BUST_PROFILES} from '../dist/busts.js';import {PRESIDENTS} from '../dist/content.js';
test('cada presidente tem um perfil de busto',()=>{for(const p of PRESIDENTS)assert.ok(BUST_PROFILES[p.id],p.id);});
test('os perfis distinguem barba, bigode, cabelo e proporções',()=>{assert.equal(BUST_PROFILES.deodoro.beard,true);assert.equal(BUST_PROFILES.sarney.moustache,true);assert.equal(BUST_PROFILES.castello.hair,'receding');assert.notEqual(BUST_PROFILES.jk.headWidth,BUST_PROFILES.vargas.headWidth);});
