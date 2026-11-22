import test from 'node:test';
import assert from 'node:assert/strict';
import {AVATAR_OPTIONS, normalizeAvatar, saveAvatar, loadAvatar, AVATAR_STORAGE_KEY} from '../dist/avatar.js';
import {avatarParts, avatarPalette} from '../dist/avatar-model.js';
import {sculptProfile, SCULPT_OVERRIDES, REVIEWED_BUSTS, ATTIRES} from '../dist/bust-sculpt.js';
import {CATALOG} from '../dist/catalog.js';
import {validateSignIn, validateSignUp, validateEmail} from '../dist/forms.js';

test('personagem tem corpo completo, cabelo, roupa, calçado e acessório', () => {
  const parts = avatarParts({hairStyle: 'braids', outfit: 'jumpsuit', shoes: 'boot', accessory: 'backpack'});
  for (const p of ['cabeça', 'tronco', 'braço esquerdo', 'perna direita', 'pé esquerdo', 'cabelo:braids', 'roupa:jumpsuit', 'calçado:boot', 'acessório:backpack']) assert.ok(parts.includes(p), p);
  assert.ok(!avatarParts({hairStyle: 'bald'}).some(p => p.startsWith('cabelo')));
  assert.ok(AVATAR_OPTIONS.outfits.length >= 6 && AVATAR_OPTIONS.hairStyles.length >= 8 && AVATAR_OPTIONS.accessories.length >= 6);
  const a = avatarPalette({outfit: 'dress', skinTone: 'deep'}), b = avatarPalette({outfit: 'blazer', outfitColor: 'cream'});
  assert.equal(a.bottoms, AVATAR_OPTIONS.skinTones.find(s => s.id === 'deep').color);
  assert.notEqual(b.trim, b.outfit);
});

test('aparência do convidado persiste localmente e valores inválidos são corrigidos', () => {
  const mem = new Map();
  globalThis.localStorage = {getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k)};
  saveAvatar({displayName: '  Ana  ', hairStyle: 'afro', outfit: 'coat', accessory: 'headphones', skinTone: 'nope'});
  assert.ok(mem.has(AVATAR_STORAGE_KEY));
  const back = loadAvatar();
  assert.equal(back.displayName, 'Ana'); assert.equal(back.hairStyle, 'afro'); assert.equal(back.accessory, 'headphones'); assert.equal(back.skinTone, 'medium');
  mem.set(AVATAR_STORAGE_KEY, '{quebrado');
  assert.equal(loadAvatar().displayName, 'Visitante');
  delete globalThis.localStorage;
  assert.deepEqual(normalizeAvatar(null), normalizeAvatar({}));
});

test('bustos v2: 36 perfis distintos, piloto revisado e trajes válidos', () => {
  const profiles = CATALOG.map(sculptProfile);
  assert.equal(profiles.length, 36);
  assert.deepEqual(REVIEWED_BUSTS, ['deodoro', 'floriano']);
  for (const p of profiles) {
    assert.ok(ATTIRES.includes(p.attire), p.id);
    assert.equal(p.reviewed, REVIEWED_BUSTS.includes(p.id));
    for (const k of ['width', 'height', 'depth', 'nose', 'brow', 'ears', 'neck']) assert.ok(Number.isFinite(p[k]) && p[k] > 0, p.id + ' ' + k);
  }
  const looks = new Set(profiles.map(p => [p.face, p.hair, p.beard, p.moustache, p.glasses, p.attire].join('|')));
  assert.ok(looks.size >= 28, 'evita a mesma cabeça repetida: ' + looks.size);
  assert.equal(new Set(profiles.map(p => p.width.toFixed(4) + p.height.toFixed(4))).size, 36);
  const d = sculptProfile(CATALOG.find(p => p.id === 'deodoro')), f = sculptProfile(CATALOG.find(p => p.id === 'floriano'));
  assert.equal(d.beard, 'full'); assert.equal(d.attire, 'uniform'); assert.equal(f.moustache, 'walrus'); assert.equal(f.beard, null);
  assert.ok(Object.keys(SCULPT_OVERRIDES).every(id => CATALOG.some(p => p.id === id)));
});

test('formulários de conta validam com mensagens compreensíveis', () => {
  assert.deepEqual(validateSignIn({email: 'a@b.com', password: 'x'}), {});
  assert.ok(validateSignIn({email: 'sem-arroba', password: ''}).email);
  assert.ok(validateSignIn({email: 'a@b.com', password: ''}).password);
  const e = validateSignUp({name: ' ', email: 'x@y', password: '123'});
  assert.deepEqual(Object.keys(e).sort(), ['email', 'name', 'password']);
  assert.match(e.password, /6 caracteres/);
  assert.equal(validateEmail('pessoa@exemplo.org'), null);
});
