/** Cena A-Frame do museu: sala ativa, estações, portas, escada, avatar e câmera.
 *
 * Apenas a sala atual é montada. A planta, colisão e caminhos vêm de world.js;
 * a pose da câmera vem de camera-rig.js; o teclado e o joystick, de input.js.
 * O avatar é uma entidade independente: a câmera nunca é filha dele.
 */
import {roomLayout, moveVisitor, findPath, nearestInteractable, safePosition, zoneAt, isWalkable, QUIZ_RADIUS, LEVEL_DROP, STAIR_CEILING, DOOR_HEIGHT, STAIR_STEPS, STAIR_RUN, PEDESTAL_RADIUS} from './world.js';
import {cameraPose, moveDirection, headingFor, turnToward, clampZoom, clampPitch, nextMode, CAMERA_MODES, DEFAULT_ZOOM, DEFAULT_PITCH, FOV} from './camera-rig.js';
import {InputState, isTypingTarget, stepVelocity, interactionKeyAction, createInteractionLock, WALK_SPEED, TURN_SPEED} from './input.js';
import {buildAvatar} from './avatar-model.js';
import {createSculptedBust, prepareBusts, retainBusts, REVIEWED_BUSTS} from './bust-sculpt.js';
import {registerBustReferenceComponent} from './bustos-referencias/bustos.js';
import {registerBustComponent} from './busts.js';
import {periodByRoom, currencyById, transitionText} from './history-data.js';
import {buildGuideModel} from './guide-model.js';
import {guideByRoom} from './guides.js';
import {buildObjectModel} from './object-model.js';
import {objectById, OBJECT_KINDS, OBJECT_REACH} from './objects.js';
import {buildHeldModel} from './held-models.js';
import {HOLD_SHAPES} from './collectibles.js';
import {stowTarget, actionDuration, STOW_TARGETS} from './held-pose.js';

const INK = '#193f36', PAPER = '#f3eee0', BRASS = '#b08d57', STONE = '#e6dcc6';
const ROOM_NAMES = ['República da Espada', 'República Oligárquica', 'Era Vargas e transição', 'República de 1946', 'Ditadura militar', 'Nova República'];
const ROOM_YEARS = ['1889–1894', '1894–1930', '1930–1946', '1946–1964', '1964–1985', '1985–atualidade'];
/** Identificação textual de uma sala: número, numeral romano, nome e período (não depende só de cor). */
const roomTag = id => 'SALA ' + String(id).padStart(2, '0') + ' · ' + (periodByRoom(id)?.numeral || '');
// Identidade de cada era sobre a mesma base (verde, pedra creme, latão).
export const ERA_STYLES = {
  1: {wall: '#e9e1cf', panel: '#1f4a3c', accent: '#b08d57', floorA: '#e4d9c2', floorB: '#cdbf9f', motif: 'pilasters', light: '#ffe8c2', sky: 1.0, banner: 'Proclamação e consolidação'},
  2: {wall: '#ece1c8', panel: '#5b4326', accent: '#b8914f', floorA: '#e3d5b8', floorB: '#bfa57a', motif: 'arches', light: '#ffe3b0', sky: 1.0, banner: 'Café, oligarquias e conflitos'},
  3: {wall: '#e4e0d2', panel: '#24474a', accent: '#b39a62', floorA: '#e2dccb', floorB: '#3c5a58', motif: 'deco', light: '#ffeccc', sky: 0.95, banner: 'Estado Novo e transição'},
  4: {wall: '#eee9dc', panel: '#2b5161', accent: '#b0915c', floorA: '#ece6d6', floorB: '#c9c2ae', motif: 'modern', light: '#fff0d2', sky: 1.05, banner: 'Desenvolvimento e crise'},
  5: {wall: '#d9d6cf', panel: '#3a4044', accent: '#8f8164', floorA: '#cfccc4', floorB: '#a9a59b', motif: 'concrete', light: '#f2ead8', sky: 0.85, banner: 'Autoritarismo, resistência e abertura'},
  6: {wall: '#f1ece0', panel: '#1f5a44', accent: '#c2a061', floorA: '#efe9db', floorB: '#d8cfb8', motif: 'glass', light: '#fff3da', sky: 1.08, banner: 'Redemocratização e Constituição de 1988'}
};

let scene, assets, exhibition, rig, cameraEl, visitorEl, callbacks, overlay, members = [], roomInfo = null, layout = null;
let avatar = null, nameTag = null, avatarData = null;
let currentMode = 'desktop', textureId = 0, reducedMotion = false, quality = 'alta', qualityDetail = 1, texScale = 1;
const input = new InputState();
const state = {
  pos: {x: 0, y: 0, z: 4}, visY: 0, vel: {x: 0, z: 0}, heading: 0, yaw: 0,
  pitch: {...DEFAULT_PITCH}, zoom: {...DEFAULT_ZOOM}, mode: 'third',
  open: new Set(), path: null, seated: null, enabled: false, near: null, nearKey: '', zone: 'hall',
  cam: null, doorLeaves: new Map(), stationRings: [], quizRing: null, canteenRing: null, guideRing: null, guideModel: null, objectRings: new Map(), heldIcon: null, benchSeats: [], doorHits: new Map(), lights: [], lastProbe: 0, lastLight: 0, selectedBust: null, prepared: false
};
const $ = id => document.getElementById(id);
const deg = d => d * Math.PI / 180;

function entity(tag, attrs = {}, parent) { const e = document.createElement(tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); if (parent) parent.append(e); return e; }
function wrap(ctx, text, x, y, width, lineHeight) { let words = String(text).split(/\s+/), line = ''; for (const word of words) { const test = line ? line + ' ' + word : word; if (ctx.measureText(test).width > width && line) { ctx.fillText(line, x, y); line = word; y += lineHeight; } else line = test; } if (line) ctx.fillText(line, x, y); return y + lineHeight; }
function canvasTexture(draw, w = 1024, h = 1024) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.id = 'gp-texture-' + (++textureId); if (overlay) c.dataset.xrTransient = 'true'; const ctx = c.getContext('2d'); draw(ctx, w, h); assets.append(c); return '#' + c.id; }
/** Lado de uma textura de apoio, reduzido no Modo Leve (mesma arte, menos pixels). */
function texSize(n) { return Math.max(64, Math.round(n * texScale)); }
function textTexture(lines, {w = 1024, h = 320, bg = PAPER, color = INK, pad = 55, align = 'left', border = null} = {}) {
  // No Modo Leve as placas são geradas em menor resolução: mesmo texto, menos
  // pixels por textura (as coordenadas do desenho escalam junto com a tela).
  const k = texScale, cw = Math.max(64, Math.round(w * k)), ch = Math.max(48, Math.round(h * k)), p = pad * k;
  return canvasTexture((c, W, H) => {
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    if (border) { c.strokeStyle = border; c.lineWidth = Math.max(2, Math.round(8 * k)); c.strokeRect(14 * k, 14 * k, W - 28 * k, H - 28 * k); }
    let y = p; c.textAlign = align; const x = align === 'center' ? W / 2 : p;
    for (const l of lines) { const size = (l.size || 36) * k; c.fillStyle = l.color || color; c.font = (l.bold ? '600 ' : '') + Math.max(8, Math.round(size)) + 'px ' + (l.serif ? 'Georgia, serif' : 'Arial, sans-serif'); c.textBaseline = 'top'; y = wrap(c, l.text, x, y, W - 2 * p, (l.lineHeight || ((l.size || 36) * 1.28)) * k) + (l.gap ?? 15) * k; }
  }, cw, ch);
}
function plane(parent, attrs = {}) { return entity('a-plane', {material: 'shader: flat; side: double', ...attrs}, parent); }
function box(parent, pos, size, color, extra = {}) { return entity('a-box', {position: pos.join(' '), width: size[0], height: size[1], depth: size[2], material: `color: ${color}; roughness: ${extra.rough ?? 0.9}; metalness: ${extra.metal ?? 0}` + (extra.src ? `; src: ${extra.src}; repeat: ${extra.repeat || '1 1'}` : ''), ...(extra.attrs || {})}, parent); }
function button(parent, label, pos, width, height, onClick, {dark = false} = {}) {
  const tex = textTexture([{text: label, size: 34, bold: true}], {w: 900, h: 150, pad: 42, bg: dark ? INK : PAPER, color: dark ? '#ffffff' : INK});
  const e = plane(parent, {position: pos, width, height, src: tex, class: 'gp-interactive'}); e.addEventListener('click', evt => { evt.stopPropagation(); onClick(); }); return e;
}
let dragged = false, swallowKeyUp = null;
// Porta de entrada das superfícies da interface (ui-layers.js).
let inputGate = () => false;
/** O museu informa aqui quando uma janela ou painel deve segurar movimento e teclas da cena. */
export function setInputGate(fn) { inputGate = typeof fn === 'function' ? fn : () => false; }
// Clique, toque e tecla E dividem a mesma trava: um acionamento por vez (300 ms).
const claimInteraction = createInteractionLock(300);
function onSelect(el, fn) { el.addEventListener('click', evt => { if (dragged) return; evt.stopPropagation?.(); if (!claimInteraction()) return; fn(evt); }); }
/** Destaque do objeto que pode ser usado agora: anel nos bustos, totem e cantina; brilho em bancos e portas. */
function setHighlight(near, on) {
  if (!near) return;
  if (near.type === 'station') state.stationRings[near.index]?.setAttribute('visible', on);
  else if (near.type === 'quiz') state.quizRing?.setAttribute('visible', on);
  else if (near.type === 'canteen') state.canteenRing?.setAttribute('visible', on);
  else if (near.type === 'guide') state.guideRing?.setAttribute('visible', on);
  else if (near.type === 'object') state.objectRings.get(near.id)?.setAttribute('visible', on);
  else if (near.type === 'locker') state.lockerRing?.setAttribute('visible', on);
  else if (near.type === 'bench') state.benchSeats[near.index]?.setAttribute('material', 'emissive', on ? '#6b5226' : '#000000');
  else if (near.id) state.doorHits.get(near.id)?.setAttribute('material', 'opacity', on ? 0.14 : 0);
}
function isNear(type, key) { const n = state.near; return !!n && n.type === type && (n.index ?? n.id) === key; }
function hoverHighlight(el, near) {
  el.addEventListener('mouseenter', () => { document.body.style.cursor = 'pointer'; setHighlight(near, true); });
  el.addEventListener('mouseleave', () => { document.body.style.cursor = ''; if (!isNear(near.type, near.index ?? near.id)) setHighlight(near, false); });
}

/* ------------------------------------------------------------------ texturas */
function floorTexture(style) {
  return canvasTexture((c, W, H) => {
    const n = 4, s = W / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { c.fillStyle = (i + j) % 2 ? style.floorA : shadeHex(style.floorA, -0.05); c.fillRect(i * s, j * s, s, s); }
    c.fillStyle = style.floorB; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { c.save(); c.translate(i * s, j * s); c.beginPath(); c.moveTo(0, 0); c.lineTo(s * 0.12, 0); c.lineTo(0, s * 0.12); c.fill(); c.restore(); }
    c.strokeStyle = 'rgba(120,100,70,.35)'; c.lineWidth = 3; for (let k = 0; k <= n; k++) { c.beginPath(); c.moveTo(k * s, 0); c.lineTo(k * s, H); c.stroke(); c.beginPath(); c.moveTo(0, k * s); c.lineTo(W, k * s); c.stroke(); }
  }, texSize(512), texSize(512));
}
function wallTexture(style) {
  return canvasTexture((c, W, H) => {
    c.fillStyle = style.wall; c.fillRect(0, 0, W, H);
    const wainscot = H * 0.78;
    c.fillStyle = style.panel; c.fillRect(0, wainscot, W, H - wainscot);
    c.fillStyle = style.accent; c.fillRect(0, wainscot - 6, W, 6); c.fillRect(0, H * 0.06, W, 4);
    c.strokeStyle = shadeHex(style.panel, 0.18); c.lineWidth = 4; c.strokeRect(W * 0.08, wainscot + 18, W * 0.84, H - wainscot - 36);
    c.strokeStyle = shadeHex(style.wall, -0.06); c.lineWidth = 2;
    if (style.motif === 'concrete') { for (let x = 0; x < W; x += W / 4) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, wainscot); c.stroke(); } for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(0,0,0,.035)'; c.beginPath(); c.arc((i * 97) % W, (i * 61) % wainscot, 3 + (i % 4), 0, 7); c.fill(); } }
    if (style.motif === 'modern') { const s = 64; for (let x = 0; x < W; x += s) { c.fillStyle = (x / s) % 2 ? style.panel : style.accent; c.beginPath(); c.moveTo(x, H * 0.12); c.lineTo(x + s, H * 0.12); c.lineTo(x + s / 2, H * 0.12 + s * 0.7); c.fill(); } }
    if (style.motif === 'deco') { for (let x = W * 0.25; x < W; x += W / 2) { c.fillStyle = style.accent; c.fillRect(x - 3, H * 0.1, 6, wainscot - H * 0.1 - 20); c.fillRect(x - 14, H * 0.1, 3, wainscot * 0.4); c.fillRect(x + 11, H * 0.1, 3, wainscot * 0.4); } }
    if (style.motif === 'arches') { c.strokeStyle = style.accent; c.lineWidth = 5; c.beginPath(); c.arc(W / 2, H * 0.4, W * 0.3, Math.PI, 0); c.stroke(); for (let x = 30; x < W; x += 60) { c.fillStyle = shadeHex(style.panel, 0.25); c.beginPath(); c.ellipse(x, H * 0.12, 9, 5, 0.6, 0, 7); c.fill(); } }
    if (style.motif === 'glass') { c.fillStyle = 'rgba(31,90,68,.12)'; c.fillRect(W * 0.15, H * 0.14, W * 0.7, wainscot * 0.62); c.fillStyle = '#c9a227'; c.fillRect(0, H * 0.1, W, 3); c.fillStyle = '#1f5a44'; c.fillRect(0, H * 0.1 + 5, W, 3); }
    if (style.motif === 'pilasters') { c.fillStyle = shadeHex(style.wall, -0.04); c.fillRect(W * 0.46, H * 0.08, W * 0.08, wainscot - H * 0.08); c.fillStyle = style.accent; c.beginPath(); c.arc(W * 0.2, H * 0.35, 14, 0, 7); c.arc(W * 0.8, H * 0.35, 14, 0, 7); c.fill(); }
  }, texSize(512), texSize(512));
}
function runnerTexture(style) {
  return canvasTexture((c, W, H) => {
    c.fillStyle = shadeHex(style.panel, -0.05); c.fillRect(0, 0, W, H);
    c.fillStyle = style.accent; c.fillRect(W * 0.06, 0, 6, H); c.fillRect(W * 0.94 - 6, 0, 6, H);
    c.strokeStyle = style.accent; c.lineWidth = 7; c.beginPath(); c.moveTo(W * 0.35, H * 0.68); c.lineTo(W * 0.5, H * 0.38); c.lineTo(W * 0.65, H * 0.68); c.stroke();
  }, texSize(256), texSize(256));
}
function glowTexture(color) {
  return canvasTexture((c, W, H) => { const g = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2); g.addColorStop(0, hexA(color, 0.5)); g.addColorStop(0.6, hexA(color, 0.14)); g.addColorStop(1, hexA(color, 0)); c.fillStyle = g; c.fillRect(0, 0, W, H); }, texSize(256), texSize(256));
}
function routeTexture(current) {
  return canvasTexture((c, W, H) => {
    c.fillStyle = INK; c.fillRect(0, 0, W, H); c.strokeStyle = BRASS; c.lineWidth = 6; c.strokeRect(14, 14, W - 28, H - 28);
    c.fillStyle = '#d7c493'; c.font = '600 30px Arial'; c.fillText('PERCURSO DO MUSEU', 50, 40 + 28);
    c.font = '22px Arial'; c.fillStyle = '#e9e4d5'; c.fillText('Entrada → seis salas, uma descida por nível', 50, 104);
    for (let i = 0; i < 6; i++) {
      const x = 60, y = 150 + i * 92, cur = i + 1 === current;
      c.fillStyle = cur ? '#d4b879' : 'rgba(255,255,255,.12)'; c.fillRect(x + i * 26, y, 640 - i * 26, 70);
      c.fillStyle = cur ? INK : '#e9e4d5'; c.font = (cur ? '600 ' : '') + '28px Georgia'; c.fillText(String(i + 1).padStart(2, '0') + '  ' + ROOM_NAMES[i], x + i * 26 + 20, y + 46);
      if (cur) { c.font = '600 20px Arial'; c.fillText('VOCÊ ESTÁ AQUI', x + 470, y + 26); }
      if (i < 5) { c.fillStyle = '#d4b879'; c.font = '26px Arial'; c.fillText('↓', x + i * 26 + 6, y + 88); }
    }
  }, 800, 720);
}
function shadeHex(hex, f) { const n = parseInt(hex.slice(1), 16); let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; const m = f < 0 ? 0 : 255, t = Math.abs(f); r = Math.round(r + (m - r) * t); g = Math.round(g + (m - g) * t); b = Math.round(b + (m - b) * t); return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1); }
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }

/* ------------------------------------------------------------------ componentes */
function register() {
  const AFRAME = window.AFRAME;
  registerBustComponent(AFRAME);
  registerBustReferenceComponent(AFRAME);
  if (!AFRAME.components['gp-sculpt']) AFRAME.registerComponent('gp-sculpt', {
    schema: {president: {type: 'string'}},
    init() { const entry = members.find(p => p.id === this.data.president); if (!entry) return; this.el.setObject3D('mesh', createSculptedBust(AFRAME.THREE, entry)); this.el.emit('bust-ready', {president: this.data.president}); },
    remove() { this.el.removeObject3D('mesh'); }
  });
  if (!AFRAME.components['gp-guide']) AFRAME.registerComponent('gp-guide', {
    schema: {room: {type: 'int'}},
    init() {
      const g = guideByRoom(this.data.room); if (!g) return;
      this.model = buildGuideModel(AFRAME.THREE, g, {quality, glow: (ERA_STYLES[this.data.room] || ERA_STYLES[1]).light});
      this.el.setObject3D('mesh', this.model.group); state.guideModel = this.model;
    },
    tick(t, dt) {
      if (!this.model || !layout?.guide) return;
      const ms = Math.min(50, dt || 16);
      this.acc = (this.acc || 0) + ms;
      // No Modo Leve o guia é atualizado em ritmo reduzido (~15 Hz): mesmas
      // informações e gestos, menos matrizes por segundo.
      if (quality === 'baixa' && this.acc < 66) return;
      const step = this.acc / 1000; this.acc = 0;
      // A cabeça acompanha o visitante quando ele está perto (até 6 m).
      const g = layout.guide, dx = state.pos.x - g.x, dz = state.pos.z - g.z;
      let look = null;
      if (Math.hypot(dx, dz) < 6) { look = Math.atan2(-dx, -dz) - g.heading; look = Math.atan2(Math.sin(look), Math.cos(look)); }
      this.model.update(step, {reducedMotion, lookAt: look});
    },
    remove() { this.el.removeObject3D('mesh'); this.model?.dispose(); if (state.guideModel === this.model) state.guideModel = null; this.model = null; }
  });
  if (!AFRAME.components['gp-visitor']) AFRAME.registerComponent('gp-visitor', {tick(t, dt) { tickVisitor(t, Math.min(0.05, (dt || 16) / 1000)); }});
}

/* ------------------------------------------------------------------ sala */
function buildRoom() {
  const style = ERA_STYLES[roomInfo?.id || 1] || ERA_STYLES[1];
  const L = layout, len = L.entryZ - L.zEnd, midZ = (L.entryZ + L.zEnd) / 2, W = L.halfWidth * 2;
  const walls = entity('a-entity', {class: 'gp-walls'}, exhibition);
  const ceiling = entity('a-entity', {class: 'gp-ceiling'}, exhibition);
  const signs = entity('a-entity', {class: 'gp-signs'}, exhibition);
  const floorTex = floorTexture(style), wallTex = wallTexture(style), runTex = runnerTexture(style), glow = glowTexture(style.light);
  // Piso do hall (clicável na visão elevada) e passadeira central com setas.
  const floor = plane(exhibition, {position: `0 0 ${midZ}`, rotation: '-90 0 0', width: W, height: len, class: 'gp-interactive gp-floor', material: `shader: standard; roughness: .8; src: ${floorTex}; repeat: ${W / 2} ${len / 2}`});
  floor.dataset.floor = 'hall';
  plane(exhibition, {position: `0 .006 ${(L.entryZ - 1.2 + L.zEnd + 2.4) / 2}`, rotation: '-90 0 0', width: 2.2, height: len - 3.6, material: `shader: standard; roughness: .95; src: ${runTex}; repeat: 1 ${Math.round((len - 3.6) / 2.2)}`});
  // Paredes laterais longas.
  for (const s of [-1, 1]) box(walls, [s * (L.halfWidth + 0.15), 3, midZ], [0.3, 6, len + 0.3], style.wall, {src: wallTex, repeat: `${Math.round(len / 4)} 1`});
  for (const s of [-1, 1]) box(walls, [s * (L.halfWidth - 0.02), 0.08, midZ], [0.05, 0.16, len], style.panel);
  // Parede de entrada com vão da porta.
  const eZ = L.entryZ + 0.15;
  box(walls, [-(L.halfWidth + 1.2) / 2 - 0.0, 3, eZ], [L.halfWidth - 1.2, 6, 0.3], style.wall, {src: wallTex, repeat: '2 1'});
  box(walls, [(L.halfWidth + 1.2) / 2, 3, eZ], [L.halfWidth - 1.2, 6, 0.3], style.wall, {src: wallTex, repeat: '2 1'});
  box(walls, [0, (6 + DOOR_HEIGHT) / 2, eZ], [2.4, 6 - DOOR_HEIGHT, 0.3], style.wall);
  // Parede do fundo com vão da escada (salas 1–5) ou parede inteira (sala 6).
  const zW = L.zEnd - 0.15;
  if (L.last) box(walls, [0, 3, zW], [W + 0.6, 6, 0.3], style.wall, {src: wallTex, repeat: '4 1'});
  else {
    const x0 = L.stair.x0, x1 = L.stair.x1;
    box(walls, [(-L.halfWidth + x0) / 2, 3, zW], [x0 + L.halfWidth, 6, 0.3], style.wall, {src: wallTex, repeat: '1 1'});
    box(walls, [(x1 + L.halfWidth) / 2, 3, zW], [L.halfWidth - x1, 6, 0.3], style.wall, {src: wallTex, repeat: '2 1'});
    box(walls, [(x0 + x1) / 2, (6 + STAIR_CEILING) / 2, zW], [x1 - x0, 6 - STAIR_CEILING, 0.3], style.wall);
    buildDescent(walls, ceiling, signs, style, floorTex, glow);
  }
  // Teto, sanca e luminárias.
  box(ceiling, [0, 6.05, midZ], [W + 0.6, 0.1, len + 0.6], '#f4efe3');
  for (const s of [-1, 1]) box(ceiling, [s * (L.halfWidth - 0.1), 5.88, midZ], [0.2, 0.24, len], style.accent, {metal: 0.5, rough: 0.4});
  // Pilastras e detalhes de cada era, entre as estações.
  const rows = Math.ceil(members.length / 2);
  for (let k = -1; k < rows; k++) {
    const z = -(k + 0.5) * 5.4; if (z > L.entryZ - 0.5 || z < L.zEnd + 0.5) continue;
    for (const s of [-1, 1]) {
      const x = s * (L.halfWidth - 0.14);
      if (style.motif === 'deco') { for (let t = 0; t < 3; t++) box(walls, [x, 3, z], [0.12 + t * 0.06, 6 - t * 0.5, 0.5 - t * 0.12], t ? style.accent : style.wall, {metal: t ? 0.4 : 0}); }
      else if (style.motif === 'modern') box(walls, [x, 3, z], [0.12, 6, 0.12], style.panel);
      else if (style.motif === 'glass') entity('a-box', {position: `${x} 3 ${z}`, width: 0.06, height: 5.4, depth: 1.6, material: 'color: #9cc7b6; opacity: .28; transparent: true; roughness: .1'}, walls);
      else if (style.motif === 'concrete') box(walls, [x, 3, z], [0.24, 6, 0.9], '#bdb9b0');
      else { box(walls, [x, 3, z], [0.18, 6, 0.55], shadeHex(style.wall, -0.03)); box(walls, [x, 5.6, z], [0.26, 0.3, 0.7], style.accent, {metal: 0.45, rough: 0.4}); box(walls, [x, 0.2, z], [0.26, 0.4, 0.7], style.panel); }
    }
  }
  // Estações: busto como peça principal, pedestal, placa e luz.
  members.forEach((p, i) => addStation(p, i, style, glow, signs));
  // Bancos fora do corredor de circulação.
  for (const b of L.benches) { const seatEl = box(exhibition, [b.x, 0.45, b.z], [b.width, 0.1, b.depth], '#6e5338', {rough: 0.6, attrs: {class: 'gp-interactive'}}); onSelect(seatEl, () => clickBench(b)); state.benchSeats[b.index] = seatEl; hoverHighlight(seatEl, {type: 'bench', index: b.index}); for (const off of [-0.8, 0.8]) box(exhibition, [b.x, 0.2, b.z + off], [b.width - 0.1, 0.4, 0.12], '#2f3d36'); }
  // Totem do quiz da sala.
  buildQuizStation(L.quiz, style, glow);
  // Cantina da época.
  buildCanteen(L.canteen, style);
  // Guia histórico translúcido da sala.
  buildGuide(L.guide, style);
  // Vitrines com objetos históricos recriados.
  for (const o of L.objects || []) buildObject(o, style);
  buildLocker(L.locker, style);
  // Passagens com identidade de cada era.
  buildPassageSigns(L, style, signs);
  // Portas.
  for (const d of L.doors) buildDoor(d, style, signs);
  // Totem de orientação com o mapa do percurso, ao lado da entrada.
  const totem = entity('a-entity', {position: `-3.2 0 ${L.entryZ - 1.4}`}, exhibition);
  box(totem, [0, 1.1, 0], [1.5, 2.2, 0.12], INK);
  plane(totem, {position: '0 1.32 .065', width: 1.36, height: 1.22, src: routeTexture(roomInfo?.id || 1)});
  const intro = textTexture([{text: 'SALA ' + String(roomInfo?.id || 1).padStart(2, '0') + ' · ' + (roomInfo?.years || ''), size: 30, color: '#8a754f', bold: true}, {text: roomInfo?.name || '', size: 54, serif: true}, {text: style.banner, size: 30}], {w: 1000, h: 300, pad: 40});
  plane(totem, {position: '0 .48 .065', width: 1.36, height: 0.41, src: intro});
  L.obstacles.push({x: -3.2, z: L.entryZ - 1.4, radius: 0.85, kind: 'totem'});
  // Título da sala na parede do fundo.
  const title = textTexture([{text: roomInfo?.name || 'GALERIA PRESIDENCIAL', size: 64, serif: true, color: '#efe8d8', gap: 18}, {text: (roomInfo?.years || '') + ' · ' + style.banner.toUpperCase(), size: 28, color: '#d7c493'}], {w: 1600, h: 280, pad: 46, bg: style.panel});
  plane(signs, {position: `2.2 4.55 ${L.zEnd + 0.02}`, width: 6.6, height: 1.16, src: title, material: 'shader: flat; side: front'});
  // Luz: céu/solo e luz principal quente, ajustadas por era.
  entity('a-light', {type: 'hemisphere', color: style.light, groundColor: '#4a4234', intensity: 0.75 * style.sky}, exhibition);
  entity('a-light', {type: 'directional', color: style.light, intensity: 0.95 * style.sky, position: '-2 6 4'}, exhibition);
  entity('a-light', {type: 'ambient', color: '#fff6e6', intensity: 0.25}, exhibition);
}

function addStation(p, i, style, glow, signs) {
  const s = layout.stations[i];
  const st = entity('a-entity', {id: 'bust-station-' + p.id, position: `${s.x} 0 ${s.z}`, rotation: `0 ${s.rotation} 0`}, exhibition);
  plane(st, {position: '0 .012 .9', rotation: '-90 0 0', width: 2.8, height: 2.8, class: 'gp-glow', material: `shader: flat; transparent: true; opacity: 1; depthWrite: false; src: ${glow}`});
  box(st, [0, 0.06, 0], [1.16, 0.12, 1.16], style.panel, {rough: 0.6});
  box(st, [0, 0.64, 0], [0.86, 1.04, 0.86], STONE, {rough: 0.85});
  box(st, [0, 1.1, 0], [0.9, 0.06, 0.9], style.accent, {metal: 0.6, rough: 0.35});
  box(st, [0, 1.16, 0], [0.98, 0.07, 0.98], shadeHex(STONE, 0.05), {rough: 0.8});
  const ring = entity('a-ring', {position: '0 .02 0', rotation: '-90 0 0', 'radius-inner': 0.98, 'radius-outer': 1.06, material: `shader: flat; color: ${style.accent}; side: double`, visible: false}, st);
  state.stationRings[i] = ring;
  const mount = entity('a-entity', {id: 'bust-' + p.id, position: '0 1.2 0', scale: '.66 .66 .66', 'gp-sculpt': `president: ${p.id}`, class: 'gp-interactive'}, st);
  onSelect(mount, () => { state.selectedBust = p.id; callbacks.detail(p.id); });
  mount.addEventListener('mouseenter', () => { document.body.style.cursor = 'pointer'; ring.setAttribute('visible', true); });
  mount.addEventListener('mouseleave', () => { document.body.style.cursor = ''; if (state.near?.index !== i) ring.setAttribute('visible', false); });
  const reviewed = REVIEWED_BUSTS.includes(p.id);
  const plaque = textTexture([
    {text: String(i + 1).padStart(2, '0') + '  ·  ' + p.years, size: 30, color: '#d7c493', bold: true, gap: 10},
    {text: p.name, size: 52, serif: true, color: '#f3eee0', gap: 14},
    {text: 'Busto estilizado provisório' + (reviewed ? ' · piloto revisado' : ''), size: 22, color: '#c9bfa6', gap: 10},
    {text: 'Aproxime-se: E / toque para ouvir e ler', size: 24, color: '#d7c493'}
  ], {w: 1000, h: 400, pad: 40, bg: INK, border: style.accent});
  const label = plane(st, {position: '0 .74 .435', width: 0.74, height: 0.3, src: plaque, material: 'shader: flat; side: front', class: 'gp-interactive'});
  onSelect(label, () => callbacks.detail(p.id));
  // Luminária quente sobre a peça.
  entity('a-cylinder', {position: '0 5.93 .2', radius: 0.32, height: 0.05, material: `shader: flat; color: ${style.light}`}, st);
}

/** Totem do quiz: mesa inclinada com pedestal de pedra, integrada à identidade das salas.
 * O texto é curto e grande; as perguntas abrem em uma janela HTML sobre a cena. */
function buildQuizStation(q, style, glow) {
  if (!q) return;
  const roomNo = String(roomInfo?.id || layout.roomId).padStart(2, '0');
  const g = entity('a-entity', {id: 'quiz-station', position: `${q.x} 0 ${q.z}`, rotation: `0 ${q.rotation} 0`}, exhibition);
  plane(g, {position: '0 .012 .7', rotation: '-90 0 0', width: 2.2, height: 2.2, class: 'gp-glow', material: `shader: flat; transparent: true; opacity: 1; depthWrite: false; src: ${glow}`});
  box(g, [0, 0.06, 0], [1.0, 0.12, 0.8], style.panel, {rough: 0.6});
  box(g, [0, 0.55, 0], [0.62, 0.9, 0.46], STONE, {rough: 0.85});
  box(g, [0, 1.02, 0], [0.7, 0.05, 0.54], style.accent, {metal: 0.6, rough: 0.35});
  const sign = textTexture([
    {text: 'SALA ' + roomNo + ' · ' + (roomInfo?.years || ''), size: 34, color: '#d7c493', bold: true, gap: 10},
    {text: 'Quiz desta sala', size: 76, serif: true, color: '#f3eee0', gap: 16},
    {text: 'Aproxime-se · Espaço, Enter ou toque', size: 34, color: '#d7c493'}
  ], {w: 1000, h: 460, pad: 46, bg: INK, border: style.accent, align: 'center'});
  const top = plane(g, {position: '0 1.22 .02', rotation: '-35 0 0', width: 0.98, height: 0.46, src: sign, material: 'shader: flat; side: front', class: 'gp-interactive'});
  const tall = textTexture([{text: '?', size: 220, serif: true, color: '#f3eee0'}], {w: 300, h: 300, pad: 30, bg: INK, align: 'center'});
  const mark = plane(g, {position: '0 2.0 -.05', width: 0.5, height: 0.5, src: tall, material: 'shader: flat; side: double', class: 'gp-interactive'});
  box(g, [0, 1.62, -.06], [0.06, 0.42, 0.06], style.accent, {metal: 0.6, rough: 0.35});
  const ring = entity('a-ring', {position: '0 .02 0', rotation: '-90 0 0', 'radius-inner': 0.78, 'radius-outer': 0.86, material: `shader: flat; color: ${style.accent}; side: double`, visible: false}, g);
  state.quizRing = ring;
  for (const el of [top, mark]) {
    onSelect(el, () => clickQuiz(q));
    el.addEventListener('mouseenter', () => { document.body.style.cursor = 'pointer'; ring.setAttribute('visible', true); });
    el.addEventListener('mouseleave', () => { document.body.style.cursor = ''; if (state.near?.type !== 'quiz') ring.setAttribute('visible', false); });
  }
}
/** Balcão da cantina, com placa da data de referência e da moeda. */
function buildCanteen(c, style) {
  if (!c) return;
  const period = periodByRoom(layout.roomId), cur = currencyById(period?.currency);
  const g = entity('a-entity', {id: 'canteen-station', position: `${c.x} 0 ${c.z}`}, exhibition);
  box(g, [0, 0.5, 0], [c.width, 1.0, c.depth], style.panel, {rough: 0.6});
  box(g, [0, 1.03, 0], [c.width + 0.08, 0.06, c.depth + 0.08], style.accent, {metal: 0.6, rough: 0.35});
  box(g, [0.02, 0.5, 0], [c.width - 0.04, 0.85, c.depth - 0.12], STONE, {rough: 0.85});
  // Xícaras e pratinhos sobre o balcão (formas simples, sem marcas).
  for (const [dz, col] of [[-0.55, '#efe4cc'], [-0.2, '#efe4cc'], [0.3, '#c98f3d'], [0.6, '#a8323a']]) entity('a-cylinder', {position: `0.05 1.11 ${dz}`, radius: 0.07, height: 0.1, material: `color: ${col}; roughness: .6`}, g);
  const front = textTexture([
    {text: 'CANTINA DA ÉPOCA', size: 40, bold: true, color: '#d7c493', gap: 8},
    {text: period ? period.refLabel : '', size: 64, serif: true, color: '#f3eee0', gap: 10},
    {text: cur ? cur.name + ' · ' + cur.symbol : '', size: 34, color: '#d7c493'}
  ], {w: 1000, h: 330, pad: 36, bg: INK, border: style.accent, align: 'center'});
  const sign = plane(g, {position: `${c.width / 2 + 0.012} 0.6 0`, rotation: '0 90 0', width: 1.5, height: 0.5, src: front, material: 'shader: flat; side: front', class: 'gp-interactive'});
  const board = textTexture([{text: 'Cardápio de ' + (period ? period.refLabel : ''), size: 46, serif: true, color: '#f3eee0', gap: 10}, {text: 'Bebidas e doces documentados no período', size: 30, color: '#d7c493', gap: 8}, {text: 'Espaço / Enter · toque para ver', size: 28, color: '#d7c493'}], {w: 1000, h: 300, pad: 36, bg: INK, align: 'center'});
  const top = plane(exhibition, {position: `${-layout.halfWidth + 0.03} 2.15 ${c.z}`, rotation: '0 90 0', width: 2.1, height: 0.63, src: board, material: 'shader: flat; side: front', class: 'gp-interactive'});
  entity('a-light', {type: 'point', color: period?.light || style.light, intensity: 0.5, distance: 4, position: `${c.x + 0.6} 2.6 ${c.z}`, class: 'gp-accent-light'}, exhibition);
  const ring = entity('a-ring', {position: `${c.x + c.width / 2 + 0.7} .02 ${c.z}`, rotation: '-90 0 0', 'radius-inner': 0.7, 'radius-outer': 0.78, material: `shader: flat; color: ${style.accent}; side: double`, visible: false}, exhibition);
  state.canteenRing = ring;
  for (const el of [sign, top]) {
    onSelect(el, () => clickCanteen(c));
    el.addEventListener('mouseenter', () => { document.body.style.cursor = 'pointer'; ring.setAttribute('visible', true); });
    el.addEventListener('mouseleave', () => { document.body.style.cursor = ''; if (state.near?.type !== 'canteen') ring.setAttribute('visible', false); });
  }
}
function clickCanteen(c) {
  if (!state.enabled) return;
  const dx = Math.max(0, Math.abs(state.pos.x - c.x) - c.width / 2), dz = Math.max(0, Math.abs(state.pos.z - c.z) - c.depth / 2);
  if (Math.hypot(dx, dz) < 2.4 && Math.abs(state.pos.y) < 0.5) { openCanteen(); return; }
  if (state.mode === 'iso') { walkTo({x: c.x + c.width / 2 + 0.7, z: c.z}, openCanteen); return; }
  callbacks.notice?.('Aproxime-se do balcão para ver o cardápio da época.');
}
function openCanteen() { state.path = null; state.vel = {x: 0, z: 0}; callbacks.canteen?.(); }

/* ------------------------------------------------------------------ guarda-volumes */
/** Armário de madeira com seis compartimentos numerados; um deles abre ao usar. */
function buildLocker(l, style) {
  state.lockerDoor = null; state.lockerRing = null;
  if (!l) return;
  const g = entity('a-entity', {id: 'locker-station', position: `${l.x} 0 ${l.z}`, rotation: '0 180 0', class: 'gp-interactive'}, exhibition);
  // Depois do giro de 180°, a frente do armário fica em -z (voltada para a sala) e +x local aponta para -x do mundo.
  const H = 1.86, W = l.width, D = l.depth, wood = '#6b4b2e';
  box(g, [0, H / 2, 0], [W, H, D], wood, {rough: 0.75});
  box(g, [0, H + 0.03, 0], [W + 0.08, 0.06, D + 0.06], style.accent, {metal: 0.6, rough: 0.35});
  box(g, [0, 0.04, 0], [W + 0.04, 0.08, D + 0.04], '#3d2a19', {rough: 0.8});
  const cols = 3, rows = 2, cw = (W - 0.16) / cols, ch = (H - 0.3) / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const n = r * cols + c + 1, x = -W / 2 + 0.08 + cw * (c + 0.5), y = 0.18 + ch * (rows - r - 0.5);
    // Porta com dobradiça à esquerda de quem olha; abre a do compartimento 02, que fica
    // bem diante da mão direita do visitante parado no ponto do guarda-volumes.
    const hinge = entity('a-entity', {position: `${x - cw / 2 + 0.02} ${y} ${D / 2 + 0.012}`}, g);
    box(hinge, [cw / 2 - 0.02, 0, 0], [cw - 0.04, ch - 0.06, 0.03], '#7d5a3a', {rough: 0.65});
    box(hinge, [cw - 0.1, 0, 0.025], [0.025, 0.1, 0.02], style.accent, {metal: 0.7, rough: 0.3});
    const tag = textTexture([{text: String(n).padStart(2, '0'), size: 70, bold: true, color: '#f3eee0'}], {w: 160, h: 110, pad: 8, bg: INK, border: style.accent, align: 'center'});
    plane(hinge, {position: `${cw / 2 - 0.02} ${ch / 2 - 0.13} 0.017`, width: 0.13, height: 0.09, src: tag, material: 'shader: flat; side: front'});
    if (n === 2) state.lockerDoor = {hinge, value: 0, target: 0};
  }
  const sign = textTexture([
    {text: 'GUARDA-VOLUMES', size: 54, bold: true, color: '#d7c493', gap: 8},
    {text: 'Deixe ou retire itens do inventário', size: 32, color: '#f3eee0'}
  ], {w: 1000, h: 200, pad: 26, bg: INK, border: style.accent, align: 'center'});
  const label = plane(g, {position: `0 ${H + 0.32} ${D / 2 + 0.01}`, width: 1.7, height: 0.34, src: sign, material: 'shader: flat; side: front', class: 'gp-interactive'});
  const ring = entity('a-ring', {position: `${l.x} .02 ${l.z - D / 2 - 0.75}`, rotation: '-90 0 0', 'radius-inner': 0.6, 'radius-outer': 0.68, material: `shader: flat; color: ${style.accent}; side: double`, visible: false}, exhibition);
  state.lockerRing = ring;
  for (const el of [g, label]) { onSelect(el, () => clickLocker(l)); hoverHighlight(el, {type: 'locker'}); }
}
function clickLocker(l) {
  if (!state.enabled) return;
  const dx = Math.max(0, Math.abs(state.pos.x - l.x) - l.width / 2), dz = Math.max(0, Math.abs(state.pos.z - l.z) - l.depth / 2);
  if (Math.hypot(dx, dz) < 2.2 && Math.abs(state.pos.y) < 0.5) { openLocker(); return; }
  if (state.mode === 'iso') { walkTo({x: l.x, z: l.z - l.depth / 2 - 0.75}, openLocker); return; }
  callbacks.notice?.('Aproxime-se do guarda-volumes, ao lado da porta de entrada.');
}
function openLocker() {
  state.path = null; state.vel = {x: 0, z: 0};
  if (state.lockerDoor) state.lockerDoor.target = 1;
  callbacks.locker?.();
}
/** Fecha o compartimento (ao sair da janela do guarda-volumes). */
export function closeLocker() { if (state.lockerDoor) state.lockerDoor.target = 0; }
/** Vira o personagem para o guarda-volumes, para a animação de guardar ou retirar. */
export function faceLocker() {
  const l = layout?.locker; if (!l || !avatar) return false;
  state.heading = headingFor(l.x - state.pos.x, l.z - state.pos.z);
  return Math.hypot(l.x - state.pos.x, l.z - state.pos.z) < 2.6;
}
/** Leva o visitante até a frente do guarda-volumes. */
export function goToLocker() {
  const l = layout?.locker; if (!l) return false; closeXR();
  placeVisitor({x: l.x, z: l.z - l.depth / 2 - 0.75, yaw: 180});
  return true;
}

/* ------------------------------------------------------------------ guia histórico */
/** Guia histórico: figura translúcida com placa de identificação acima da cabeça. */
function buildGuide(gd, style) {
  const info = guideByRoom(layout.roomId); if (!gd || !info) return;
  const g = entity('a-entity', {id: 'guide-station', position: `${gd.x} 0 ${gd.z}`, rotation: `0 ${gd.heading * 180 / Math.PI} 0`}, exhibition);
  const figure = entity('a-entity', {'gp-guide': `room: ${layout.roomId}`, class: 'gp-interactive'}, g);
  const tag = textTexture([
    {text: info.short.toUpperCase() + ' · GUIA DA SALA', size: 40, bold: true, color: '#f3eee0', gap: 8},
    {text: 'Personagem educativa · E / toque para conversar', size: 30, color: '#d7c493'}
  ], {w: 1000, h: 190, pad: 28, bg: INK, border: style.accent, align: 'center'});
  const label = plane(g, {position: '0 2.12 0', rotation: '0 180 0', width: 1.0, height: 0.19, src: tag, material: 'shader: flat; side: double; transparent: true; opacity: .92', class: 'gp-interactive'});
  state.guideRing = entity('a-ring', {position: '0 .02 0', rotation: '-90 0 0', 'radius-inner': 0.62, 'radius-outer': 0.7, material: `shader: flat; color: ${style.accent}; side: double`, visible: false}, g);
  for (const el of [figure, label]) { onSelect(el, () => clickGuide(gd)); hoverHighlight(el, {type: 'guide'}); }
}
function clickGuide(gd) {
  if (!state.enabled) return;
  const d = Math.hypot(state.pos.x - gd.x, state.pos.z - gd.z) - gd.radius;
  if (d < 2.8 && Math.abs(state.pos.y) < 0.5) { openGuide(); return; }
  if (state.mode === 'iso') { walkTo({x: gd.x - 1.1, z: gd.z + 0.6}, openGuide); return; }
  callbacks.notice?.('Aproxime-se do guia da sala para conversar.');
}
function openGuide() { state.path = null; state.vel = {x: 0, z: 0}; callbacks.guide?.(); }
/* ------------------------------------------------------------------ objetos históricos */
/** Vitrine com objeto recriado: modelo leve, placa com o título e anel de proximidade. */
function buildObject(spot, style) {
  const info = objectById(spot.id); if (!info) return;
  const THREE = window.AFRAME.THREE;
  const g = entity('a-entity', {id: 'object-' + spot.id, class: 'gp-interactive', position: `${spot.x} 0 ${spot.z}`, rotation: `0 ${spot.facing} 0`}, exhibition);
  const model = buildObjectModel(THREE, info, {accent: style.accent});
  g.setObject3D('mesh', model.group);
  const tag = textTexture([
    {text: (OBJECT_KINDS[info.kind]?.label || 'Objeto').toUpperCase() + ' · RECRIAÇÃO', size: 30, bold: true, color: '#d7c493', gap: 6},
    {text: info.title, size: 36, bold: true, color: '#f3eee0'}
  ], {w: 1000, h: 190, pad: 26, bg: INK, border: style.accent, align: 'center'});
  const label = plane(g, {position: '0 1.62 0', rotation: '0 180 0', width: 0.95, height: 0.18, src: tag, material: 'shader: flat; side: double; transparent: true; opacity: .94', class: 'gp-interactive'});
  const ring = entity('a-ring', {position: '0 .02 0', rotation: '-90 0 0', 'radius-inner': 0.58, 'radius-outer': 0.66, material: `shader: flat; color: ${style.accent}; side: double`, visible: false}, g);
  state.objectRings.set(spot.id, ring);
  for (const el of [g, label]) { onSelect(el, () => clickObject(spot)); hoverHighlight(el, {type: 'object', id: spot.id}); }
}
/** Ponto de onde se examina a vitrine: à frente dela, no corredor. */
function objectViewPoint(spot) { const side = spot.x < 0 ? 1 : -1; return {x: spot.x + side * 1.25, z: spot.z}; }
function clickObject(spot) {
  if (!state.enabled) return;
  const d = Math.hypot(state.pos.x - spot.x, state.pos.z - spot.z) - spot.radius;
  if (d <= OBJECT_REACH + 0.6 && Math.abs(state.pos.y) < 0.5) { openObject(spot.id); return; }
  if (state.mode === 'iso') { walkTo(objectViewPoint(spot), () => openObject(spot.id)); return; }
  callbacks.notice?.('Aproxime-se da vitrine para examinar o objeto.');
}
function openObject(id) { state.path = null; state.vel = {x: 0, z: 0}; callbacks.object?.(id); }
/** Leva o visitante até a frente de uma vitrine (visitas guiadas). */
export function goToObject(id) {
  const spot = layout?.objects?.find(o => o.id === id); if (!spot) return false; closeXR();
  const v = objectViewPoint(spot);
  placeVisitor({x: v.x, z: v.z, yaw: spot.x < 0 ? 90 : -90, open: [...state.open]}); return true;
}
/** Leva o visitante até a frente do guia da sala (visitas guiadas). */
export function goToGuide() {
  const gd = layout?.guide; if (!gd) return false; closeXR();
  placeVisitor({x: gd.x - 1.1, z: gd.z + 0.9, yaw: Math.atan2(-1.1, 0.9) * 180 / Math.PI, open: [...state.open]}); return true;
}
/** Gesto do guia ao responder (sem efeito com movimento reduzido). */
export function guideGesture() { state.guideModel?.gesture(); }

/** Placas das passagens: destino (número, numeral, nome, período), setas de ida e
 * volta, texto da transição histórica e luz guiando o percurso. O elevador tem a
 * mesma identificação e o mesmo texto que a escada. */
function buildPassageSigns(L, style, signs) {
  const id = L.roomId, next = id + 1, prev = id - 1;
  const panel = (from, to, w = 2.2) => textTexture([
    {text: (to > from ? '↓ ' : '↑ ') + roomTag(to) + ' · ' + ROOM_NAMES[to - 1].toUpperCase(), size: 34, bold: true, color: '#d7c493', gap: 10},
    {text: 'Você está saindo de ' + ROOM_NAMES[from - 1] + ' e ' + (to > from ? 'entrando em ' : 'voltando a ') + ROOM_NAMES[to - 1] + ' (' + ROOM_YEARS[to - 1] + ').', size: 34, serif: true, color: '#f3eee0', gap: 12, lineHeight: 44},
    {text: transitionText(from, to), size: 28, color: '#e6dcc3', lineHeight: 37}
  ], {w: 1200, h: 620, pad: 44, bg: INK, border: periodByRoom(to)?.light || style.accent});
  if (!L.last) {
    // Ao lado do elevador, no fundo do salão (mesma informação da escada).
    plane(signs, {position: `6.45 1.75 ${L.zEnd + 0.02}`, width: 2.3, height: 1.19, src: panel(id, next), material: 'shader: flat; side: front'});
    // No patamar, na parede lateral, antes da porta da sala seguinte.
    plane(signs, {position: `${L.landing.x0 + 0.01} ${-LEVEL_DROP + 1.55} ${(L.landingZ0 + L.landingZ1) / 2}`, rotation: '0 90 0', width: 2.3, height: 1.19, src: panel(id, next), material: 'shader: flat; side: front'});
    // Luz na cor da era de destino, guiando para a escada.
    entity('a-light', {type: 'point', color: periodByRoom(next)?.light || style.light, intensity: 0.7, distance: 6, position: `${(L.stair.x0 + L.stair.x1) / 2} 2.3 ${L.zEnd + 1}`, class: 'gp-accent-light'}, exhibition);
    entity('a-light', {type: 'point', color: periodByRoom(next)?.light || style.light, intensity: 0.6, distance: 5, position: `${(L.stair.x0 + L.stair.x1) / 2} ${-LEVEL_DROP + 2.2} ${L.landingZ0 + 0.8}`, class: 'gp-accent-light'}, exhibition);
  }
  if (!L.first) {
    // Junto à entrada: de onde o visitante veio e como voltar (escada ↑ ou elevador).
    plane(signs, {position: `2.3 1.75 ${L.entryZ - 0.02}`, rotation: '0 180 0', width: 2.0, height: 1.03, src: panel(id, prev, 2.0), material: 'shader: flat; side: front'});
  }
}

function clickQuiz(q) {
  if (!state.enabled) return;
  const d = Math.hypot(state.pos.x - q.x, state.pos.z - q.z) - QUIZ_RADIUS;
  if (d < 2.6 && Math.abs(state.pos.y) < 0.5) { openQuiz(); return; }
  if (state.mode === 'iso') { walkTo({x: q.x - 1.3, z: q.z}, openQuiz); return; }
  callbacks.notice?.('Aproxime-se do totem para abrir o quiz desta sala.');
}
function openQuiz() { state.path = null; state.vel = {x: 0, z: 0}; callbacks.quiz?.(); }

function buildDoor(d, style, signs) {
  const y = d.y ?? 0, facing = d.facing;
  // facing 0 = porta na parede do fundo, vista de frente por quem caminha para -z.
  const g = entity('a-entity', {position: `${d.x} ${y} ${d.z + (facing === 0 ? 0.02 : -0.02)}`, rotation: `0 ${facing === 0 ? 0 : 180} 0`}, exhibition);
  const w = d.width, frame = d.kind.startsWith('elevator') ? '#8d8f8a' : style.accent;
  box(g, [-w / 2 - 0.06, DOOR_HEIGHT / 2, 0.06], [0.12, DOOR_HEIGHT, 0.14], frame, {metal: 0.6, rough: 0.35});
  box(g, [w / 2 + 0.06, DOOR_HEIGHT / 2, 0.06], [0.12, DOOR_HEIGHT, 0.14], frame, {metal: 0.6, rough: 0.35});
  box(g, [0, DOOR_HEIGHT + 0.06, 0.06], [w + 0.24, 0.12, 0.14], frame, {metal: 0.6, rough: 0.35});
  const labels = {
    stairs: ['↓ ESCADA · ' + roomTag(layout.roomId + 1), (ROOM_NAMES[layout.roomId] || '') + ' · ' + (ROOM_YEARS[layout.roomId] || '')],
    down: [roomTag(layout.roomId + 1) + ' →', (ROOM_NAMES[layout.roomId] || '') + ' · ' + (ROOM_YEARS[layout.roomId] || '')],
    elevator: ['ELEVADOR ACESSÍVEL ↓ ' + roomTag(layout.roomId + 1), (ROOM_NAMES[layout.roomId] || '') + ' · ' + (ROOM_YEARS[layout.roomId] || '')],
    'elevator-up': ['ELEVADOR ACESSÍVEL ↑ ' + roomTag(layout.roomId - 1), (ROOM_NAMES[layout.roomId - 2] || '') + ' · ' + (ROOM_YEARS[layout.roomId - 2] || '')],
    up: ['↑ SUBIR · ' + roomTag(layout.roomId - 1), (ROOM_NAMES[layout.roomId - 2] || '') + ' · ' + (ROOM_YEARS[layout.roomId - 2] || '')],
    lobby: ['ENTRADA DO MUSEU', 'Voltar ao início'],
    finish: ['FIM DO PERCURSO', 'Voltar à entrada do museu']
  }[d.kind];
  const sign = textTexture([{text: labels[0], size: 46, bold: true, color: '#f3eee0', gap: 8}, {text: labels[1], size: 28, color: '#d7c493'}], {w: 900, h: 200, pad: 30, bg: INK, align: 'center'});
  plane(signs.parentNode === exhibition ? g : g, {position: `0 ${DOOR_HEIGHT + 0.42} .14`, width: Math.max(1.6, w), height: 0.36, src: sign, material: 'shader: flat; side: front'});
  const hit = plane(g, {position: `0 ${DOOR_HEIGHT / 2} .2`, width: w, height: DOOR_HEIGHT, material: 'shader: flat; color: #e8c77a; transparent: true; opacity: 0; depthWrite: false', class: 'gp-interactive'});
  onSelect(hit, () => clickDoor(d)); state.doorHits.set(d.id, hit); hoverHighlight(hit, {type: 'door', id: d.id});
  if (d.kind.startsWith('elevator')) {
    for (const s of [-1, 1]) box(g, [s * w / 4, DOOR_HEIGHT / 2, 0.03], [w / 2 - 0.02, DOOR_HEIGHT, 0.05], '#b9bcb6', {metal: 0.7, rough: 0.3});
    box(g, [w / 2 + 0.35, 1.1, 0.05], [0.16, 0.3, 0.04], '#2f3a35');
    entity('a-circle', {position: `${w / 2 + 0.35} 1.12 .08`, radius: 0.045, material: `shader: flat; color: ${style.light}`}, g);
    return;
  }
  // Folha articulada (abre ao interagir).
  const hinge = entity('a-entity', {position: `${-w / 2} 0 0.04`}, g);
  const leafW = d.kind === 'stairs' ? w : w;
  box(hinge, [leafW / 2, DOOR_HEIGHT / 2, 0], [leafW - 0.04, DOOR_HEIGHT - 0.04, 0.06], style.panel, {rough: 0.6});
  box(hinge, [leafW / 2, DOOR_HEIGHT * 0.62, 0.035], [leafW * 0.7, DOOR_HEIGHT * 0.5, 0.012], shadeHex(style.panel, 0.12));
  box(hinge, [leafW - 0.18, 1.05, 0.07], [0.05, 0.22, 0.05], BRASS, {metal: 0.7, rough: 0.3});
  state.doorLeaves.set(d.id, {hinge, target: state.open.has(d.id) ? 1 : 0, value: state.open.has(d.id) ? 1 : 0});
  if (d.kind === 'lobby' || d.kind === 'up' || d.kind === 'finish') entity('a-plane', {position: `0 ${DOOR_HEIGHT / 2} -.03`, width: w, height: DOOR_HEIGHT, material: 'shader: flat; color: #0e1512; side: double'}, g);
}

function buildDescent(walls, ceiling, signs, style, floorTex, glow) {
  const L = layout, x0 = L.stair.x0, x1 = L.stair.x1, cx = (x0 + x1) / 2, sw = x1 - x0;
  const stairs = entity('a-entity', {class: 'gp-stairs'}, exhibition);
  for (let k = 0; k < STAIR_STEPS; k++) {
    const top = -LEVEL_DROP * (k + 1) / STAIR_STEPS, z = L.zEnd - (k + 0.5) * STAIR_RUN;
    box(stairs, [cx, (top - LEVEL_DROP - 0.1) / 2, z], [sw, top + LEVEL_DROP + 0.1, STAIR_RUN], k % 2 ? STONE : shadeHex(STONE, -0.04), {rough: 0.85});
    box(stairs, [cx, top + 0.005, z + STAIR_RUN / 2 - 0.04], [sw, 0.012, 0.06], style.accent, {metal: 0.5, rough: 0.4});
  }
  const sLen = L.zEnd - L.landingZ1, sMid = (L.zEnd + L.landingZ1) / 2;
  for (const x of [x0 - 0.15, x1 + 0.15]) box(walls, [x, (STAIR_CEILING - LEVEL_DROP) / 2, sMid], [0.3, STAIR_CEILING + LEVEL_DROP, sLen], style.wall);
  for (const x of [x0 + 0.08, x1 - 0.08]) entity('a-cylinder', {position: `${x} ${0.9 - LEVEL_DROP / 2} ${sMid}`, rotation: `${90 - Math.atan2(LEVEL_DROP, sLen) * 180 / Math.PI} 0 0`, radius: 0.025, height: Math.hypot(sLen, LEVEL_DROP), material: `color: ${BRASS}; metalness: .7; roughness: .3`}, stairs);
  box(ceiling, [cx, STAIR_CEILING + 0.05, sMid], [sw + 0.6, 0.1, sLen + 0.02], '#f4efe3');
  // Patamar.
  const lx0 = L.landing.x0, lx1 = L.landing.x1, lMid = (L.landingZ0 + L.landingZ1) / 2, lLen = L.landingZ1 - L.landingZ0, lw = lx1 - lx0, ly = -LEVEL_DROP, top = ly + L.landing.ceiling;
  const lf = plane(exhibition, {position: `${(lx0 + lx1) / 2} ${ly + 0.002} ${lMid}`, rotation: '-90 0 0', width: lw, height: lLen, class: 'gp-interactive gp-floor', material: `shader: standard; roughness: .8; src: ${floorTex}; repeat: ${lw / 2} ${lLen / 2}`});
  lf.dataset.floor = 'landing';
  box(walls, [lx0 - 0.15, (ly + top) / 2, lMid], [0.3, top - ly, lLen + 0.3], style.wall);
  box(walls, [lx1 + 0.15, (ly + top) / 2, lMid], [0.3, top - ly, lLen + 0.3], style.wall);
  box(walls, [(lx0 + lx1) / 2, (ly + top) / 2, L.landingZ0 - 0.15], [lw + 0.6, top - ly, 0.3], style.wall);
  box(walls, [(lx0 + x0) / 2, (ly + top) / 2, L.landingZ1 + 0.15], [x0 - lx0, top - ly, 0.3], style.wall);
  box(walls, [(x1 + lx1) / 2, (ly + top) / 2, L.landingZ1 + 0.15], [lx1 - x1, top - ly, 0.3], style.wall);
  box(ceiling, [(lx0 + lx1) / 2, top + 0.05, lMid], [lw + 0.6, 0.1, lLen + 0.6], '#f4efe3');
  entity('a-cylinder', {position: `${(lx0 + lx1) / 2} ${top - 0.04} ${lMid}`, radius: 0.35, height: 0.05, material: `shader: flat; color: ${style.light}`}, exhibition);
  entity('a-light', {type: 'point', color: style.light, intensity: 0.8, distance: 7, position: `${(lx0 + lx1) / 2} ${top - 0.4} ${lMid}`, class: 'gp-accent-light'}, exhibition);
  const back = textTexture([{text: '↑ VOLTAR · SALA ' + String(L.roomId).padStart(2, '0'), size: 40, bold: true, color: '#f3eee0', gap: 6}, {text: 'Suba a escada para retornar', size: 26, color: '#d7c493'}], {w: 900, h: 180, pad: 28, bg: INK, align: 'center'});
  plane(signs, {position: `${(lx1 + x1) / 2 + 0.05} ${ly + 1.9} ${L.landingZ1 - 0.01}`, rotation: '0 180 0', width: 1.1, height: 0.24, src: back, material: 'shader: flat; side: front'});
}

/* ------------------------------------------------------------------ avatar e câmera */
function buildVisitor() {
  const THREE = window.AFRAME.THREE;
  if (avatar) { visitorEl.removeObject3D('mesh'); avatar.dispose(); }
  avatar = buildAvatar(THREE, avatarData || {});
  visitorEl.setObject3D('mesh', avatar.group);
  attachHeld();
  if (!nameTag) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    nameTag = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, depthTest: false, transparent: true}));
    nameTag.scale.set(0.9, 0.225, 1); nameTag.renderOrder = 10; nameTag.userData.canvas = c;
  }
  const c = nameTag.userData.canvas, ctx = c.getContext('2d'); ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = 'rgba(25,63,54,.88)'; roundRect(ctx, 40, 22, 432, 84, 42); ctx.fill(); ctx.strokeStyle = BRASS; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#f3eee0'; ctx.font = '600 46px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText((avatarData?.displayName || 'Visitante').slice(0, 18), 256, 66);
  nameTag.material.map.needsUpdate = true; nameTag.position.set(0, avatar.height + 0.28, 0);
  avatar.group.add(nameTag);
}
function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

function applyCutaway() {
  const iso = state.mode === 'iso';
  scene.querySelectorAll('.gp-ceiling').forEach(e => { e.object3D.visible = !iso; });
  scene.querySelectorAll('.gp-signs').forEach(e => { e.object3D.visible = !iso; });
  scene.querySelectorAll('.gp-walls').forEach(e => { e.object3D.scale.y = iso ? 0.22 : 1; });
  cameraEl?.setAttribute('camera', 'fov', FOV[state.mode]);
}

function tickVisitor(t, dt) {
  if (!layout || !avatar) return;
  if (scene.is('vr-mode')) { rig.object3D.position.set(state.pos.x, state.visY, state.pos.z); return; }
  // Giro de câmera pelo teclado.
  const turn = input.turn(); if (turn) state.yaw += turn * TURN_SPEED * dt;
  // Direção desejada: teclado/joystick ou caminho automático.
  const axis = input.axis(); let desired = {x: 0, z: 0};
  // Sentado: começar a andar faz o personagem levantar ao lado do banco.
  if (state.seated && Math.hypot(axis.forward, axis.right) > 0) standUp();
  if (state.seated) state.path = null;
  else if (Math.hypot(axis.forward, axis.right) > 0) { state.path = null; const d = moveDirection(axis, state.yaw); desired = {x: d.x * WALK_SPEED, z: d.z * WALK_SPEED}; }
  else if (state.path?.length && state.enabled) {
    const wp = state.path[0], dx = wp.x - state.pos.x, dz = wp.z - state.pos.z, dist = Math.hypot(dx, dz);
    if (dist < 0.18) { state.path.shift(); if (!state.path.length) { state.path = null; state.onArrive?.(); state.onArrive = null; } }
    else { const sp = Math.min(WALK_SPEED, dist * 4 + 0.6); desired = {x: dx / dist * sp, z: dz / dist * sp}; }
  }
  state.vel = stepVelocity(state.vel, desired, dt);
  const before = state.pos;
  const moved = moveVisitor(layout, before, state.vel.x * dt, state.vel.z * dt, state.open);
  const speed = Math.hypot(moved.x - before.x, moved.z - before.z) / dt;
  if (moved.blocked && state.path) { state.path = null; callbacks.notice?.('Caminho bloqueado. Use o teclado ou o joystick.'); }
  if (moved.blocked) state.vel = {x: 0, z: 0};
  state.pos = {x: moved.x, y: moved.y, z: moved.z};
  state.visY += (state.pos.y - state.visY) * Math.min(1, dt * 14);
  const seat = state.seated;
  if (seat) state.heading = deg(seat.facing);
  else if (state.mode === 'first') state.heading = state.yaw;
  else if (speed > 0.08) state.heading = turnToward(state.heading, headingFor(state.vel.x, state.vel.z), 10 * dt);
  // Sentado, o personagem fica sobre o banco; a posição de colisão continua ao lado dele.
  const shown = seat ? {x: seat.x, y: 0, z: seat.z} : {x: state.pos.x, y: state.visY, z: state.pos.z};
  avatar.group.position.set(0, 0, 0);
  visitorEl.object3D.position.set(shown.x, shown.y, shown.z);
  visitorEl.object3D.rotation.set(0, state.heading, 0);
  avatar.update(dt, seat ? 0 : speed / WALK_SPEED, {reducedMotion});
  // Câmera (olhos mais baixos quando sentado).
  const pose = cameraPose(state.mode, {x: shown.x, y: shown.y - (seat ? 0.45 : 0), z: shown.z}, state.yaw, state.pitch[state.mode], state.zoom[state.mode], layout.volume, state.open);
  if (!state.cam || reducedMotion) state.cam = {p: {...pose.position}, t: {...pose.target}};
  else { const k = Math.min(1, dt * (state.mode === 'first' ? 30 : 10)); for (const key of ['p', 't']) { const src = key === 'p' ? pose.position : pose.target; for (const a of ['x', 'y', 'z']) state.cam[key][a] += (src[a] - state.cam[key][a]) * k; } }
  // O grupo da entidade aponta +z para o alvo; a câmera olha para -z, por isso mira o ponto espelhado.
  const cam = cameraEl.object3D, P = state.cam.p, T = state.cam.t; cam.position.set(P.x, P.y, P.z); cam.lookAt(2 * P.x - T.x, 2 * P.y - T.y, 2 * P.z - T.z);
  visitorEl.object3D.visible = !pose.hideAvatar;
  if (fpModel) fpModel.group.visible = !!pose.hideAvatar && !!avatar?.holding;
  // Porta do compartimento do guarda-volumes.
  const ld = state.lockerDoor; if (ld && ld.value !== ld.target) { ld.value = reducedMotion ? ld.target : ld.value + Math.sign(ld.target - ld.value) * Math.min(Math.abs(ld.target - ld.value), dt * 3); ld.hinge.object3D.rotation.y = -deg(105) * ld.value; }
  // Portas animadas.
  for (const [, leaf] of state.doorLeaves) { if (leaf.value !== leaf.target) { leaf.value = reducedMotion ? leaf.target : leaf.value + Math.sign(leaf.target - leaf.value) * Math.min(Math.abs(leaf.target - leaf.value), dt * 2.4); leaf.hinge.object3D.rotation.y = -deg(100) * leaf.value; } }
  // Proximidade (com folga de tempo para não pesar).
  if (t - state.lastProbe > 120) {
    state.lastProbe = t;
    const near = state.seated ? {type: 'seated', index: state.seated.index} : nearestInteractable(layout, state.pos, state.mode === 'first' ? state.yaw : state.heading);
    const key = near ? near.type + ':' + (near.index ?? near.id) : '';
    if (key !== state.nearKey) {
      setHighlight(state.near, false);
      state.near = near; state.nearKey = key;
      setHighlight(near, true);
      callbacks.prompt?.(near ? promptFor(near) : null);
    }
    const zone = zoneAt(layout, state.pos);
    if (zone !== state.zone) { state.zone = zone; callbacks.location?.({zone, room: layout.roomId}); if (zone !== 'hall' && !layout.last) prepareNext(); }
  }
  if (quality === 'alta' && t - state.lastLight > 400) {
    state.lastLight = t;
    const sorted = layout.stations.map(s => ({s, d: Math.hypot(s.x - state.pos.x, s.z - state.pos.z)})).sort((a, b) => a.d - b.d);
    state.lights.forEach((l, i) => { const hit = sorted[i]; if (hit) { l.object3D.position.set(hit.s.x * 0.8, 3.1, hit.s.z); l.object3D.visible = true; } else l.object3D.visible = false; });
  }
}
function sitOn(bench) {
  if (!bench) return false;
  state.seated = bench; state.path = null; state.vel = {x: 0, z: 0};
  avatar?.setPose('sit'); state.nearKey = '';
  callbacks.prompt?.({text: 'Sentado no banco · ande para levantar', action: 'Levantar'});
  return true;
}
function standUp() {
  if (!state.seated) return false;
  state.seated = null; avatar?.setPose('stand'); state.nearKey = '';
  return true;
}
function promptFor(near) {
  if (state.seated) return {text: 'Sentado no banco · ande para levantar', action: 'Levantar'};
  if (near.type === 'bench') return {text: 'Banco', action: 'Sentar'};
  if (near.type === 'station') { const p = members[near.index]; return {text: p.name + ' · ' + p.years, action: 'Conhecer presidente'}; }
  if (near.type === 'quiz') return {text: 'Quiz desta sala · ' + (roomInfo?.name || '') + ' · ' + (roomInfo?.years || ''), action: 'Iniciar quiz'};
  if (near.type === 'object') { const o = objectById(near.id); return {text: (o ? o.title : 'Objeto') + ' · recriação ilustrativa', action: 'Examinar objeto'}; }
  if (near.type === 'locker') return {text: 'Guarda-volumes do museu · deixe ou retire itens do inventário', action: 'Abrir compartimento'};
  if (near.type === 'guide') { const g = guideByRoom(layout.roomId); return {text: (g ? g.short : 'Guia') + ' · guia histórico da sala (personagem educativa)', action: 'Conversar com o guia'}; }
  if (near.type === 'canteen') { const p = periodByRoom(layout.roomId), c = currencyById(p?.currency); return {text: 'Cantina da época · ' + (p?.refLabel || '') + ' · ' + (c ? c.name + ' (' + c.symbol + ')' : ''), action: 'Ver cardápio da época'}; }
  const door = layout.doors.find(d => d.id === near.id);
  const open = state.open.has(door.id);
  return {
    stairs: {text: open ? 'Fechar a porta da escada' : 'Abrir a porta da escada', action: open ? 'Fechar porta' : 'Abrir porta'},
    down: {text: 'Abrir a porta e seguir para a Sala ' + String(door.target).padStart(2, '0'), action: 'Entrar na sala'},
    elevator: {text: 'Elevador acessível para a Sala ' + String(door.target).padStart(2, '0'), action: 'Chamar elevador'},
    'elevator-up': {text: 'Elevador acessível para a Sala ' + String(door.target).padStart(2, '0'), action: 'Chamar elevador'},
    up: {text: 'Subir para a Sala ' + String(door.target).padStart(2, '0'), action: 'Subir'},
    lobby: {text: 'Voltar à entrada do museu', action: 'Sair da sala'},
    finish: {text: 'Fim do percurso · voltar à entrada', action: 'Concluir visita'}
  }[door.kind];
}
function prepareNext() {
  if (state.prepared || !callbacks.nextMembers) return; state.prepared = true;
  const next = callbacks.nextMembers(layout.roomId + 1);
  const run = () => { try { prepareBusts(window.AFRAME.THREE, next || []); } catch (e) { /* preparo é opcional */ } };
  (window.requestIdleCallback || (f => setTimeout(f, 200)))(run);
}

function activateDoor(door) {
  if (!door) return;
  if (door.kind === 'stairs') {
    const opening = !state.open.has(door.id);
    if (!opening && Math.abs(state.pos.z - door.z) < 0.9 && Math.abs(state.pos.x - door.x) < door.width / 2 + 0.4) { callbacks.notice?.('Saia do vão da porta antes de fechá-la.'); return; }
    if (opening) state.open.add(door.id); else state.open.delete(door.id);
    const leaf = state.doorLeaves.get(door.id); if (leaf) leaf.target = opening ? 1 : 0;
    state.nearKey = ''; callbacks.notice?.(opening ? 'Porta aberta. Desça a escada até o patamar.' : 'Porta fechada.');
    return;
  }
  const leaf = state.doorLeaves.get(door.id); if (leaf) leaf.target = 1;
  const travel = {
    down: {room: door.target, arrival: 'entry', via: 'stairs'},
    elevator: {room: door.target, arrival: 'entry', via: 'elevator'},
    up: {room: door.target, arrival: 'landing', via: 'stairs-up'},
    'elevator-up': {room: door.target, arrival: 'elevator', via: 'elevator'}
  }[door.kind];
  if (travel) { setMovement(false); callbacks.travel?.(travel); }
  else if (door.kind === 'lobby') callbacks.lobby?.();
  else if (door.kind === 'finish') callbacks.finish?.();
}
function clickDoor(door) {
  const d = Math.hypot(state.pos.x - door.x, state.pos.z - door.z), dy = Math.abs(state.pos.y - (door.y ?? 0));
  if (d < 3 && dy < 0.5) { activateDoor(door); return; }
  if (state.mode === 'iso') { walkTo({x: door.x, z: door.z + (door.facing === 0 ? 1 : -1)}, () => activateDoor(door)); return; }
  callbacks.notice?.('Aproxime-se da porta para abri-la.');
}
function clickBench(b) {
  const dx = Math.max(0, Math.abs(state.pos.x - b.x) - b.width / 2), dz = Math.max(0, Math.abs(state.pos.z - b.z) - b.depth / 2);
  if (Math.hypot(dx, dz) < 1.2) { sitOn(b); return; }
  // Na visão elevada, caminha até o lado do corredor e senta.
  if (state.mode === 'iso') { walkTo({x: b.x + (b.x < 0 ? 1 : -1) * (b.width / 2 + 0.55), z: b.z}, () => sitOn(b)); return; }
  callbacks.notice?.('Aproxime-se do banco para sentar.');
}
function walkTo(point, onArrive) {
  const path = findPath(layout, state.pos, point, state.open);
  if (!path) { callbacks.notice?.('Não há caminho livre até esse ponto.'); return false; }
  state.path = path; state.onArrive = onArrive || null; return true;
}

/** Interação por tecla, botão ou toque: abre a peça ou a porta mais próxima. */
export function interact() {
  if (!state.enabled) return false;
  // Uma interação por vez: tecla e clique quase simultâneos não acionam duas vezes.
  if (!claimInteraction()) return false;
  if (state.seated) { standUp(); return true; }
  const near = state.near;
  if (near?.type === 'bench') return sitOn(layout.benches[near.index]);
  if (!near) { callbacks.notice?.('Aproxime-se de um busto, de uma porta, do totem do quiz, da cantina, de uma vitrine ou do guia da sala para interagir.'); return false; }
  if (near.type === 'station') { const p = members[near.index]; state.selectedBust = p.id; callbacks.detail(p.id); return true; }
  if (near.type === 'quiz') { openQuiz(); return true; }
  if (near.type === 'canteen') { openCanteen(); return true; }
  if (near.type === 'guide') { openGuide(); return true; }
  if (near.type === 'object') { openObject(near.id); return true; }
  if (near.type === 'locker') { openLocker(); return true; }
  activateDoor(layout.doors.find(d => d.id === near.id)); return true;
}

function bindControls() {
  const canvas = scene.canvas; canvas.style.touchAction = 'none';
  const pointers = new Map(); let pinch = 0;
  canvas.addEventListener('pointerdown', e => { pointers.set(e.pointerId, {x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY}); dragged = false; if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } try { canvas.setPointerCapture?.(e.pointerId); } catch { /* ponteiro já liberado */ } });
  canvas.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId); if (!p || !state.enabled) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 7) dragged = true;
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) zoomBy((pinch - d) * (state.mode === 'iso' ? 0.04 : 0.015)); pinch = d; return; }
    if (!dragged) return;
    state.yaw -= dx * 0.0055;
    if (state.mode !== 'iso') state.pitch[state.mode] = clampPitch(state.mode, state.pitch[state.mode] + dy * 0.0045);
    else state.pitch.iso = clampPitch('iso', state.pitch.iso + dy * 0.003);
  });
  const end = e => { pointers.delete(e.pointerId); if (pointers.size < 2) pinch = 0; setTimeout(() => { if (!pointers.size) dragged = false; }, 0); };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('lostpointercapture', end);
  canvas.addEventListener('wheel', e => { if (!state.enabled) return; e.preventDefault(); zoomBy(e.deltaY * (state.mode === 'iso' ? 0.01 : 0.004)); }, {passive: false});
  const blocked = () => !state.enabled || document.querySelector('dialog[open]') || inputGate();
  window.addEventListener('keydown', e => {
    if (e.code === 'Escape') closeXR();
    if (isTypingTarget(e.target) || blocked()) return;
    if (input.press(e.code)) { if (e.code.startsWith('Arrow')) e.preventDefault(); return; }
    const host = $('scene-container');
    const sceneFocused = e.target === document.body || e.target === document.documentElement || (e.target instanceof Node && !!host?.contains(e.target));
    const key = interactionKeyAction(e, {enabled: state.enabled, blocked: false, sceneFocused});
    if (key.preventDefault) e.preventDefault();
    // A ativação nativa de botões pelo Espaço/Enter acontece também ao soltar a tecla:
    // o keyup correspondente é consumido para não acionar o botão da janela que acabou de abrir.
    if (key.interact) { swallowKeyUp = e.code; interact(); return; }
    if (['KeyE', 'Space', 'Enter', 'NumpadEnter'].includes(e.code)) return;
    if (e.code === 'KeyC') callbacks.mode?.(nextMode(state.mode));
    else if (e.code === 'KeyZ' && state.selectedBust) rotateBust(state.selectedBust, -15);
    else if (e.code === 'KeyX' && state.selectedBust) rotateBust(state.selectedBust, 15);
    else if ((e.code === 'Equal' || e.code === 'NumpadAdd')) zoomBy(-0.6);
    else if ((e.code === 'Minus' || e.code === 'NumpadSubtract')) zoomBy(0.6);
  });
  window.addEventListener('keyup', e => { if (swallowKeyUp && e.code === swallowKeyUp) { swallowKeyUp = null; e.preventDefault(); e.stopPropagation(); } }, true);
  window.addEventListener('keyup', e => input.release(e.code));
  window.addEventListener('blur', () => input.clear());
  document.addEventListener('visibilitychange', () => { if (document.hidden) input.clear(); });
  // Clique no piso: caminhar até o ponto (visão elevada).
  exhibitionFloorClicks();
}
function exhibitionFloorClicks() {
  scene.addEventListener('click', e => {
    if (dragged || state.mode !== 'iso' || !state.enabled) return;
    const el = e.target; if (!el?.classList?.contains('gp-floor')) return;
    const pt = e.detail?.intersection?.point; if (!pt) return;
    walkTo({x: pt.x, z: pt.z});
  });
}
/** A-Frame só redimensiona no evento da janela; a área 3D também muda com o layout,
 * a rotação do aparelho e o teclado virtual. Ajusta câmera e renderização a cada mudança. */
function watchSize() {
  const host = $('scene-container'); let raf = 0;
  const fit = () => { raf = 0; if (!scene || isXR()) return; try { scene.resize(); } catch { /* cena ainda montando */ } };
  const queue = () => { if (!raf) raf = requestAnimationFrame(fit); };
  if (window.ResizeObserver && host) new ResizeObserver(queue).observe(host);
  window.visualViewport?.addEventListener('resize', queue);
  window.addEventListener('orientationchange', () => setTimeout(queue, 250));
}
function zoomBy(delta) { if (state.mode === 'first') return; state.zoom[state.mode] = clampZoom(state.mode, state.zoom[state.mode] + delta); }

/* ------------------------------------------------------------------ API */
export function initializeScene(handlers, list, room = null, options = {}) {
  callbacks = handlers; members = list; roomInfo = room; avatarData = options.avatar || null;
  if (options.mode && CAMERA_MODES.includes(options.mode)) state.mode = options.mode;
  reducedMotion = motionOverride ?? !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  quality = options.quality || (matchMedia?.('(pointer: coarse)').matches ? 'baixa' : 'alta');
  if (!window.AFRAME) { callbacks.error('A biblioteca da sala 3D não carregou. Você pode explorar todos os painéis em texto.'); return; }
  const gl = document.createElement('canvas'); if (!gl.getContext('webgl2') && !gl.getContext('webgl')) { callbacks.error('O dispositivo não disponibilizou WebGL. A coleção em texto continua acessível.'); return; }
  register();
  scene = entity('a-scene', {embedded: '', renderer: `antialias: ${quality === 'alta'}; colorManagement: true; sortTransparentObjects: true; maxCanvasWidth: 1920; maxCanvasHeight: 1920`, 'vr-mode-ui': 'enabled: false', 'device-orientation-permission-ui': 'enabled: false', 'loading-screen': 'enabled: false', webxr: 'referenceSpaceType: local-floor; optionalFeatures: local-floor, bounded-floor', background: 'color: #20302a'}, $('scene-container'));
  assets = entity('a-assets', {timeout: 15000}, scene);
  rig = entity('a-entity', {id: 'camera-rig', position: '0 0 0'}, scene);
  cameraEl = entity('a-entity', {id: 'visitor-camera', camera: `fov: ${FOV[state.mode]}; near: .05; far: 120`}, rig);
  visitorEl = entity('a-entity', {id: 'visitor-avatar', 'gp-visitor': ''}, scene);
  entity('a-entity', {id: 'mouse-cursor', cursor: 'rayOrigin: mouse; fuse: false', raycaster: 'objects: .gp-interactive; far: 60'}, scene);
  entity('a-entity', {'laser-controls': 'hand: right; model: false', raycaster: 'objects: .gp-interactive; far: 24; lineColor: #c9af76'}, rig);
  entity('a-entity', {'laser-controls': 'hand: left; model: false', raycaster: 'objects: .gp-interactive; far: 24; lineColor: #c9af76'}, rig);
  const gaze = entity('a-entity', {id: 'gaze-cursor', position: '0 0 -1', geometry: 'primitive: ring; radiusInner: 0.008; radiusOuter: 0.012', material: 'color: #d4b879; shader: flat', visible: false, raycaster: 'objects: .gp-interactive; far: 24; enabled: false'}, cameraEl);
  for (let i = 0; i < 2; i++) state.lights.push(entity('a-light', {type: 'point', color: '#ffdcaa', intensity: 0.9, distance: 6.5, decay: 1.6, visible: false}, scene));
  buildExhibition('entry');
  // Perda do contexto WebGL (driver, GPU ou economia de energia): o visitante é
  // avisado e recebe uma saída; a restauração devolve a sala quando possível.
  scene.addEventListener('webglcontextlost', evt => { evt.preventDefault(); callbacks.contextLost?.(); }, true);
  scene.addEventListener('webglcontextrestored', () => { applyQualitySettings(); callbacks.contextRestored?.(); }, true);
  const onReady = () => {
    setupEnvironment(); setQuality(quality); buildVisitor(); applyCutaway(); bindControls(); watchSize();
    callbacks.ready();
  };
  scene.addEventListener('loaded', onReady, {once: true}); if (scene.hasLoaded) onReady();
  scene.addEventListener('render-target-loaded', () => callbacks.rendered?.(), {once: true});
  scene.addEventListener('enter-vr', () => {
    currentMode = 'vr'; $('mouse-cursor').setAttribute('raycaster', 'enabled', false); input.clear();
    cameraEl.object3D.position.set(0, 0, 0); cameraEl.object3D.rotation.set(0, 0, 0);
    gaze.setAttribute('visible', true); gaze.setAttribute('cursor', 'fuse: true; fuseTimeout: 1800'); gaze.setAttribute('raycaster', 'enabled', true);
    callbacks.xr(true);
  });
  scene.addEventListener('exit-vr', () => { currentMode = 'desktop'; rig.object3D.position.set(0, 0, 0); $('mouse-cursor').setAttribute('raycaster', 'enabled', true); gaze.setAttribute('visible', false); gaze.removeAttribute('cursor'); gaze.setAttribute('raycaster', 'enabled', false); closeXR(); state.cam = null; callbacks.xr(false); });
}
function setupEnvironment() {
  // Ambiente de reflexo leve (gradiente quente) para o bronze não ficar escuro.
  const THREE = window.AFRAME.THREE, renderer = scene.renderer;
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#fff6e0'); gr.addColorStop(0.45, '#cbb894'); gr.addColorStop(0.55, '#5a5040'); gr.addColorStop(1, '#2a2620'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#ffffff'; for (const x of [30, 100, 170, 230]) g.fillRect(x, 10, 18, 8);
  const tex = new THREE.CanvasTexture(c); tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.SRGBColorSpace;
  const pm = new THREE.PMREMGenerator(renderer); scene.object3D.environment = pm.fromEquirectangular(tex).texture; tex.dispose(); pm.dispose();
}

function buildExhibition(arrival = 'entry') {
  exhibition = entity('a-entity', {id: 'active-exhibition'}, scene);
  layout = roomLayout({roomId: roomInfo?.id || 1, count: members.length});
  const spawn = layout.spawns[arrival] || layout.spawns.entry;
  state.open = new Set(spawn.open); state.doorLeaves.clear(); state.stationRings = []; state.benchSeats = []; state.doorHits.clear(); state.objectRings.clear(); state.prepared = false;
  buildRoom();
  placeVisitor(spawn);
  applyQualitySettings();
}
/** Libera geometrias, materiais e texturas da sala montada (mantém os bustos revisados). */
function disposeExhibition() {
  if (!exhibition) return;
  const textures = new Set(), materials = new Set(), geometries = new Set();
  exhibition.object3D.traverse(o => { if (o.isMesh) { if (!o.geometry?.userData?.keep) geometries.add(o.geometry); for (const m of (Array.isArray(o.material) ? o.material : [o.material])) { if (m && !m.userData?.keep) { materials.add(m); if (m.map) textures.add(m.map); } } } });
  exhibition.remove(); geometries.forEach(g => g?.dispose()); materials.forEach(m => m.dispose()); textures.forEach(t => t.dispose());
  exhibition = null;
}
function placeVisitor(spawn) {
  standUp();
  const p = safePosition(layout, {x: spawn.x, z: spawn.z}, state.open);
  state.pos = {x: p.x, y: p.y, z: p.z}; state.visY = p.y; state.vel = {x: 0, z: 0}; state.path = null;
  state.heading = deg(spawn.yaw); state.yaw = deg(spawn.yaw); state.cam = null; state.near = null; state.nearKey = ''; callbacks?.prompt?.(null); state.zone = zoneAt(layout, state.pos);
  input.clear();
}

export function switchRoom(list, room, {arrival = 'entry'} = {}) {
  if (!scene || !assets) return false; closeXR(); state.selectedBust = null; setMovement(false);
  disposeExhibition();
  assets.querySelectorAll('canvas,img[data-portrait]').forEach(e => e.remove());
  members = list; roomInfo = room;
  // Libera bustos de salas distantes; a sala seguinte é preparada ao chegar à escada.
  retainBusts(list.map(p => p.id));
  buildExhibition(arrival);
  // Reaplica o corte da visão elevada quando as entidades novas forem carregadas.
  setTimeout(applyCutaway, 0); exhibition.addEventListener('loaded', applyCutaway, {once: true});
  return true;
}

export function setCameraMode(mode) { if (!CAMERA_MODES.includes(mode)) return state.mode; state.mode = mode; state.path = null; if (mode === 'first') state.yaw = state.heading; applyCutaway(); return mode; }
export function getCameraMode() { return state.mode; }
/** Movimento reduzido escolhido nas configurações (vence a preferência do sistema). */
let motionOverride = null;
export function setReducedMotion(on) { motionOverride = on === null ? null : !!on; reducedMotion = motionOverride ?? !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; return reducedMotion; }
export function setQuality(q, {rebuild = false, detail = 1} = {}) {
  quality = (q === 'baixa' || q === 'light') ? 'baixa' : 'alta';
  qualityDetail = Math.min(1, Math.max(0.5, Number(detail) || 1));
  // Escala das texturas só vale para a sala montada a seguir (reconstrução).
  texScale = quality === 'alta' ? 1 : 0.6;
  applyQualitySettings();
  if (rebuild) rebuildRoom();
  return quality;
}
export function getQuality() { return quality; }

/** Resolução interna do canvas. O modo Leve limita o total de pixels
 * renderizados (aparelho grande não recebe mais pixels do que o orçamento
 * permite) e o `detail` (0,5–1) é o ajuste fino que o modo Automático
 * reduz primeiro, antes de trocar de nível. */
function renderPixelRatio() {
  const dpr = window.devicePixelRatio || 1;
  let ratio = quality === 'alta' ? Math.min(dpr, 1.75) : Math.min(dpr, 1);
  const host = $('scene-container');
  const w = host?.clientWidth || window.innerWidth || 1;
  const h = host?.clientHeight || window.innerHeight || 1;
  const budget = quality === 'alta' ? 2600000 : 1280000; // ≈1280×1000 no Leve
  const pixels = w * h * ratio * ratio;
  if (pixels > budget) ratio *= Math.sqrt(budget / pixels);
  ratio *= qualityDetail;
  return Math.max(0.4, Math.round(ratio * 100) / 100);
}

/** Ajustes de baixo custo aplicados na hora: pixels, luzes e brilhos do chão. */
function applyQualitySettings() {
  const high = quality === 'alta';
  const r = scene?.renderer; if (r) r.setPixelRatio(renderPixelRatio());
  state.lights.forEach(l => { if (l.object3D) l.object3D.visible = false; l.setAttribute('visible', high); });
  if (exhibition) {
    exhibition.querySelectorAll('.gp-glow').forEach(e => { if (e.object3D) e.object3D.visible = high; });
    exhibition.querySelectorAll('.gp-accent-light').forEach(e => { if (e.object3D) e.object3D.visible = high; });
  }
}

/** Reconstrói a sala atual preservando posição, câmera e portas abertas.
 * É assim que texturas menores e o guia simplificado entram em vigor na hora. */
export function rebuildRoom() {
  if (!scene || !assets || !exhibition || !layout) return false;
  const keep = {x: state.pos.x, y: state.pos.y, z: state.pos.z, heading: state.heading, yaw: state.yaw, open: [...state.open]};
  disposeExhibition();
  assets.querySelectorAll('canvas,img[data-portrait]').forEach(e => e.remove());
  buildExhibition('entry');
  state.pos = {x: keep.x, y: keep.y, z: keep.z}; state.visY = keep.y;
  state.heading = keep.heading; state.yaw = keep.yaw; state.open = new Set(keep.open);
  state.zone = zoneAt(layout, state.pos); state.path = null; state.vel = {x: 0, z: 0}; state.cam = null; state.near = null; state.nearKey = '';
  applyQualitySettings();
  setTimeout(applyCutaway, 0); exhibition.addEventListener('loaded', applyCutaway, {once: true});
  return true;
}

/** Pausa e retoma a sala 3D (Modo 2D em uso, aba oculta, recuperação). */
export function pauseScene() { try { scene?.pause?.(); } catch { /* cena indisponível */ } return !!scene; }
export function resumeScene() { try { scene?.play?.(); applyQualitySettings(); } catch { /* cena indisponível */ } return !!scene; }
export function isSceneReady() { return !!scene?.hasLoaded; }
/** Estado da renderização para testes, diagnóstico e o painel de configurações. */
export function getQualityInfo() {
  const r = scene?.renderer;
  return {quality, texScale, pixelRatio: r?.getPixelRatio?.() ?? null, canvas: scene?.canvas ? {width: scene.canvas.width, height: scene.canvas.height} : null, paused: !!scene && scene.isPlaying === false};
}
export function setJoystick(x, y) { input.setJoystick(x, y); }
/** Giro contínuo da câmera (analógico direito do controle): valores de -1 a 1 por segundo. */
export function lookBy(dx, dy, dt) {
  if (!state.enabled) return;
  state.yaw -= dx * 2.4 * dt;
  state.pitch[state.mode] = clampPitch(state.mode, state.pitch[state.mode] + dy * 1.6 * dt);
}
export function zoomCamera(delta) { zoomBy(delta); }
export function getVisitorState() { return {pos: {...state.pos}, heading: state.heading, yaw: state.yaw, mode: state.mode, open: [...state.open], zone: state.zone, seated: state.seated ? state.seated.index : null, near: state.near ? {...state.near} : null, held: state.heldIcon, room: layout?.roomId, path: state.path ? state.path.length : 0}; }
/* ------------------------------------------------------------------ item na mão */
// O item fica na mão direita do avatar (avatar-model.js) e, em primeira pessoa,
// uma cópia aparece no canto da visão. Formas e pegadas: collectibles.js / held-pose.js.
let heldModel = null, fpModel = null;
function disposeHeld() {
  if (heldModel) { avatar?.setHeldObject(null); heldModel.dispose(); heldModel = null; }
  if (fpModel) { fpModel.group.parent?.remove(fpModel.group); fpModel.dispose(); fpModel = null; }
}
function attachHeld() {
  if (!avatar) return;
  const T = window.AFRAME.THREE;
  disposeHeld();
  const shape = state.heldIcon; if (!shape || !HOLD_SHAPES[shape]) return;
  heldModel = buildHeldModel(T, shape, {detail: quality === 'alta' ? 1 : 0});
  avatar.setHeldObject(heldModel.group, HOLD_SHAPES[shape].grip);
  fpModel = buildHeldModel(T, shape, {detail: 0});
  // Primeira pessoa: canto inferior direito, inclinado para o visitante.
  fpModel.group.position.set(0.2, -0.24, -0.5); fpModel.group.rotation.set(0.55, -0.35, 0); fpModel.group.visible = false;
  cameraEl?.object3D.add(fpModel.group);
}
function actionTiming() { return actionDuration({reducedMotion, quality}); }
/**
 * Item que o personagem segura (forma de collectibles.js) ou nada.
 * animate: 'draw' (tira da bolsa), 'stow' (guarda) ou nenhum. onDone é chamado
 * quando a animação termina (na hora, com movimento reduzido).
 */
export function setHeldItem(shape, {animate = null, onDone, target: where = null} = {}) {
  const next = shape && HOLD_SHAPES[shape] ? shape : null;
  const target = where && STOW_TARGETS[where] ? where : stowTarget(avatarData);
  if (!avatar || !scene?.hasLoaded) { state.heldIcon = next; onDone?.(); return {animated: false, target}; }
  const duration = actionTiming();
  state.actionTarget = target;
  if (!next) {
    if (!state.heldIcon) { onDone?.(); return {animated: false, target}; }
    if (animate === 'stow' && duration > 0) {
      avatar.play('stow', {target, duration, onHide: () => { if (fpModel) fpModel.group.visible = false; }, onDone: () => { state.heldIcon = null; disposeHeld(); onDone?.(); }});
      return {animated: true, target, duration};
    }
    state.heldIcon = null; disposeHeld(); onDone?.(); return {animated: false, target};
  }
  state.heldIcon = next; attachHeld();
  if (animate === 'draw' && duration > 0) { avatar.play('draw', {target, duration, grip: HOLD_SHAPES[next].grip, onDone}); return {animated: true, target, duration}; }
  onDone?.(); return {animated: false, target};
}
/** Diagnóstico para testes de navegador: onde está o item em relação ao corpo e à mão. */
export function heldItemDebug() {
  if (!avatar || !heldModel) return {held: state.heldIcon, attached: false};
  const T = window.AFRAME.THREE, v = new T.Vector3(), h = new T.Vector3();
  heldModel.group.getWorldPosition(v); avatar.hand.getWorldPosition(h);
  const local = visitorEl.object3D.worldToLocal(v.clone()), handLocal = visitorEl.object3D.worldToLocal(h.clone());
  return {held: state.heldIcon, attached: true, visible: avatar.holding, acting: avatar.acting, grip: avatar.grip, item: local, hand: handLocal, distance: v.distanceTo(h), firstPerson: !!fpModel?.group.visible, target: state.actionTarget || stowTarget(avatarData), targetLabel: STOW_TARGETS[state.actionTarget || stowTarget(avatarData)].label};
}
export function applyVisitorAvatar(data) { avatarData = data; if (scene?.hasLoaded && visitorEl) buildVisitor(); }
export function setMovement(enabled) { state.enabled = !!enabled && currentMode !== 'vr'; input.setEnabled(state.enabled); if (!state.enabled) { state.vel = {x: 0, z: 0}; state.path = null; } }
export function isXR() { return !!scene?.is('vr-mode'); }
export function goHome() { if (!layout) return false; placeVisitor(layout.spawns.entry); callbacks.location?.(null); return true; }
export function goTo(id) {
  if (!layout) return false; closeXR();
  const i = members.findIndex(p => p.id === id); if (i < 0) return goHome();
  const s = layout.stations[i]; placeVisitor({x: s.view.x, z: s.view.z, yaw: s.heading, open: [...state.open]});
  state.selectedBust = id; callbacks.location?.(members[i]); return true;
}
export function rotateBust(id, delta = 30) { const target = document.getElementById('bust-' + id); if (!target) return false; state.selectedBust = id; const rotation = target.getAttribute('rotation'); target.setAttribute('rotation', {x: 0, y: (rotation.y + delta) % 360, z: 0}); return true; }
export function resetBust(id) { const target = document.getElementById('bust-' + id); if (target) target.setAttribute('rotation', '0 0 0'); }

function placeOverlay() {
  closeXR(); overlay = entity('a-entity', {id: 'xr-info'}, scene);
  const T = window.AFRAME.THREE, v = new T.Vector3(), dir = new T.Vector3(); cameraEl.object3D.getWorldPosition(v); cameraEl.getObject3D('camera').getWorldDirection(dir); dir.y = 0; dir.normalize();
  overlay.object3D.position.copy(v).addScaledVector(dir, 2.8); overlay.object3D.position.y = v.y + 0.1; overlay.object3D.lookAt(v.x, v.y + 0.1, v.z); overlay.object3D.scale.set(0.75, 0.75, 0.75);
  return overlay;
}
export function closeXR() { if (overlay) { overlay.object3D.traverse(o => { if (o.isMesh) { o.geometry?.dispose(); const mats = Array.isArray(o.material) ? o.material : [o.material]; mats.forEach(m => { m?.map?.dispose(); m?.dispose(); }); } }); overlay.remove(); overlay = null; assets.querySelectorAll('[data-xr-transient]').forEach(c => c.remove()); } }
export function showXRDetail(p, index) {
  const root = placeOverlay();
  const tex = textTexture([{text: p.era.toUpperCase(), size: 23, color: '#8a754f', gap: 15}, {text: p.name, size: 57, serif: true, gap: 8}, {text: p.years, size: 31, color: '#8a754f', gap: 25}, {text: p.summary, size: 31, lineHeight: 42, gap: 20}, {text: p.milestone, size: 32, serif: true, gap: 12}, {text: p.detail, size: 27, lineHeight: 35}], {w: 1100, h: 1100, pad: 55});
  plane(root, {position: '0 .2 0', width: 3.4, height: 3.4, src: tex});
  button(root, 'OUVIR HISTÓRIA', '0 -2.2 .02', 2.5, 0.3, () => callbacks.narrate?.(p));
  button(root, '← ANTERIOR', '-1.15 -1.8 .02', 1.04, 0.25, () => callbacks.detail(members[(index + members.length - 1) % members.length].id));
  button(root, 'FECHAR', '0 -1.8 .02', 1, 0.25, () => closeXR(), {dark: true});
  button(root, 'PRÓXIMO →', '1.15 -1.8 .02', 1.04, 0.25, () => callbacks.detail(members[(index + 1) % members.length].id));
}
export function showXRQuiz(qs, handlers) {
  const root = placeOverlay();
  if (qs.complete) {
    const tex = textTexture([{text: 'REVISÃO CONCLUÍDA', size: 29, color: '#8a754f'}, {text: `${qs.score} de ${qs.total} acertos`, size: 64, serif: true}, {text: 'Você pode revisitar os painéis e tentar novamente. O quiz é uma revisão, não uma avaliação escolar.', size: 35, lineHeight: 49}], {w: 1100, h: 700, pad: 60});
    plane(root, {width: 3.4, height: 2.16, src: tex}); button(root, 'REFAZER QUIZ', '-.87 -1.35 .02', 1.6, 0.38, handlers.restart, {dark: true}); button(root, 'VOLTAR À SALA', '.87 -1.35 .02', 1.6, 0.38, closeXR); return;
  }
  const q = qs.current, feedback = qs.answered ? ((qs.answers[qs.index] === q.answer ? 'Resposta correta. ' : 'Resposta incorreta. ') + q.explanation) : 'Selecione uma alternativa para responder.';
  const tex = textTexture([{text: `QUESTÃO ${qs.index + 1} DE ${qs.total}`, size: 25, color: '#8a754f'}, {text: q.question, size: 43, serif: true, lineHeight: 55}], {w: 1100, h: 390, pad: 48});
  plane(root, {position: '0 1.05 0', width: 3.4, height: 1.2, src: tex});
  // Até quatro alternativas, empilhadas acima do retorno.
  q.options.forEach((o, i) => button(root, `${String.fromCharCode(65 + i)}  ·  ${o}`, `0 ${0.26 - i * 0.38} .02`, 3.4, 0.34, () => handlers.answer(i), {dark: qs.answered && i === q.answer}));
  const feed = textTexture([{text: feedback, size: 28, lineHeight: 37}], {w: 1100, h: 280, pad: 35}); plane(root, {position: '0 -1.53 0', width: 3.4, height: 0.87, src: feed});
  button(root, 'VOLTAR À SALA', '-.9 -2.16 .03', 1.55, 0.32, closeXR);
  if (qs.answered) button(root, qs.index === qs.total - 1 ? 'VER RESULTADO' : 'PRÓXIMA →', '.9 -2.16 .03', 1.55, 0.32, handlers.next, {dark: true});
}
export async function enterXR() { if (!scene) throw new Error('A sala ainda não está pronta.'); await scene.enterVR(); }
export async function supportsXR() { try { return !!(navigator.xr && await navigator.xr.isSessionSupported('immersive-vr')); } catch { return false; } }
export async function toggleFullscreen() { const el = document.querySelector('.gallery'); if (document.fullscreenElement) await document.exitFullscreen(); else if (el.requestFullscreen) await el.requestFullscreen(); else throw new Error('Tela cheia não disponível neste navegador.'); }
export function getScene() { return scene; }
export function showXRNarration(p, caption, handlers) {
  if (!isXR()) return; const root = placeOverlay();
  const tex = textTexture([{text: p.name, size: 53, serif: true}, {text: 'DRAMATIZAÇÃO EDUCATIVA · VOZ SINTÉTICA', size: 24, color: '#8a754f'}, {text: caption, size: 36, lineHeight: 49}], {w: 1100, h: 700, pad: 55});
  plane(root, {width: 3.4, height: 2.16, src: tex}); button(root, 'PAUSAR', '-1.15 -1.4 .02', 1.04, 0.32, handlers.pause); button(root, 'CONTINUAR', '0 -1.4 .02', 1.04, 0.32, handlers.play); button(root, 'VOLTAR', '1.15 -1.4 .02', 1.04, 0.32, handlers.back);
}
export {isWalkable};
