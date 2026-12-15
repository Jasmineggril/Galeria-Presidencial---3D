/** Prévia 3D girável de um objeto, usada no inventário e na ficha do objeto.
 *
 * Um renderizador pequeno e próprio (não interfere na cena principal): o
 * objeto gira devagar, pode ser arrastado com o mouse ou o dedo e girado
 * pelos botões ↺ ↻ (teclado e leitores de tela). Com movimento reduzido, não
 * gira sozinho. Sem WebGL, devolve null e quem chamou mostra a alternativa.
 */
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };

/**
 * Monta a prévia em `stage`. `object` é um THREE.Object3D (já montado);
 * `dispose` libera geometrias e materiais dele. Devolve {dispose} ou null.
 */
export function mountPreview(stage, {THREE: T, object, dispose: disposeObject = () => {}, reducedMotion = false, tilt = -0.35} = {}) {
  if (!T || !object) return null;
  const canvas = document.createElement('canvas'); let gl = null;
  try { gl = canvas.getContext('webgl2') || canvas.getContext('webgl'); } catch { gl = null; }
  if (!gl) return null;
  stage.append(canvas);
  const renderer = new T.WebGLRenderer({canvas, context: gl, antialias: true, alpha: true});
  renderer.outputColorSpace = T.SRGBColorSpace; renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const sc = new T.Scene(); sc.add(new T.HemisphereLight('#fff6e4', '#5a5040', 1.3));
  const key = new T.DirectionalLight('#ffe8c8', 1.7); key.position.set(1, 2, 2); sc.add(key);
  const pivot = new T.Group(); sc.add(pivot);
  object.position.set(0, 0, 0); object.rotation.set(0, 0, 0); object.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(object), size = box.getSize(new T.Vector3()), center = box.getCenter(new T.Vector3());
  object.position.sub(center); pivot.add(object);
  pivot.scale.setScalar(1 / Math.max(size.x, size.y, size.z, 0.01));
  const cam = new T.PerspectiveCamera(32, 1, 0.05, 20); cam.position.set(0, 0.9, 2.1); cam.lookAt(0, 0, 0);
  const st = {raf: 0, angle: 0.6, tilt, drag: null, last: performance.now(), alive: true};
  const resize = () => { const w = stage.clientWidth || 260, h = stage.clientHeight || 200; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  resize();
  const loop = now => {
    if (!st.alive) return; const dt = Math.min(0.05, (now - st.last) / 1000); st.last = now;
    if (!reducedMotion && !st.drag) st.angle += dt * 0.5;
    pivot.rotation.set(st.tilt, st.angle, 0); renderer.render(sc, cam);
    st.raf = requestAnimationFrame(loop);
  };
  st.raf = requestAnimationFrame(loop);
  canvas.addEventListener('pointerdown', e => { st.drag = {x: e.clientX, y: e.clientY}; canvas.setPointerCapture?.(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!st.drag) return; st.angle += (e.clientX - st.drag.x) * 0.012; st.tilt = Math.max(-1.2, Math.min(1.2, st.tilt + (e.clientY - st.drag.y) * 0.008)); st.drag = {x: e.clientX, y: e.clientY}; });
  const end = () => { st.drag = null; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  const turn = el('div', undefined, 'inventory-turn');
  const tb = (label, aria, d) => { const b = el('button', label, 'tool-button'); b.type = 'button'; b.setAttribute('aria-label', aria); b.onclick = () => { st.angle += d; }; return b; };
  turn.append(tb('↺', 'Girar para a esquerda', -0.5), tb('↻', 'Girar para a direita', 0.5));
  stage.append(turn);
  return {
    get angle() { return st.angle; },
    dispose() {
      if (!st.alive) return; st.alive = false; cancelAnimationFrame(st.raf);
      disposeObject(); renderer.dispose(); renderer.forceContextLoss?.();
    }
  };
}
