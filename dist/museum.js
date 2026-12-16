import {TalkingBustView} from './talking-bust.js';
import {DATA_SOURCES} from './public-data.js';
import {CATALOG,ROOMS,SPECIALS} from './catalog.js';
import {createQuizUI} from './quiz-ui.js';
import {createCanteenUI} from './canteen-ui.js';
import {reward,loadWallet} from './wallet-store.js';
import {rewardFor,formatMoney} from './wallet.js';
import {periodByRoom,currencyById,transitionText,menuItem} from './history-data.js';
import {TEAM} from './content.js';
import {registerCatalogBusts} from './catalog-busts.js';
import {getBustReference} from './bustos-referencias/bustos.js';
import {AudioGuide} from './recorded-narrator.js';
import {AVATAR_OPTIONS,loadAvatar,saveAvatar,clearAvatar,normalizeAvatar,renderAvatarPreview,avatarSummary} from './avatar.js';
import {buildAvatar} from './avatar-model.js';
import {createSculptedBust,REVIEWED_BUSTS} from './bust-sculpt.js';
import {markVisited,saveQuizResult,loadProgress,saveProgress,loadRemoteProgress,quizBadge} from './progress.js';
import {isGuestMode,loadSession} from './account.js';
import {createExplorerUI,quizAction} from './explorer-ui.js';
import {createGuideUI} from './guide-ui.js';
import {createObjectUI} from './object-ui.js';
import {createTourUI} from './tour-ui.js';
import {loadPrefs,savePrefs,normalizePrefs,DEFAULT_PREFS,wantsReducedMotion,effectiveVolume,transitionTiming} from './prefs.js';
import {createQualityManager,detectCapabilities,normalizeMode,EXPERIENCE_MODES,MODE_LABELS,LEVEL_LABELS} from './quality.js';
import {createFpsMeter} from './fps.js';
import {CAMERA_LABELS,nextMode} from './camera-rig.js';
import {initializeScene,switchRoom,goTo,goHome,setMovement,isXR,showXRDetail,showXRQuiz,closeXR,enterXR,supportsXR,toggleFullscreen,rotateBust,guideGesture,goToObject,goToGuide,setReducedMotion,resetBust,showXRNarration,applyVisitorAvatar,setCameraMode,getCameraMode,setQuality,pauseScene,resumeScene,setJoystick,interact,getVisitorState,lookBy,zoomCamera,setHeldItem,setInputGate,getQualityInfo,faceLocker,closeLocker,goToLocker} from './scene.js';
import {createInventoryUI} from './inventory-ui.js';
import {heldItem,holdItem as holdCollectible,stowItem as stowCollectible} from './collection-store.js';
import {collectibleById} from './collectibles.js';
import {STOW_TARGETS} from './held-pose.js';
import {createSurfaceManager,createNoticeQueue} from './ui-layers.js';
import {afterDialogClose} from './input.js';
import {readGamepad,newlyPressed,menuDirection,nextFocusIndex,shouldRepeat} from './gamepad.js';

const $=id=>document.getElementById(id);const progressState=loadProgress();const visited=new Set(progressState.visited||[]);
const store={get(k){try{return localStorage.getItem(k);}catch{return null;}},set(k,v){try{localStorage.setItem(k,v);}catch{}}};
const systemReduced=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
// Preferências do visitante (configurações): podem forçar ou desligar o movimento reduzido.
let prefs=loadPrefs();let reducedMotion=wantsReducedMotion(prefs,systemReduced);
// Camada central das interfaces: um modal por vez, um painel por área, Esc para o topo e bloqueio da cena.
const ui=createSurfaceManager();
let recordings={};let detailAvatar=null,bustReferenceRequest=0;let currentAvatar=loadAvatar();let savedAvatar=currentAvatar;
const recordingsReady=fetch('assets/audio/manifest.json').then(r=>{if(!r.ok)throw Error('Manifest unavailable');return r.json();}).then(d=>{recordings=d.recordings||{};renderCollection();}).catch(()=>{});
let detailRequest=0,resumeQuizAfterDetail=false;
let activeRoom=1,ready=false,entered=false,current=null,viewIndex=-1,toastTimer,loadTimeout,travelling=false;
const find=id=>CATALOG.find(p=>p.id===id),room=id=>ROOMS.find(r=>r.id===id),normalize=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const pad2=n=>String(n).padStart(2,'0');

// Conceito 2D gerado por IA: fica em uma área de desenvolvimento recolhida, não na sala.
const bustReferencePanel=el('details',undefined,'bust-reference-panel');
const bustReferenceSummary=el('summary','Área de desenvolvimento · conceito 2D gerado por IA');
const bustReferenceHeading=el('h3','Conceito visual de um busto');
bustReferenceHeading.id='bust-reference-heading';
const bustReferenceStatus=el('p','Abra esta área para carregar o conceito visual.','bust-reference-status');
bustReferenceStatus.id='bust-reference-status';bustReferenceStatus.setAttribute('role','status');
const bustReferenceDisplay=el('div',undefined,'bust-reference-display');
bustReferenceDisplay.id='bust-reference-display';
const bustReferenceNote=el('p','Conceito 2D de apoio ao desenvolvimento dos bustos. Não é fotografia histórica, modelo 3D nem textura facial, e não aparece na sala.','bust-reference-note');
bustReferencePanel.append(bustReferenceSummary,bustReferenceHeading,bustReferenceStatus,bustReferenceDisplay,bustReferenceNote);
document.querySelector('.model-comparison').after(bustReferencePanel);
bustReferencePanel.addEventListener('toggle',()=>{if(bustReferencePanel.open&&current)renderBustReference(current);});
const link=(text,href)=>{const a=el('a',text);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;};
// O aviso entra na camada superior (popover) para não ficar escondido atrás de uma janela aberta.
const notices=createNoticeQueue({show:showToast});
function toast(text){notices.push(text);}
function showToast(text){const t=$('toast');t.textContent=text;t.hidden=false;try{if(t.matches(':popover-open'))t.hidePopover();t.showPopover?.();}catch{}clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.hidden=true;try{t.hidePopover?.();}catch{}},4500);}
function members(id){return CATALOG.filter(p=>p.room===id).map(p=>({...p,era:room(id).title,image:p.image||'assets/studies/'+p.id+'.webp',milestone:p.years,detail:p.regime+' · '+p.accession}));}
registerCatalogBusts(CATALOG);
function progress(){ $('visited-count').textContent=visited.size+' de '+CATALOG.length;document.querySelectorAll('[data-record]').forEach(n=>{n.dataset.visited=String(visited.has(n.dataset.record));}); }

/* ---------------- personagem */
let preview=null;
function startPreview(){
 const box=$('avatar-preview');stopPreview();
 const T=window.AFRAME?.THREE;const canvas=document.createElement('canvas');
 let gl=null;try{gl=T&&(canvas.getContext('webgl2')||canvas.getContext('webgl'));}catch{}
 if(!T||!gl){renderAvatarPreview(box,currentAvatar);return;}
 box.replaceChildren(canvas);
 const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true,alpha:true});renderer.outputColorSpace=T.SRGBColorSpace;renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
 const scene3=new T.Scene();scene3.add(new T.HemisphereLight('#fff6e4','#5a5040',1.2));const key=new T.DirectionalLight('#ffe8c8',1.6);key.position.set(1.5,3,-3);scene3.add(key);const rim=new T.DirectionalLight('#cfe3da',.6);rim.position.set(-2,2,2);scene3.add(rim);
 const floor=new T.Mesh(new T.CircleGeometry(.75,40),new T.MeshStandardMaterial({color:'#d8ccb0',roughness:.9}));floor.rotation.x=-Math.PI/2;scene3.add(floor);
 const cam=new T.PerspectiveCamera(32,1,.1,20);cam.position.set(0,1.25,-3.6);cam.lookAt(0,.86,0);
 preview={renderer,scene:scene3,cam,model:null,angle:Math.PI*0.12,raf:0,last:performance.now(),floor};
 const resize=()=>{const w=box.clientWidth||300,h=box.clientHeight||380;renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();};
 preview.resize=resize;resize();refreshPreviewModel();
 const loop=now=>{if(!preview)return;const dt=Math.min(.05,(now-preview.last)/1000);preview.last=now;if(!reducedMotion)preview.angle+=dt*.35;if(preview.model){preview.model.group.rotation.y=preview.angle;preview.model.update(dt,0);}renderer.render(scene3,cam);preview.raf=requestAnimationFrame(loop);};
 preview.raf=requestAnimationFrame(loop);
}
function refreshPreviewModel(){if(!preview||!window.AFRAME?.THREE){if(!preview)renderAvatarPreview($('avatar-preview'),currentAvatar);return;}if(preview.model){preview.scene.remove(preview.model.group);preview.model.dispose();}preview.model=buildAvatar(window.AFRAME.THREE,currentAvatar);preview.scene.add(preview.model.group);}
function stopPreview(){if(!preview)return;cancelAnimationFrame(preview.raf);preview.model?.dispose();preview.floor.geometry.dispose();preview.floor.material.dispose();preview.renderer.dispose();preview.renderer.forceContextLoss?.();preview=null;}
function optionGroup(container,labelText,group,field){
 const fs=el('fieldset',undefined,'option-group-wrapper');fs.append(el('legend',labelText));
 const groupEl=el('div',undefined,'option-group');
 AVATAR_OPTIONS[group].forEach(option=>{
  const chip=el('button',undefined,'option-chip'+(option.id===currentAvatar[field]?' active':''));chip.type='button';chip.dataset.value=option.id;chip.setAttribute('aria-pressed',String(option.id===currentAvatar[field]));
  if(option.color){const sw=el('span',undefined,'swatch');sw.style.background=option.color;chip.append(sw);}
  chip.append(document.createTextNode(option.label));
  chip.onclick=()=>{currentAvatar[field]=option.id;groupEl.querySelectorAll('.option-chip').forEach(c=>{const on=c.dataset.value===option.id;c.classList.toggle('active',on);c.setAttribute('aria-pressed',String(on));});refreshAvatarPreview();};
  groupEl.append(chip);
 });
 fs.append(groupEl);container.append(fs);
}
function buildAvatarForm(){
 const form=$('avatar-form');form.replaceChildren();
 const name=el('label','Nome de exibição');const input=el('input');input.type='text';input.value=currentAvatar.displayName;input.maxLength=24;input.autocomplete='nickname';input.oninput=()=>{currentAvatar.displayName=input.value;refreshAvatarStatus();};name.append(input);form.append(name);
 optionGroup(form,'Tom de pele','skinTones','skinTone');
 optionGroup(form,'Penteado','hairStyles','hairStyle');
 optionGroup(form,'Cor do cabelo','hairColors','hairColor');
 optionGroup(form,'Roupa','outfits','outfit');
 optionGroup(form,'Cor da roupa','outfitColors','outfitColor');
 optionGroup(form,'Calçado','shoes','shoes');
 optionGroup(form,'Acessório','accessories','accessory');
 refreshAvatarStatus();
}
function refreshAvatarStatus(){$('avatar-status').textContent=avatarSummary(currentAvatar);}
function refreshAvatarPreview(){refreshAvatarStatus();refreshPreviewModel();}
function openAvatar(){currentAvatar={...loadAvatar()};buildAvatarForm();$('avatar-storage').textContent=loadSession()&&!isGuestMode()?'Conta conectada: a aparência é salva neste dispositivo e sincronizada com sua conta.':'Modo convidado: a aparência fica salva somente neste navegador.';openDialog($('avatar-dialog'));startPreview();}
$('avatar-turn-left').onclick=()=>{if(preview)preview.angle-=.6;};$('avatar-turn-right').onclick=()=>{if(preview)preview.angle+=.6;};

/* ---------------- conta, perfil, passaporte e ranking: explorer-ui.js */
const explorer=createExplorerUI({openDialog:d=>openDialog(d),openAvatar:()=>openAvatar(),toast:t=>toast(t),continueAsGuest:()=>{if(ready)startVisit(!entered);},onSessionChange:async()=>{await syncAfterLogin();},
 openPanel:id=>openDetail(id),openObject:id=>objectUI.show(id),openGuide:r=>{if(r!==activeRoom)changeRoom(r);guideUI.open(r);},startRoomQuiz:r=>{if(r!==activeRoom)changeRoom(r);startQuiz('room');}});
const openAccount=tab=>explorer.openAccount(tab);
function reloadVisited(){visited.clear();(loadProgress().visited||[]).forEach(v=>visited.add(v));progress();renderRooms();}
async function syncAfterLogin(){reloadVisited();explorer?.updateHud();const remote=await loadRemoteProgress();if(remote?.avatar){savedAvatar=saveAvatar(remote.avatar);applyVisitorAvatar(savedAvatar);}if(remote?.visited)remote.visited.forEach(v=>visited.add(v));progress();}

function openDialog(d){if(!document.querySelector('dialog[open]'))d._opener=document.activeElement;ui.open(d.id,{kind:'modal',close:()=>{if(d.open)d.close();}});document.querySelectorAll('dialog[open]').forEach(x=>{if(x!==d)x.close();});setMovement(false);setJoystick(0,0);if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});d._cleaned=false;if(!d.open){d.showModal();d.scrollTop=0;}}
// A limpeza roda uma única vez por fechamento: pelo evento `close` e também logo após
// close()/Esc, pois alguns navegadores só disparam `close` quando a página é desenhada.
for(const d of document.querySelectorAll('dialog')){const nativeClose=d.close.bind(d);const cleanup=()=>{if(d._cleaned||d.open)return;d._cleaned=true;afterClose(d);};d.close=v=>{nativeClose(v);cleanup();};d.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>d.close());d.addEventListener('close',cleanup);d.addEventListener('cancel',()=>setTimeout(cleanup,0));
 // Teclado virtual: o campo focado volta para o meio da janela depois que o teclado abre.
 d.addEventListener('focusin',e=>{if(e.target.matches('input:not([type=checkbox]):not([type=radio]),textarea,select')&&matchMedia('(pointer:coarse)').matches)setTimeout(()=>e.target.scrollIntoView({block:'center',behavior:'auto'}),320);});d.addEventListener('click',e=>{if(e.target===d){const b=d.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)d.close();}});}
/* Busto 3D dentro da ficha: gira na frente de quem lê, com os botões ou arrastando. */
let bustViewer=null;
function turnBust(p,delta){bustViewer?.rotateBy(delta);if(p.room===activeRoom&&in3D())rotateBust(p.id,delta);}
function openBustViewer(p){
 closeBustViewer();const box=$('bust-viewer');box.replaceChildren();
 const T=window.AFRAME?.THREE;const canvas=document.createElement('canvas');let gl=null;try{gl=T&&(canvas.getContext('webgl2')||canvas.getContext('webgl'));}catch{}
 if(!T||!gl){const img=el('img');img.src='assets/studies/'+p.id+'.webp';img.alt='Prévia do busto estilizado de '+p.name;box.append(img);$('bust-viewer-hint').textContent='Visualização 3D indisponível neste navegador; mostrando a prévia do estudo.';return;}
 box.append(canvas);box.setAttribute('aria-label','Busto 3D estilizado e provisório de '+p.name);
 const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true,alpha:true});renderer.outputColorSpace=T.SRGBColorSpace;renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
 const sc=new T.Scene();
 const ec=document.createElement('canvas');ec.width=256;ec.height=128;const g=ec.getContext('2d');const gr=g.createLinearGradient(0,0,0,128);gr.addColorStop(0,'#fff6e0');gr.addColorStop(.45,'#cbb894');gr.addColorStop(.55,'#5a5040');gr.addColorStop(1,'#2a2620');g.fillStyle=gr;g.fillRect(0,0,256,128);g.fillStyle='#fff';for(const x of [30,100,170,230])g.fillRect(x,10,18,8);
 const et=new T.CanvasTexture(ec);et.mapping=T.EquirectangularReflectionMapping;et.colorSpace=T.SRGBColorSpace;const pm=new T.PMREMGenerator(renderer);const env=pm.fromEquirectangular(et).texture;sc.environment=env;et.dispose();pm.dispose();
 sc.add(new T.HemisphereLight('#fff4dc','#3a3328',.7));const key=new T.DirectionalLight('#ffe9c4',1.7);key.position.set(1.2,2.5,3);sc.add(key);
 const pivot=new T.Group();sc.add(pivot);const bust=createSculptedBust(T,p);pivot.add(bust);
 const cam=new T.PerspectiveCamera(30,1,.05,20);cam.position.set(0,.95,3.05);cam.lookAt(0,.72,0);
 let angle=0,target=0,raf=0,last=0;
 const draw=()=>renderer.render(sc,cam);
 const resize=()=>{const w=box.clientWidth||320,h=box.clientHeight||300;renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();draw();};
 const animate=now=>{const dt=last?Math.min(.05,(now-last)/1000):.016;last=now;const d=target-angle;angle=Math.abs(d)<.002||reducedMotion?target:angle+d*Math.min(1,dt*10);pivot.rotation.y=angle;draw();raf=angle===target?0:requestAnimationFrame(animate);};
 // Também atualiza sem quadros de animação (aba em segundo plano): aplica o giro na hora.
 const go=()=>{if(reducedMotion){angle=target;pivot.rotation.y=angle;draw();return;}if(!raf){last=0;raf=requestAnimationFrame(animate);setTimeout(()=>{if(raf&&angle!==target){angle=target;pivot.rotation.y=angle;draw();}},450);}};
 let drag=null;
 canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,a:target};try{canvas.setPointerCapture(e.pointerId);}catch{}});
 canvas.addEventListener('pointermove',e=>{if(!drag)return;target=drag.a+(e.clientX-drag.x)*.012;angle=target;pivot.rotation.y=angle;draw();});
 const end=()=>{drag=null;};canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);
 canvas.tabIndex=0;canvas.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){e.preventDefault();turnBust(p,-30);}if(e.key==='ArrowRight'){e.preventDefault();turnBust(p,30);}});
 const ro=new ResizeObserver(resize);ro.observe(box);
 bustViewer={rotateBy(deg){target+=deg*Math.PI/180;go();},setAngle(deg){target=deg*Math.PI/180;go();},state:()=>({angle,target,id:p.id}),dispose(){cancelAnimationFrame(raf);ro.disconnect();pivot.remove(bust);env.dispose();renderer.dispose();renderer.forceContextLoss?.();box.replaceChildren();}};
 $('bust-viewer-hint').textContent='Arraste o busto ou use os botões para girar · estudo estilizado provisório'+(REVIEWED_BUSTS.includes(p.id)?' (piloto revisado)':'');
 resize();
}
function closeBustViewer(){bustViewer?.dispose();bustViewer=null;}
function afterClose(d){ui.closed(d.id);{if(d.id==='detail-dialog'){closeBustViewer();detailAvatar?.destroy();detailAvatar=null;narrator.stop();bustReferenceRequest++;bustReferenceDisplay.replaceChildren();bustReferencePanel.open=false;bustReferenceStatus.textContent='Abra esta área para carregar o conceito visual.';if(resumeQuizAfterDetail&&!document.querySelector('dialog[open]')){resumeQuizAfterDetail=false;quizUI.draw();openDialog($('quiz-dialog'));$('quiz-title').focus({preventScroll:true});d._opener=null;return;}}if(d.id==='avatar-dialog')stopPreview();if(d._opener&&d._opener.checkVisibility&&!d._opener.checkVisibility()&&d._opener.closest('#scene-more'))d._opener=$('more-button');const next=afterDialogClose({entered,dialogOpen:!!document.querySelector('dialog[open]'),travelling,openerConnected:!!d._opener?.isConnected,openerOutsideScene:!!d._opener&&d._opener!==document.body&&!$('scene-container').contains(d._opener)});if(next.resume)setMovement(true);if(next.focus==='scene')$('scene-container').focus({preventScroll:true});else if(next.focus==='opener'){try{d._opener.focus({preventScroll:true});}catch{}}d._opener=null;}if(pendingOffer&&!document.querySelector('dialog[open]')){const o=pendingOffer;pendingOffer=null;setTimeout(()=>offerLevel(o),600);}}
const narrator=new AudioGuide({onChange:s=>{
 detailAvatar?.setState(s.state);
 $('narrate-pause').disabled=s.state!=='playing';$('narrate-play').disabled=['playing','loading'].includes(s.state);$('narrate-play').textContent=s.state==='paused'?'▶ Continuar':'▶ Ouvir minha história';
 $('audio-caption').textContent=s.caption||'Selecione Ouvir minha história para iniciar.';
 const labels={idle:'O roteiro pode ser lido mesmo sem áudio.',loading:'Carregando a narração…',playing:s.mode==='recorded'?(s.synchronized?'Narração gravada com legendas sincronizadas.':'Narração gravada. Leia o roteiro completo abaixo.'):'Narração sintética em reprodução. Legendas por trecho.',paused:'Narração pausada.',ended:'Narração concluída.',unavailable:'Síntese de voz indisponível neste navegador. Leia o roteiro abaixo.',error:'Não foi possível reproduzir a voz. O roteiro permanece disponível.'};$('audio-status').textContent=labels[s.state];
 $('narration-script').replaceChildren(...s.parts.map((part,i)=>el('p',part,i===s.index?'spoken':'')));
 $('audio-dock').hidden=!['playing','paused'].includes(s.state)||$('detail-dialog').open;
 $('dock-caption').textContent=(current?.name||'')+' · '+s.caption;
 if(isXR()&&current&&['playing','paused'].includes(s.state))showXRNarration({...current,era:room(current.room).title},s.caption,{pause:()=>narrator.pause(),play:()=>narrator.play(),back:()=>{narrator.stop();showXRDetail(members(activeRoom).find(p=>p.id===current.id),members(activeRoom).findIndex(p=>p.id===current.id));}});
}});

/* ---------------- salas, percurso e câmera */
function renderRoute(zone){
 const route=$('route');route.replaceChildren();ROOMS.forEach(r=>{const li=el('li',pad2(r.id));li.title=r.title;if(r.id===activeRoom){li.className='current';li.setAttribute('aria-current','step');}else if(r.id<activeRoom)li.className='done';route.append(li);});
 const hints={hall:activeRoom<6?'Siga até o fundo: escada ↓ ou elevador para a Sala '+pad2(activeRoom+1):'Última sala · a porta do fundo volta à entrada',stairs:'Descendo para a Sala '+pad2(activeRoom+1),landing:'Patamar · porta da Sala '+pad2(activeRoom+1)+' à frente, escada ↑ atrás'};
 $('route-hint').textContent=hints[zone||'hall']||'';
}
function renderRooms(){
 $('rooms-list').replaceChildren();ROOMS.forEach(r=>{const b=el('button',undefined,'room-button'+(r.id===activeRoom?' active':''));b.setAttribute('aria-pressed',String(r.id===activeRoom));const badge=quizBadge(loadProgress().quizResults?.['sala-'+r.id]);b.append(el('b',pad2(r.id)),el('strong',r.title),el('small',r.years+(badge.mastered?' · ★ domínio':badge.completed?' · ✓ quiz feito':'')));b.onclick=()=>changeRoom(r.id);$('rooms-list').append(b);});
 const r=room(activeRoom);$('room-title').textContent=r.title;$('room-dates').textContent=r.years+' · '+members(activeRoom).length+' PRESIDENTES';$('room-description').textContent=r.description+(activeRoom===4?' A ficha de Vargas também aparece no filtro desta sala para contextualizar seu retorno em 1951.':activeRoom===5?' A ficha de Mazzilli também aparece no filtro desta sala pela interinidade de 1964.':'');$('room-label').textContent='SALA '+pad2(activeRoom);$('current-location').textContent=r.title;renderRoute('hall');
}
function changeRoom(id,filter=true,arrival='entry'){if(!room(id))return;detailRequest++;narrator.stop();document.querySelectorAll('dialog[open]').forEach(d=>d.close());activeRoom=id;viewIndex=-1;renderRooms();explorer.award({type:'room',room:id});if(in3D()){switchRoom(members(id),{...room(id),name:room(id).title},{arrival});if(entered&&!travelling)setMovement(true);$('gallery-status').textContent='GALERIA 3D · SALA '+pad2(id);}else if(mode2d){$('gallery-status').textContent='MODO 2D · SALA '+pad2(id);}if(filter){$('search').value='';$('room-filter').value=String(id);renderCollection();} }
async function travel({room:to,arrival,via}){
 if(travelling||!room(to))return;travelling=true;narrator.stop();setMovement(false);setJoystick(0,0);
 const r=room(to),veil=$('transition-veil');
 $('veil-kind').textContent=via==='elevator'?'ELEVADOR ACESSÍVEL':via==='stairs-up'?'SUBINDO A ESCADA':'DESCENDO PARA O PRÓXIMO NÍVEL';
 $('veil-title').textContent='Sala '+pad2(to)+' · '+periodByRoom(to).numeral+' · '+r.title;veil.dataset.era=String(to);$('veil-motif').textContent='Ambientação do museu: '+periodByRoom(to).motif.toLowerCase();$('veil-note').textContent=r.years+' · carregando a sala…';
 {const from=room(activeRoom);$('veil-transition').textContent=from&&from.id!==to?(to>from.id?'Você está saindo de '+from.title+' e entrando em '+r.title+'. ':'Você está saindo de '+from.title+' e voltando a '+r.title+'. ')+transitionText(from.id,to):r.description;}
 // Cartão da época: tempo de leitura conforme as configurações; "Pular transição", Enter ou Esc encerram antes.
 const timing=transitionTiming(prefs,reducedMotion);
 veil.hidden=false;veil.classList.remove('out');veil.classList.toggle('instant',reducedMotion);
 let skip;const skipped=new Promise(res=>{skip=res;});
 const onKey=e=>{if(e.key==='Escape'||e.key==='Enter'){e.preventDefault();e.stopPropagation();skip();}};
 $('veil-skip').onclick=()=>skip();document.addEventListener('keydown',onKey,true);
 if(!isXR())$('veil-skip').focus({preventScroll:true});
 await new Promise(res=>setTimeout(res,timing.fade||30));
 changeRoom(to,true,arrival);
 await Promise.race([new Promise(res=>setTimeout(res,timing.hold)),skipped]);
 document.removeEventListener('keydown',onKey,true);
 veil.classList.add('out');setTimeout(()=>{veil.hidden=true;},timing.fade?320:0);
 travelling=false;if(entered)setMovement(true);$('scene-container').focus({preventScroll:true});
 toast((arrival==='landing'?'Você voltou ao patamar da Sala '+pad2(to)+'. A escada sobe para o salão.':'Você chegou à Sala '+pad2(to)+' · '+r.title+'.')+' '+currencyNotice(to));
}
function applyMode(mode){const m=setCameraMode(mode);store.set('gp.camera',m);document.querySelectorAll('[data-camera]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.camera===m)));$('camera-cycle').textContent=m==='first'?'1ª':m==='third'?'3ª':'ALTO';$('camera-cycle').setAttribute('aria-label',$('camera-cycle').textContent+' — câmera: '+CAMERA_LABELS[m]+'. Tocar para trocar');if(entered)toast('Câmera: '+CAMERA_LABELS[m]+(m==='iso'?' · clique no chão para caminhar':''));}
document.querySelectorAll('[data-camera]').forEach(b=>b.onclick=()=>applyMode(b.dataset.camera));
$('camera-cycle').onclick=()=>applyMode(nextMode(getCameraMode()));
/* ---------------- Modos de experiência: Automático, Completo 3D, Leve 3D e 2D */
// O modo fica em gp.prefs.v1.mode; gp.quality continua registrando o nível
// gráfico aplicado ('alta'|'baixa') por compatibilidade com versões antigas.
const caps=detectCapabilities();
const qm=createQualityManager({mode:normalizeMode(prefs.mode),caps});
let quality=qm.level==='light'?'baixa':'alta';
let sceneStarted=false,sceneStarting=false,mode2d=false,offerOpen=false;
function in3D(){return sceneStarted&&!mode2d;}
function levelNow(){return mode2d?'2d':quality==='alta'?'full':'light';}
function updateQualityButton(){const m=MODE_LABELS[qm.mode]||MODE_LABELS.auto;$('quality-button').textContent='Modo: '+m;$('quality-button').removeAttribute('aria-label');$('quality-button').title='Trocar o modo de experiência';}
updateQualityButton();
/** Aplica um nível de renderização (o modo e a decisão continuam no gerenciador). */
function applyLevel(level,{rebuild=false,reason=''}={}){
 if(level==='2d'){enter2D(reason);return;}
 exit2D();
 quality=level==='light'?'baixa':'alta';
 store.set('gp.quality',quality);
 if(sceneStarted)setQuality(quality,{rebuild,detail:qm.detail});
 updateQualityButton();
}
/** Modo escolhido pelo visitante (configurações ou botão "Modo" no menu "⋯"). */
function setExperienceMode(mode){
 const m=normalizeMode(mode),changed=m!==qm.mode;
 const s=qm.setMode(m);
 if(m==='2d')enter2D('Você escolheu o modo 2D acessível nas configurações.');
 else{applyLevel(s.level,{rebuild:sceneStarted});if(!sceneStarted&&!sceneStarting)boot3D();}
 fillSettings();updateQualityButton();
 if(changed)toast('Modo de experiência: '+MODE_LABELS[m]+'.');
}
/* Modo 2D acessível: a cena 3D fica pausada (ou nem inicia) e todo o conteúdo
   textual — seis salas, 36 fichas, linha do tempo, quiz, cantina, moedas,
   fontes, diálogos e passaporte — continua funcionando. */
function enter2D(reason=''){
 if(mode2d)return;
 mode2d=true;document.documentElement.classList.add('mode-2d');
 $('mode2d-panel').hidden=false;$('mode2d-back').hidden=qm.mode==='2d'||!caps.webgl;
 $('mode2d-reason').textContent=reason;
 setMovement(false);setJoystick(0,0);
 if(sceneStarted)pauseScene();
 ready=true;clearTimeout(loadTimeout);
 $('gallery-status').textContent='MODO 2D · SALA '+pad2(activeRoom);
 updateQualityButton();
}
function exit2D(){
 if(!mode2d)return;
 mode2d=false;document.documentElement.classList.remove('mode-2d');
 $('mode2d-panel').hidden=true;
 if(sceneStarted){resumeScene();if(entered&&!travelling)setMovement(true);}
 $('gallery-status').textContent=sceneStarted?'GALERIA 3D · SALA '+pad2(activeRoom):'ACERVO ACESSÍVEL EM TEXTO';
 updateQualityButton();
}
$('mode2d-collection').onclick=()=>{$('collection').scrollIntoView({behavior:reducedMotion?'auto':'smooth'});};
$('mode2d-back').onclick=()=>{
 if(!caps.webgl){toast('Este navegador não oferece WebGL: o modo 2D acessível continua disponível.');return;}
 const s=qm.resume();
 if(s.level==='2d'){toast('Sem WebGL não há sala 3D. O acervo em texto continua disponível.');return;}
 applyLevel(s.level,{rebuild:sceneStarted});
 if(!sceneStarted&&!sceneStarting)boot3D();
 fillSettings();toast('Sala 3D reativada no modo '+LEVEL_LABELS[s.level]+'.');
};
/* Menu "⋯": o botão de modo percorre Automático → Completo → Leve → 2D. */
$('quality-button').onclick=()=>{const order=['auto','full','light','2d'];setExperienceMode(order[(order.indexOf(qm.mode)+1)%order.length]);};
/* Medição contínua do modo Automático: uma amostra por quadro, decisão no
   máximo a cada poucos segundos, nada durante os primeiros 8 s. */
let autoRaf=0;
function autoTick(t){
 autoRaf=requestAnimationFrame(autoTick);
 if(qm.mode!=='auto'||!sceneStarted||mode2d)return;
 const d=qm.frame(t);
 if(!d)return;
 if(d.type==='detail'){setQuality(quality,{detail:qm.detail});return;}
 if(d.type==='level'){applyLevel(d.level);toast('Desempenho estável: o museu voltou ao nível Completo.');return;}
 if(d.type==='offer')offerLevel(d);
}
/** Oferta de nível com consentimento: o modo Automático nunca muda sozinho
 * de nível para baixo — ele pergunta e registra a recusa. */
/* Se o visitante estiver lendo uma janela, a oferta espera ela fechar (não a substitui). */
let pendingOffer=null;
function offerLevel(d){
 if(offerOpen)return;if(document.querySelector('dialog[open]')){pendingOffer=d;return;}offerOpen=true;
 const light=d.level==='light';
 info(light?'O aparelho está com pouco desempenho':'Desempenho muito baixo nesta sala',root=>{
  root.append(el('p',light
   ? 'Os quadros ficaram abaixo de '+Math.round(d.fps)+' por segundo mesmo com a resolução reduzida. O Modo Leve 3D mantém as seis salas, os bustos e todas as atividades, com menos pixels e luzes.'
   : 'Os quadros continuaram abaixo de '+Math.round(d.fps)+' por segundo no Modo Leve. O modo 2D acessível dispensa a placa de vídeo e mantém acervo, salas, fichas, quizzes, cantina, guias e passaporte.'));
  const row=el('div',undefined,'narration-controls');
  const yes=el('button',light?'Ativar o Modo Leve 3D':'Usar o modo 2D acessível','primary');
  yes.onclick=()=>{$('info-dialog').close();const s=qm.accept(d.level);applyLevel(s.level,{rebuild:sceneStarted,reason:'Os quadros ficaram abaixo de '+Math.round(d.fps)+' por segundo e você optou pelo modo 2D acessível.'});fillSettings();toast(light?'Modo Leve 3D ativo. Você pode voltar pelas configurações.':'Modo 2D acessível ativo. A sala 3D fica pausada.');};
  const no=el('button',light?'Continuar no Completo 3D':'Continuar no Leve 3D');
  no.onclick=()=>{$('info-dialog').close();qm.reject(d.level);toast('Certo. O modo Automático continua medindo e não repete esta sugestão nesta visita.');};
  row.append(yes,no);root.append(row);
  root.append(el('p','A escolha fica salva neste navegador e pode ser alterada em Configurações → Modo de experiência.'));
 });
}
$('info-dialog').addEventListener('close',()=>{offerOpen=false;});

// Instrução de interação conforme o dispositivo em uso: teclado, toque ou controle.
let lastAction='Interagir';
function keyHint(action=lastAction){lastAction=action;const touchOnly=matchMedia('(pointer: coarse)').matches&&!matchMedia('(any-pointer: fine)').matches;$('interact-keys').textContent=document.documentElement.classList.contains('gamepad')?'A — '+action:touchOnly?'Toque em “'+action+'”':'Espaço / Enter — '+action;}
function startVisit(tutorial=true){if(!ready){$('collection').scrollIntoView({behavior:'smooth'});return;}entered=true;explorer.award({type:'room',room:activeRoom});$('entry-overlay').hidden=true;
 if(mode2d){$('scene-tools').hidden=true;$('mobile-move').hidden=true;$('touch-controls').hidden=true;$('onboarding').hidden=true;$('mode2d-panel').hidden=false;$('collection').scrollIntoView({behavior:reducedMotion?'auto':'smooth'});return;}
 $('scene-tools').hidden=false;applyHudLayout();$('mobile-move').hidden=false;$('touch-controls').hidden=false;$('onboarding').hidden=!tutorial;setMovement(true);$('scene-container').focus({preventScroll:true});}
// Ao entrar, traz a galeria inteira para a tela quando parte dela está fora da janela.
function revealGallery(){const g=document.querySelector('.gallery');if(!g)return;const r=g.getBoundingClientRect();if(r.top>=0&&r.bottom<=innerHeight)return;g.scrollIntoView({behavior:reducedMotion?'auto':'smooth',block:r.height>innerHeight?'start':'center'});}
function leaveToLobby(){narrator.stop();entered=false;setMovement(false);setJoystick(0,0);$('interact-prompt').hidden=true;$('touch-controls').hidden=true;$('mobile-move').hidden=true;$('scene-tools').hidden=true;$('onboarding').hidden=true;if(activeRoom!==1)changeRoom(1);else goHome();$('entry-overlay').hidden=false;$('enter-button').focus();}
function finishTour(){info('Você concluiu o percurso.',root=>{root.append(el('p','Você percorreu as seis salas da República. Revise o que viu no quiz geral ou volte à entrada para recomeçar.'),el('p',visited.size+' de '+CATALOG.length+' fichas abertas nesta visita.'));const a=el('div',undefined,'narration-controls');const q=el('button','Revisão geral →','primary');q.onclick=()=>startQuiz('all');const pass=el('button','🏆 Ver meu passaporte');pass.onclick=()=>explorer.openRanking('passport');const back=el('button','Voltar à entrada do museu');back.onclick=()=>{$('info-dialog').close();travel({room:1,arrival:'entry',via:'elevator'});};a.append(q,pass,back);root.append(a);});}
function observe(p){narrator.stop();if(p.room!==activeRoom)changeRoom(p.room);if(in3D()){startVisit(false);goTo(p.id);document.querySelector('.gallery').scrollIntoView({behavior:'smooth'});}else{openDetail(p.id);toast(mode2d?'Modo 2D acessível: a sala 3D está pausada. A ficha e a narração continuam disponíveis.':'A sala 3D está indisponível neste dispositivo. A ficha e a narração continuam acessíveis.');}}
function renderCollection(){const term=normalize($('search').value.trim()),filter=$('room-filter').value;const matches=CATALOG.filter(p=>(filter==='all'||String(p.room)===filter||p.relatedRooms?.some(r=>String(r)===filter))&&normalize(p.name+' '+p.summary+' '+room(p.room).title).includes(term));$('collection-grid').replaceChildren();
 matches.forEach(p=>{const article=el('article',undefined,'collection-card');article.dataset.record=p.id;article.append(el('span','SALA '+pad2(p.room)+' / '+room(p.room).title,'card-num'));const image=el('img');image.src=p.image||'assets/studies/'+p.id+'.webp';image.alt=p.image?'Retrato histórico de '+p.name:'Prévia do busto 3D estilizado e provisório de '+p.name;image.loading='lazy';image.width=480;image.height=600;image.className='card-photo';article.append(image,el('span',p.image?'RETRATO HISTÓRICO · FONTE PÚBLICA':'ESTUDO ESCULTÓRICO PROVISÓRIO','model-tag'),el('h3',p.name),el('p',p.years,'years'),el('p',p.regime,'era'));const read=el('button','▶ Conhecer e ouvir sua história','card-button');read.append(el('span',' — '+p.name,'visually-hidden'));read.onclick=()=>openDetail(p.id);const see=el('button','Observar o busto na sala ↗','card-button');see.onclick=()=>observe(p);article.append(el('p',recordings[p.id]?'Áudio ElevenLabs disponível':'Narração pela voz do navegador','audio-origin'),read,see);$('collection-grid').append(article);});
 $('record-count').textContent=matches.length+' de '+CATALOG.length+' presidentes no acervo · '+Object.keys(recordings).length+' narrações ElevenLabs';$('empty-state').hidden=!!matches.length;progress();
}
async function renderBustReference(p){
 const request=++bustReferenceRequest;
 bustReferenceDisplay.replaceChildren();bustReferenceStatus.textContent='Carregando conceito visual 2D…';
 try{
  const {president,canvas}=await getBustReference(p.id);
  if(request!==bustReferenceRequest||!$('detail-dialog').open||current?.id!==p.id)return;
  canvas.className='bust-reference-canvas';bustReferenceDisplay.replaceChildren(canvas);
  bustReferenceStatus.textContent='Conceito visual de '+president.name+' carregado.';
 }catch(error){
  if(request!==bustReferenceRequest)return;
  bustReferenceStatus.textContent='Não foi possível carregar o conceito visual 2D de '+p.name+'. A ficha e o busto continuam disponíveis.';
  console.error('Falha ao carregar referência visual 2D para '+p.id+':',error);
 }
}
async function openDetail(id){const request=++detailRequest;await recordingsReady;if(request!==detailRequest)return;const p=find(id);if(!p)return;current=p;visited.add(id);creditRewards(['bust:'+id]);explorer.award({type:'meet',id});progress();markVisited(id);saveProgress({...loadProgress(),visited:[...visited]});narrator.stop();if(isXR()){if(activeRoom!==p.room)changeRoom(p.room,false);const m=members(p.room);showXRDetail(m.find(x=>x.id===id),m.findIndex(x=>x.id===id));return;}
 $('detail-image').src=p.image||'assets/studies/'+p.id+'.webp';$('detail-image').alt=p.image?'Retrato de '+p.name:'Prévia do busto estilizado provisório de '+p.name;$('detail-era').textContent=room(p.room).title;$('detail-name').textContent=p.name;$('detail-years').textContent=p.years;const credit=p.portraitCredit;$('portrait-credit').replaceChildren();if(credit){$('portrait-credit').append(document.createTextNode('Fotografia histórica: '+credit.artist+' · '+credit.license+' · '),link('Origem e licença ↗',credit.page));} $('comparison-image').src='assets/studies/'+p.id+'.webp';$('comparison-image').alt='Estudo 3D provisório de '+p.name+' para comparar com o retrato histórico';$('detail-facts').textContent=p.regime+' · '+p.accession;$('detail-summary').textContent=p.summary;if(p.id==='lula')$('detail-summary').append(document.createTextNode(' '),link('Ver Lula animado e ouvir a narração ↗','lula-piloto.html'));$('detail-milestone').textContent='Contexto e fontes';$('detail-context').textContent='O acervo reúne 36 presidentes individuais, incluindo interinos, sem contar substituições ocasionais em viagens. Retornos ao cargo estão reunidos na mesma ficha. As esculturas são estudos estilizados, sem fidelidade facial garantida.';$('detail-source').href=p.source;if(p.sourceAccessed)$('detail-source').title='Fonte consultada em '+p.sourceAccessed+'. '+ (p.sourceUse||'');$('detail-source').textContent='Consultar '+p.sourceName+' ↗';$('detail-index').textContent=(CATALOG.indexOf(p)+1)+' / '+CATALOG.length;
 $('observe-bust').onclick=()=>{$('detail-dialog').close();observe(p);};$('rotate-left').onclick=()=>turnBust(p,-30);$('rotate-right').onclick=()=>turnBust(p,30);$('reset-bust').onclick=()=>{bustViewer?.setAngle(0);if(p.room===activeRoom&&in3D())resetBust(p.id);};
 bustReferenceHeading.textContent='Conceito visual de '+p.name;bustReferencePanel.open=false;
 detailAvatar?.destroy();detailAvatar=null;$('detail-avatar').hidden=p.id!=='lula';openDialog($('detail-dialog'));openBustViewer(p);{const rb=document.getElementById('bust-'+p.id);if(rb&&p.room===activeRoom)bustViewer?.setAngle(rb.getAttribute('rotation')?.y||0);}narrator.load(p.narration,recordings[p.id]);if(p.id==='lula')detailAvatar=new TalkingBustView($('detail-avatar'),{audio:()=>narrator.recorded.audio});$('detail-dialog').scrollTop=0;document.querySelector('.detail-copy').scrollTop=0;
}
/* ---------------- quiz: interface em quiz-ui.js; perguntas e sorteio em quiz-bank.js */
/* ---------------- carteira histórica: recompensas (uma vez por ação) */
function moneyLine(room,amount){const p=periodByRoom(room);return formatMoney(p.currency,amount)+' na carteira da Sala '+pad2(room)+' ('+currencyById(p.currency).name+')';}
async function creditRewards(ids){const gained={};for(const id of ids){const r=await reward(id);if(r.ok){const info=rewardFor(id);gained[info.room]=(gained[info.room]||0)+info.amount;}}const rooms=Object.keys(gained);if(rooms.length)toast('Crédito educativo: +'+rooms.map(r=>moneyLine(Number(r),gained[r])).join(' · +')+'. Valor virtual, sem valor real.');}
function currencyNotice(id){const p=periodByRoom(id),c=currencyById(p.currency);return 'Cantina: '+c.name+' ('+c.symbol+'), data de referência '+p.refLabel+'.';}
function quizStorageNote(){return loadSession()&&!isGuestMode()?'Resultado salvo no seu perfil e sincronizado com a conta.':'Modo convidado: o resultado fica salvo somente neste dispositivo e pode ser apagado ao limpar os dados do navegador.';}
const quizUI=createQuizUI({room,find,openDialog,isXR,showXRQuiz,stopNarration:()=>narrator.stop(),storageNote:quizStorageNote,
 save:(key,score,total)=>{const p=saveQuizResult(key,score,total);renderRooms();return p;},
 onFinished:(questions,answers,scope,r)=>{const ids=questions.filter((q,i)=>answers[i]===q.answer).map(q=>'q:'+q.id);if(scope==='room')ids.unshift('quiz:sala-'+r);creditRewards(ids);explorer.award(quizAction(questions,answers,scope,r));},
 openPanel:id=>{resumeQuizAfterDetail=true;openDetail(id);},
 reviewContent:r=>{$('quiz-dialog').close();$('search').value='';$('room-filter').value=r?String(r):'all';renderCollection();$('collection').scrollIntoView({behavior:reducedMotion?'auto':'smooth'});},
});
const canteenUI=createCanteenUI({openDialog,room,toast,openInventory:()=>inventoryUI.open({category:'alimentos'}),onHeld:async id=>{const r=id?await holdCollectible('food:'+id):await stowCollectible();if(r.ok)await animateHeld(id?r.collection.held:null,{animate:id?'draw':'stow'});}});
/* ---------------- Inventário Histórico: item na mão, animações e guarda-volumes */
// Mostra o item atual sem animação (início, troca de sala, nova aparência).
function showHeld(){const it=heldItem();setHeldItem(it?.shape||null);updateHeldIndicator();}
function updateHeldIndicator(){const it=heldItem();const t=it?'✋ '+it.name:'';for(const id of ['held-indicator','held-indicator-2d']){const n=$(id);if(n){n.textContent=t;n.hidden=!t;}}}
/** Anima segurar ('draw') ou guardar ('stow'). Fora da sala 3D, só atualiza o estado e o indicador. Devolve onde o item foi guardado. */
function animateHeld(id,{animate,target}={}){
 const it=id?collectibleById(id):null;
 return new Promise(res=>{let done=false,r=null;const finish=()=>{if(done&&r){updateHeldIndicator();res(STOW_TARGETS[r.target]?.label||'');}};r=setHeldItem(it?.shape||null,{animate:in3D()?animate:null,target,onDone:()=>{done=true;finish();}});finish();});
}
const inventoryUI=createInventoryUI({openDialog,toast,level:()=>levelNow(),reducedMotion:()=>reducedMotion,openObject:id=>objectUI.show(id),
 onHold:async it=>{if(in3D()&&entered)$('inventory-dialog').close();await animateHeld(it.id,{animate:'draw'});toast(in3D()?'Segurando: '+it.name+'.':'Segurando: '+it.name+' (indicado no painel).');},
 onStow:async it=>{if(in3D()&&entered)$('inventory-dialog').close();const where=await animateHeld(null,{animate:'stow'});return where;},
 onDeposit:async(it,{wasHeld})=>{if(!wasHeld)return;const near=faceLocker();if(in3D()&&entered&&near)$('inventory-dialog').close();await animateHeld(null,{animate:'stow',target:near?'locker':undefined});},
 onWithdraw:async()=>{updateHeldIndicator();},
 onLockerClose:()=>closeLocker()});
/* ---------------- guias históricos translúcidos: conteúdo em guides.js, painel em guide-ui.js */
const guideUI=createGuideUI({openDialog,onSpeak:()=>{try{guideGesture();}catch{}},openPanel:id=>openDetail(id),startQuiz:()=>startQuiz('room'),openPassport:()=>explorer.openRanking('passport'),stopOtherAudio:()=>narrator.stop(),onMeet:r=>explorer.award({type:'guide',room:r}),openObjects:r=>objectUI.openRoom(r)});
/* ---------------- objetos históricos: conteúdo em objects.js, janela em object-ui.js */
const objectUI=createObjectUI({openDialog,onExamine:id=>explorer.award({type:'object',id}),openPanel:id=>openDetail(id),openDiary:()=>explorer.openRanking('diary'),openInventory:id=>inventoryUI.open({select:id}),level:()=>levelNow(),reducedMotion:()=>reducedMotion,stopOtherAudio:()=>{narrator.stop();guideUI.stop();},volume:()=>effectiveVolume(prefs)});
function startQuiz(scope){resumeQuizAfterDetail=false;quizUI.start(scope,activeRoom);}
function info(title,build){narrator.stop();$('info-title').textContent=title;$('info-content').replaceChildren();build($('info-content'));openDialog($('info-dialog'));}
function showAbout(){info('O projeto e a equipe',root=>{root.append(el('p','Museu virtual educativo desenvolvido em A-Frame e JavaScript para Projeto Aplicado V — Gestão e Produção, UnDF, 2026.2. Professora Cíntia da Costa Souza.'));const list=el('ul');TEAM.forEach(x=>list.append(el('li',x)));root.append(list,el('h3','Uma experiência em construção'),el('p','O acervo reúne 36 presidentes individuais, incluindo interinos, com corte histórico em 02/11/2026. Juntas e pessoas que não exerceram o cargo aparecem separadamente. Os bustos são estudos originais estilizados e provisórios (processo v2), gerados por geometria a partir de uma revisão visual grosseira das fotografias públicas; não são digitalizações nem reconstruções fiéis. Deodoro e Floriano foram o piloto com revisão mais detalhada.'),el('h3','Áudio e acessibilidade'),el('p','As narrações são dramatizações educativas: 19 gravadas no ElevenLabs com voz sintética e as demais pela síntese de voz do navegador. Não imitam vozes reais. Os roteiros permanecem disponíveis em texto. Todo o acervo pode ser consultado sem caminhar pela sala.'),el('h3','Como visitar'),el('p','WASD ou setas para caminhar, arraste para olhar, Espaço, Enter ou E para interagir com o objeto selecionado e C para trocar a câmera (primeira pessoa, terceira pessoa ou visão elevada). Cada sala tem um totem de quiz perto da entrada. No celular e no tablet, use o joystick e o botão de interação. As salas se ligam por portas e escadas; há elevador acessível e acesso direto pelo menu. WebXR exige equipamento compatível e HTTPS; a validação em headset permanece pendente.'),el('p','Sem servidor configurado, a visita é de convidado: progresso, quiz e aparência ficam apenas neste navegador.'));});}
async function showSources(){info('Fontes e créditos',root=>{root.append(el('p','As fichas e dramatizações são sínteses educativas. A classificação separa período histórico, regime e forma de acesso ao cargo. Consulte as fontes originais. Revisão do acervo ampliado em 02/11/2026.'));root.append(el('h3','Dados públicos e referências'));DATA_SOURCES.forEach(s=>{const entry=el('p');entry.append(link(s.name,s.url),document.createTextNode(' · '+s.use));root.append(entry);});const list=el('ul');CATALOG.forEach(p=>{const li=el('li');li.append(link(p.name+' · '+p.sourceName,p.source));list.append(li);});root.append(list,el('h3','Bustos, personagem e ilustração'),el('p','Bustos v2 e personagem do visitante: geometria original gerada no próprio projeto, sem modelos ou texturas externas. Fotografias públicas serviram como referência de comparação para cabelo, pelos faciais, óculos, formato do rosto e traje; as proporções permanecem procedurais. Todas as 36 representações são provisórias e não têm fidelidade facial garantida. Os GLB e prévias da versão anterior continuam no pacote. A ilustração de pedestal é uma composição vetorial original, não um retrato histórico.'));fetch('assets/credits.json').then(r=>r.json()).then(credits=>{const heading=el('h3','36 retratos históricos com licença');root.append(heading);credits.forEach(c=>{const item=el('p',undefined,'credits-line');item.append(link(c.title,c.page),document.createTextNode(' · '+c.artist+' · '+c.license+'. '+c.changes));if(c.licenseUrl)item.append(link(' Licença',c.licenseUrl));root.append(item);});}).catch(()=>root.append(el('p','Créditos completos incluídos no arquivo assets/credits.json.')));root.append(el('h3','Tecnologia'),el('p','A-Frame 1.7.0 e Three.js, conforme licença MIT empacotada. Narrações ElevenLabs e síntese do navegador.'),link('Código-fonte, modelos e roteiros no GitHub ↗','https://github.com/Jasmineggril/Galeria-Presidencial---3D'));});}
ROOMS.forEach(r=>{const option=el('option',r.title);option.value=r.id;$('room-filter').append(option);const t=el('button');t.append(el('b',r.years),el('span',r.title));t.onclick=()=>{changeRoom(r.id);document.querySelector('.museum-layout').scrollIntoView({behavior:'smooth'});};$('timeline-items').append(t);});
SPECIALS.forEach(s=>{const a=el('article',undefined,'special-item');a.append(el('small',s.kind),el('h3',s.name),el('p',s.years),el('p',s.summary),link('Consultar a fonte ↗',s.source));$('special-grid').append(a);});
$('search').oninput=()=>{if($('search').value.trim())$('room-filter').value='all';renderCollection();};$('room-filter').onchange=()=>renderCollection();$('previous-room').onclick=()=>changeRoom(activeRoom===1?6:activeRoom-1);$('next-room').onclick=()=>changeRoom(activeRoom===6?1:activeRoom+1);$('specials-button').onclick=()=>$('specials').scrollIntoView({behavior:'smooth'});
$('enter-button').onclick=()=>{startVisit();if(entered&&!mode2d)revealGallery();};for(const id of ['read-button','collection-button','fallback-collection'])$(id).onclick=()=>$('collection').scrollIntoView({behavior:'smooth'});$('dismiss-tutorial').onclick=()=>{setHelp(false,{returnFocus:false});$('scene-container').focus({preventScroll:true});};$('help-button').onclick=()=>setHelp($('onboarding').hidden);
/* Painel de ajuda: × no topo, Esc fecha, foco vai ao painel e volta ao botão "?". */
function setHelp(open,{returnFocus=true}={}){const ob=$('onboarding');if(open)ui.open('onboarding',{kind:'panel',area:'scene',close:()=>setHelp(false,{returnFocus:false})});ob.hidden=!open;if(open){ob.scrollTop=0;ob.focus({preventScroll:true});}else if(returnFocus&&ob.contains(document.activeElement))$('help-button').focus({preventScroll:true});}
$('close-onboarding').onclick=()=>setHelp(false);
new MutationObserver(()=>{const open=!$('onboarding').hidden;$('help-button').setAttribute('aria-expanded',String(open));if(open){if(!ui.isOpen('onboarding'))ui.open('onboarding',{kind:'panel',area:'scene',close:()=>setHelp(false,{returnFocus:false})});}else ui.closed('onboarding');}).observe($('onboarding'),{attributes:true,attributeFilter:['hidden']});
/* "Mais opções": qualidade, início, tela cheia e RV num menu recolhível em telas menores. */
function setMore(open){if(open)ui.open('scene-more',{kind:'menu',close:()=>setMore(false)});else ui.closed('scene-more');$('more-button').setAttribute('aria-expanded',String(open));$('scene-more').classList.toggle('open',open);if(open)fitMenu($('scene-more'));if(open)firstItem($('scene-more'))?.focus({preventScroll:true});}
/* Primeiro botão útil de um painel do HUD (o × do cabeçalho fica por último na ordem de preferência). */
function firstItem(m){return [...m.querySelectorAll('button:not(:disabled)')].find(b=>!b.classList.contains('menu-close'));}
$('scene-more-close').onclick=()=>{setMore(false);$('more-button').focus({preventScroll:true});};
$('rooms-menu-close').onclick=()=>{setRoomsMenu(false);$('hud-rooms').focus({preventScroll:true});};
$('more-button').onclick=()=>setMore($('more-button').getAttribute('aria-expanded')!=='true');
$('scene-more').addEventListener('click',e=>{const b=e.target.closest('button');if(b&&b.id!=='quality-button'&&!b.classList.contains('menu-close'))setTimeout(()=>setMore(false),0);});
document.addEventListener('pointerdown',e=>{if($('more-button').getAttribute('aria-expanded')==='true'&&!e.target.closest('#scene-more,#more-button'))setMore(false);if($('hud-rooms').getAttribute('aria-expanded')==='true'&&!e.target.closest('#rooms-menu,#hud-rooms'))setRoomsMenu(false);});
// Esc fecha só a superfície do topo (o <dialog> nativo cuida de si); o foco volta a quem a abriu.
const ESC_FOCUS={'scene-more':'more-button',onboarding:'help-button','rooms-menu':'hud-rooms','tour-panel':'hud-tours'};
/* Devolve o foco ao botão de origem; se ele estiver escondido dentro do Menu fechado, ao botão Menu. */
function focusBack(id){let t=$(ESC_FOCUS[id]);if(t&&t.checkVisibility&&!t.checkVisibility()&&t.closest('#scene-more'))t=$('more-button');t?.focus({preventScroll:true});}
document.addEventListener('keydown',e=>{if(e.key!=='Escape'||document.querySelector('dialog[open]'))return;
 const id=ui.escape();if(!id)return;e.preventDefault();focusBack(id);});
setInputGate(()=>ui.blocksScene());
// Menus da barra: altura limitada ao espaço que sobra na galeria (ela corta o que passa da borda).
function fitMenu(m){m.style.removeProperty('--menu-max');const g=document.querySelector('.gallery').getBoundingClientRect(),t=m.getBoundingClientRect().top;m.style.setProperty('--menu-max',Math.max(140,Math.floor(g.bottom-t-10))+'px');}
/* ---------------- HUD: menu de salas, atalhos, modo simplificado/completo */
function setRoomsMenu(open){const m=$('rooms-menu'),items=$('rooms-menu-items');if(open){ui.open('rooms-menu',{kind:'menu',close:()=>setRoomsMenu(false)});items.replaceChildren();ROOMS.forEach(r=>{const b=el('button',pad2(r.id)+' · '+r.title,'tool-button room-jump');b.type='button';if(r.id===activeRoom)b.setAttribute('aria-current','true');b.onclick=()=>{setRoomsMenu(false);if(r.id!==activeRoom)travel({room:r.id,arrival:'entry',via:'elevator'});};items.append(b);});}else ui.closed('rooms-menu');$('hud-rooms').setAttribute('aria-expanded',String(open));m.classList.toggle('open',open);if(open)fitMenu(m);if(open)firstItem(m)?.focus({preventScroll:true});}
$('hud-rooms').onclick=()=>setRoomsMenu($('hud-rooms').getAttribute('aria-expanded')!=='true');
$('hud-passport').onclick=()=>explorer.openRanking('passport');$('hud-diary').onclick=()=>explorer.openRanking('diary');$('open-diary').onclick=()=>explorer.openRanking('diary');
$('hud-inventory').onclick=()=>inventoryUI.open();$('open-inventory').onclick=()=>inventoryUI.open();
$('open-objects').onclick=()=>objectUI.openRoom(activeRoom);
/* Modo do HUD: no simplificado (e em telas estreitas) os atalhos secundários vão para o menu "⋯". */
const narrowHud=matchMedia('(max-width:700px)');
/* Ordem fixa dos atalhos; no celular o Passaporte também vai para o Menu, para a barra caber numa linha. */
const HUD_ORDER=['hud-passport','hud-tours','hud-diary','hud-inventory','hud-ranking','hud-audio','hud-settings'];
function placeHudButtons(simple){const main=$('hud-main'),more=$('scene-more'),help=$('help-button');$('scene-tools').dataset.hud=simple?'simples':'completo';
 for(const id of HUD_ORDER){const b=$(id),inMenu=simple&&(b.hasAttribute('data-secondary')||narrowHud.matches);if(inMenu){if(b.parentElement!==more)more.append(b);}else if(b.parentElement!==main)main.insertBefore(b,help);}}
/* Completo só quando todos os atalhos (com rótulo) cabem numa linha da barra; senão, o modo compacto entra sozinho. */
function applyHudLayout(){const tools=$('scene-tools');if(prefs.hud==='simples'||narrowHud.matches){placeHudButtons(true);return;}placeHudButtons(false);if(tools.hidden)return;const cam=tools.querySelector('.camera-modes'),last=$('more-button');if(cam&&last&&last.getBoundingClientRect().top-cam.getBoundingClientRect().top>8)placeHudButtons(true);}
narrowHud.addEventListener?.('change',applyHudLayout);
if(window.ResizeObserver){let hudFrame=0;new ResizeObserver(()=>{cancelAnimationFrame(hudFrame);hudFrame=requestAnimationFrame(applyHudLayout);}).observe(document.querySelector('.gallery'));}
/* ---------------- configurações: leitura, contraste, movimento, áudio e FPS */
function applyPrefs(){reducedMotion=wantsReducedMotion(prefs,systemReduced);setReducedMotion(prefs.motion==='sistema'?null:reducedMotion);const root=document.documentElement;root.style.setProperty('--text-scale',String(prefs.textScale));root.classList.toggle('text-large',prefs.textScale>1);root.classList.toggle('high-contrast',prefs.contrast);root.classList.toggle('reduce-motion',reducedMotion);
 const vol=effectiveVolume(prefs);narrator.setVolume(vol);guideUI.setVolume?.(vol);objectUI.setVolume?.(vol);if(prefs.muted){narrator.stop();guideUI.stop();objectUI.stop?.();}
 $('narrate-volume').value=String(prefs.volume);$('hud-audio').setAttribute('aria-pressed',String(prefs.muted));$('hud-audio').title=prefs.muted?'Narrações silenciadas: toque para ativar':'Silenciar as narrações';$('hud-audio-icon').textContent=prefs.muted?'🔇':'🔊';
 const cap=$('guide-captions');if(cap&&cap.checked!==prefs.captions){cap.checked=prefs.captions;cap.dispatchEvent(new Event('change'));}$('audio-caption').hidden=!prefs.captions;
 applyHudLayout();setFps(prefs.showFps);}
function setPref(patch){const mode=patch.mode!==undefined?normalizeMode(patch.mode):null,modeChanged=mode&&mode!==qm.mode;prefs=savePrefs({...prefs,...patch});applyPrefs();if(modeChanged)setExperienceMode(mode);fillSettings();}
function fillSettings(){const f=$('settings-form');f.querySelectorAll('[name=hud]').forEach(r=>r.checked=r.value===prefs.hud);f.querySelectorAll('[name=mode]').forEach(r=>r.checked=r.value===qm.mode);f.textScale.value=String(prefs.textScale);f.contrast.checked=prefs.contrast;f.motion.value=prefs.motion;f.transitions.value=prefs.transitions;f.muted.checked=prefs.muted;f.volume.value=String(prefs.volume);f.captions.checked=prefs.captions;f.showFps.checked=prefs.showFps;}
$('settings-form').addEventListener('input',e=>{const f=e.currentTarget;setPref({mode:f.querySelector('[name=mode]:checked')?.value,hud:f.querySelector('[name=hud]:checked')?.value,textScale:Number(f.textScale.value),contrast:f.contrast.checked,motion:f.motion.value,transitions:f.transitions.value,muted:f.muted.checked,volume:Number(f.volume.value),captions:f.captions.checked,showFps:f.showFps.checked});});
$('settings-form').addEventListener('submit',e=>e.preventDefault());
$('settings-reset').onclick=()=>{setPref({...DEFAULT_PREFS});toast('Configurações padrão restauradas.');};
function openSettings(){fillSettings();openDialog($('settings-dialog'));$('settings-title').focus({preventScroll:true});}
$('hud-settings').onclick=openSettings;$('footer-settings').onclick=openSettings;
$('hud-audio').onclick=()=>{setPref({muted:!prefs.muted});toast(prefs.muted?'Narrações silenciadas. Reative pelo botão de áudio ou nas configurações.':'Narrações ativadas.');};
/* Medidor de FPS (apenas medição, opcional). */
const fps=createFpsMeter();let fpsRaf=0,fpsShown=0;
function setFps(on){const m=$('fps-meter');m.hidden=!on;cancelAnimationFrame(fpsRaf);fps.reset();if(!on)return;const loop=t=>{fps.frame(t);if(t-fpsShown>500){fpsShown=t;const st=fps.stats();m.textContent=st.fps+' FPS · pior quadro '+st.worstMs+' ms';}fpsRaf=requestAnimationFrame(loop);};fpsRaf=requestAnimationFrame(loop);}
window.GP_FPS=()=>fps.stats();
/* ---------------- visitas guiadas */
const tourUI=createTourUI({ui,store,isBlocked:()=>!!document.querySelector('dialog[open]')||travelling,announce:t=>{$('tour-step')&&($('tour-step').dataset.live=t);},
 goToStop:stop=>{if(stop.room!==activeRoom)changeRoom(stop.room);if(!ready||!entered||!in3D())return;if(stop.type==='station')goTo(stop.id);else if(stop.type==='object')goToObject(stop.id);else if(stop.type==='guide'||stop.type==='quiz')goToGuide();},
 openStop:stop=>{if(stop.type==='station')openDetail(stop.id);else if(stop.type==='object')objectUI.show(stop.id);else if(stop.type==='guide')guideUI.open(stop.room);else if(stop.type==='quiz')startQuiz('room');}});
applyPrefs();
$('hud-tours').onclick=()=>{if(tourUI.isOpen)tourUI.close(false);else tourUI.open();};$('open-tours').onclick=()=>{tourUI.open();$('tour-panel').scrollIntoView({behavior:reducedMotion?'auto':'smooth',block:'nearest'});};
/* Compartilhar museu: QR Code estático, link nativo de compartilhamento e cópia do endereço. */
const MUSEUM_URL='https://galeriapresidencial3d.vercel.app/';
function shareStatus(text){$('share-status').textContent=text;}
async function copyMuseumUrl(){try{await navigator.clipboard.writeText(MUSEUM_URL);}catch{const t=document.createElement('textarea');t.value=MUSEUM_URL;t.setAttribute('readonly','');t.style.cssText='position:fixed;opacity:0';document.body.append(t);t.select();let ok=false;try{ok=document.execCommand('copy');}catch{}t.remove();if(!ok){shareStatus('Não foi possível copiar. Selecione o endereço acima e copie manualmente.');return false;}}shareStatus('Endereço copiado: '+MUSEUM_URL);return true;}
$('copy-url-button').onclick=copyMuseumUrl;
$('share-button').onclick=async()=>{const data={title:'Galeria Presidencial 3D',text:'Escaneie e explore a Galeria Presidencial 3D',url:MUSEUM_URL};if(navigator.share&&(!navigator.canShare||navigator.canShare(data))){try{await navigator.share(data);shareStatus('Obrigado por compartilhar o museu!');}catch(err){if(err?.name!=='AbortError')copyMuseumUrl();}}else copyMuseumUrl();};
$('share-nav-button').onclick=()=>{$('compartilhar').scrollIntoView({behavior:reducedMotion?'auto':'smooth',block:'start'});$('share-title').setAttribute('tabindex','-1');$('share-title').focus({preventScroll:true});};
$('reset-view').onclick=()=>{if(activeRoom===1)goHome();else travel({room:1,arrival:'entry',via:'elevator'});};$('fullscreen-button').onclick=()=>toggleFullscreen().catch(()=>toast('Tela cheia indisponível neste navegador.'));
$('home-link').onclick=e=>{e.preventDefault();window.scrollTo({top:0,behavior:'smooth'});};$('vr-button').onclick=async()=>{try{startVisit(false);await enterXR();}catch{toast('Não foi possível iniciar a sessão de realidade virtual.');}};
// Joystick virtual: o ponteiro que começa nele fica preso a ele; outro dedo pode girar a câmera ao mesmo tempo.
(()=>{const pad=$('joystick'),knob=$('joystick-knob');let id=null,cx=0,cy=0,R=1;
 const move=e=>{const dx=e.clientX-cx,dy=e.clientY-cy,len=Math.hypot(dx,dy),k=len>R?R/len:1;knob.style.transform=`translate(${dx*k}px,${dy*k}px)`;setJoystick(dx/R,dy/R);pad.setAttribute('aria-valuetext',len<R*.12?'parado':'em movimento');};
 const stop=()=>{id=null;knob.style.transform='';setJoystick(0,0);pad.setAttribute('aria-valuetext','parado');};
 pad.addEventListener('pointerdown',e=>{e.preventDefault();id=e.pointerId;const b=pad.getBoundingClientRect();cx=b.left+b.width/2;cy=b.top+b.height/2;R=b.width/2;try{pad.setPointerCapture(e.pointerId);}catch{}move(e);});
 pad.addEventListener('pointermove',e=>{if(e.pointerId===id){e.preventDefault();move(e);}});
 for(const t of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(t,e=>{if(e.pointerId===id)stop();});
 window.addEventListener('blur',stop);
})();
$('interact-button').onclick=()=>interact();$('interact-action').onclick=()=>interact();
for(const [id,delta] of [['prev-view',-1],['next-view',1]])$(id).onclick=()=>{const m=members(activeRoom);viewIndex=(viewIndex+delta+m.length)%m.length;goTo(m[viewIndex].id);};
$('narrate-play').onclick=()=>narrator.play();$('narrate-pause').onclick=()=>narrator.pause();$('narrate-restart').onclick=()=>narrator.restart();$('narrate-stop').onclick=()=>narrator.stop();$('dock-stop').onclick=()=>narrator.stop();$('narrate-volume').oninput=()=>narrator.setVolume(Number($('narrate-volume').value));
$('next-panel').onclick=()=>openDetail(CATALOG[(CATALOG.indexOf(current)+1)%CATALOG.length].id);$('previous-panel').onclick=()=>openDetail(CATALOG[(CATALOG.indexOf(current)+CATALOG.length-1)%CATALOG.length].id);
$('start-quiz').onclick=()=>startQuiz('room');$('open-canteen').onclick=()=>canteenUI.open(activeRoom);$('open-guide').onclick=()=>guideUI.open(activeRoom);$('general-quiz').onclick=()=>startQuiz('all');$('quiz-next').onclick=()=>quizUI.next();$('quiz-back').onclick=()=>$('quiz-dialog').close();$('sources-button').onclick=showSources;$('footer-credits').onclick=showSources;$('about-button').onclick=showAbout;
$('avatar-button').onclick=openAvatar;$('account-button').onclick=()=>openAccount();$('ranking-button').onclick=()=>explorer.openRanking('passport');$('hud-ranking').onclick=()=>explorer.openRanking('passport');
$('avatar-save').onclick=()=>{currentAvatar=saveAvatar(currentAvatar);savedAvatar=currentAvatar;const p=loadProgress();if(loadSession()&&!isGuestMode())saveProgress({...p,avatar:currentAvatar});applyVisitorAvatar(currentAvatar);toast(loadSession()&&!isGuestMode()?'Aparência salva e sincronizada com sua conta.':'Aparência salva neste navegador (modo convidado).');$('avatar-dialog').close();};
$('avatar-reset').onclick=()=>{currentAvatar={...clearAvatar()};buildAvatarForm();refreshPreviewModel();toast('Aparência padrão restaurada. Salve para aplicar na sala.');};
$('scene-container').tabIndex=0;$('scene-container').setAttribute('aria-label','Ambiente virtual do museu. Use WASD ou as setas para caminhar, Espaço, Enter ou E para interagir com o objeto selecionado e C para trocar a câmera.');
function failed(reason){clearTimeout(loadTimeout);$('scene-fallback').hidden=false;$('fallback-reason').textContent=reason;$('gallery-status').textContent='ACERVO ACESSÍVEL EM TEXTO';$('entry-overlay').hidden=true;
 // Recuperação: recarregar só ajuda se existe gráfica e a cena não começou
 // (timeout, biblioteca atrasada ou rede instável); o modo 2D fica à mão.
 $('fallback-retry').hidden=!(caps.webgl&&!sceneStarted);
 $('fallback-mode').hidden=false;}
/* A biblioteca 3D (A-Frame, ~1,2 MB) é baixada sob demanda: no modo 2D ela
   nem é pedida e, em conexão lenta, a página de texto renderiza primeiro. */
let aframeLoad=null;
function loadAFrame(){
 if(window.AFRAME)return Promise.resolve(true);
 if(!aframeLoad)aframeLoad=new Promise(res=>{const s=document.createElement('script');s.src='vendor/aframe.min.js';s.async=true;s.onload=()=>res(true);s.onerror=()=>res(false);document.head.append(s);});
 return aframeLoad;
}
renderRooms();renderCollection();loadTimeout=setTimeout(()=>{if(!sceneStarted&&!mode2d)failed('A sala 3D está demorando para carregar. Continue pelo acervo em texto.');},25000);
const startMode=['first','third','iso'].includes(store.get('gp.camera'))?store.get('gp.camera'):'third';
async function boot3D(){
 if(sceneStarting||sceneStarted)return;
 sceneStarting=true;
 const ok=await loadAFrame();
 if(!ok){sceneStarting=false;failed('A biblioteca da sala 3D não pôde ser baixada. Verifique a conexão e tente novamente.');return;}
 if(sceneStarted)return;
 initializeScene({
  ready(){sceneStarting=false;sceneStarted=true;ready=true;clearTimeout(loadTimeout);$('scene-fallback').hidden=true;$('gallery-status').textContent='GALERIA 3D · SALA 01';$('enter-button').disabled=false;$('enter-button').textContent='Entrar no museu →';showHeld();setMovement(false);applyMode(startMode);applyLevel(levelNow());if(!autoRaf)autoRaf=requestAnimationFrame(autoTick);},
  error:failed,
  contextLost(){qm.noteContextLost();enter2D('A gráfica 3D perdeu o contexto (placa de vídeo, driver ou economia de energia).');toast('A sala 3D perdeu a conexão com a placa de vídeo. O museu segue no modo 2D acessível — fichas, quizzes e progresso continuam intactos.');},
  contextRestored(){toast('A gráfica 3D voltou a responder. Use “Voltar à sala 3D” no painel do modo 2D para retomar.');},
  detail:openDetail,quiz:()=>startQuiz('room'),canteen:()=>canteenUI.open(activeRoom),guide:()=>{if(isXR()){toast('A conversa com o guia abre fora da realidade virtual. Saia do modo RV para ler e ouvir o guia.');return;}guideUI.open(activeRoom);},
  // Vitrines: scene.js chama callbacks.object(id) por Espaço, Enter, E, clique, toque, HUD e controle.
  object:id=>{if(isXR()){toast('A ficha do objeto abre fora da realidade virtual. Saia do modo RV para ler a ficha.');return;}narrator.stop();objectUI.show(id);},
  locker:()=>{if(isXR()){toast('O guarda-volumes abre fora da realidade virtual.');return;}narrator.stop();inventoryUI.open({mode:'locker'});},travel,lobby:leaveToLobby,finish:finishTour,
  nextMembers:id=>room(id)?members(id):[],
  narrate:p=>{current=find(p.id);narrator.load(current.narration,recordings[current.id]);narrator.play();},
  location:p=>{if(p&&p.zone){renderRoute(p.zone);return;}$('current-location').textContent=p?.name||room(activeRoom).title;},
  prompt:pr=>{const box=$('interact-prompt');if(!pr||!entered){box.hidden=true;$('interact-button').classList.remove('ready');$('interact-button').textContent='Interagir';return;}$('interact-text').textContent=pr.text;$('interact-label').textContent=pr.action;$('interact-button').textContent=pr.action;$('interact-button').setAttribute('aria-label',pr.action+': '+pr.text);keyHint(pr.action);box.hidden=false;$('interact-button').classList.add('ready');},
  notice:toast,mode:m=>applyMode(m),
  xr:active=>{narrator.stop();if(active){document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('onboarding').hidden=true;}else if(entered)setMovement(true);}
 },members(1),{...room(1),name:room(1).title},{avatar:savedAvatar,mode:startMode,quality});
}
// Nível inicial: modo 2D escolhido, sem WebGL ou aparelho com recursos
// limitados → a sala 3D nem inicia (economia de abertura) e o acervo textual
// assume de imediato. Caso contrário, a cena é preparada normalmente.
if(qm.level==='2d'){
 enter2D(qm.mode==='2d'?'Você escolheu o modo 2D acessível.':caps.webgl===false?'Este navegador não oferece WebGL, então o museu começa no modo 2D acessível.':caps.reasons.length?'O navegador informa '+caps.reasons.join(' e ')+', então o museu começa no modo 2D acessível.':'');
 $('enter-button').disabled=false;$('enter-button').textContent='Explorar o acervo →';
 updateQualityButton();
}else boot3D();
$('fallback-retry').onclick=()=>location.reload();
$('fallback-mode').onclick=()=>{$('scene-fallback').hidden=true;setExperienceMode('2d');};
supportsXR().then(s=>{if(s){$('vr-button').disabled=false;$('vr-button').textContent='Entrar em RV';}});window.addEventListener('pagehide',()=>narrator.stop());
/* Falhas não previstas (rede instável, áudio indisponível, recurso externo):
   aviso compreensível uma única vez, sem travar a visita e sem perder o
   progresso — as janelas e o acervo textual continuam funcionando. */
let faultNotice='';
function reportFault(message){if(message===faultNotice)return;faultNotice=message;toast(message);}
window.addEventListener('unhandledrejection',e=>{
 const text=String((e&&e.reason&&(e.reason.message||e.reason))||'');
 if(/fetch|network|load failed|offline/i.test(text))reportFault('Falha de conexão ao carregar um recurso. Sua visita continua salva — tente novamente.');
 else if(/audio|decode|media/i.test(text))reportFault('Um áudio não pôde ser carregado. O roteiro escrito continua disponível na ficha.');
 else reportFault('Um recurso não carregou por completo. Sua visita continua salva.');
});
window.addEventListener('error',e=>{
 const t=e.target;
 if(!t||t===window||!t.tagName)return;
 // Erros de download de <script>, <link> e <audio> (captura na fase de captura).
 if(t.tagName==='SCRIPT'&&t.src&&t.src.includes('aframe'))return; // loadAFrame já trata
 if(['SCRIPT','LINK','AUDIO'].includes(t.tagName))reportFault('Um recurso não pôde ser baixado ('+t.tagName.toLowerCase()+'). Verifique a conexão e continue pelo acervo.');
},true);
// Para testes e depuração no navegador (somente leitura).
window.GP_DEBUG={state:getVisitorState};
// Estado dos modos de experiência (somente leitura): usado pelos testes de
// navegador e para diagnosticar o visitante ("qual modo está ativo?").
window.GP_QUALITY=()=>{const s=qm.status();return {mode:s.mode,level:s.level,detail:s.detail,fps:s.fps,decisions:s.decisions,levelSource:s.levelSource,contextLosses:s.contextLosses,offered:s.offered,mode2d,sceneStarted,scene:sceneStarted?getQualityInfo():null};};

/* ---------------- Controle remoto de TV e controle de video game */
// Foco linear dentro da janela aberta (ou da página), para setas do controle remoto e direcional.
const FOCUSABLE='button:not([disabled]),a[href],input:not([disabled]):not([type=hidden]),select:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
function focusables(root){return [...root.querySelectorAll(FOCUSABLE)].filter(e=>!e.closest('[hidden]')&&e.getClientRects().length);}
function moveFocus(dir){const top=ui.top(),root=document.querySelector('dialog[open]')||(top&&top.kind!=='modal'&&$(top.id))||document.body;const list=focusables(root);const n=nextFocusIndex(list.length,list.indexOf(document.activeElement),dir);if(n>=0){list[n].focus();list[n].scrollIntoView?.({block:'nearest',inline:'nearest'});}}
window.addEventListener('keydown',e=>{
 const d=document.querySelector('dialog[open]');
 // Tecla "voltar" de controles remotos fecha a janela aberta.
 if(d&&['BrowserBack','GoBack','Back'].includes(e.key)){e.preventDefault();d.close();return;}
 if(!d)return;
 const t=e.target,tag=(t.tagName||'').toLowerCase(),typing=tag==='input'&&!['button','checkbox','radio','submit'].includes(t.type)||tag==='textarea'||tag==='select';
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(tag==='select'||t.type==='range')return;e.preventDefault();moveFocus(e.key==='ArrowDown'?'down':'up');}
 else if((e.key==='ArrowLeft'||e.key==='ArrowRight')&&!typing&&t.type!=='range'&&t.getAttribute?.('role')!=='tab'&&t.tagName!=='CANVAS'){e.preventDefault();moveFocus(e.key==='ArrowRight'?'right':'left');}
},true);
let gpTimer=0,gpPrev=null,gpHeld={dir:null,since:0,last:null},gpAnnounced=false,gpLast=performance.now();
function gamepadMode(){if(gpAnnounced)return;gpAnnounced=true;document.documentElement.classList.add('gamepad');keyHint();toast('Controle conectado: analógicos andam e giram a câmera, A interage, B volta, Y troca a câmera, LB/RB peça anterior/seguinte.');}
function pollGamepad(){
 const pads=[...(navigator.getGamepads?.()||[])].filter(p=>p&&p.connected);
 if(!pads.length){clearInterval(gpTimer);gpTimer=0;gpPrev=null;setJoystick(0,0);return;}
 const now=performance.now(),dt=Math.min(.1,(now-gpLast)/1000);gpLast=now;
 const cur=readGamepad(pads[0]),pressed=newlyPressed(gpPrev,cur);gpPrev=cur;
 if(pressed.length||cur.move.x||cur.move.y||cur.look.x||cur.look.y)gamepadMode();
 const dialog=document.querySelector('dialog[open]'),inScene=entered&&!dialog&&!travelling&&!isXR()&&!ui.blocksScene();
 if(inScene){
  setJoystick(cur.move.x,cur.move.y);lookBy(cur.look.x,cur.look.y,dt);
  if(cur.buttons.lt)zoomCamera(4*dt);if(cur.buttons.rt)zoomCamera(-4*dt);
  for(const b of pressed){
   if(b==='a')interact();else if(b==='y')applyMode(nextMode(getCameraMode()));
   else if(b==='x'||b==='start')setHelp($('onboarding').hidden);
   else if(b==='lb')$('prev-view').click();else if(b==='rb')$('next-view').click();
   else if(b==='select')toggleFullscreen().catch(()=>{});
  }
  return;
 }
 setJoystick(0,0);
 // Menus, fichas e página: direcional move o foco, A confirma, B volta.
 const dir=menuDirection(cur);
 if(dir!==gpHeld.dir)gpHeld={dir,since:now,last:null};
 if(dir&&shouldRepeat(now-gpHeld.since,gpHeld.last)){gpHeld.last=now-gpHeld.since;moveFocus(dir);}
 for(const b of pressed){
  if(b==='a'){const el=document.activeElement;if(el&&el!==document.body&&el.matches(FOCUSABLE))el.click();else if(!entered&&!dialog&&!$('enter-button').disabled)$('enter-button').focus();}
  else if(b==='b'){if(dialog)dialog.close();else{const id=ui.escape();if(id)focusBack(id);}}
  else if(b==='start'&&!entered&&!dialog&&ready)startVisit();
 }
}
window.addEventListener('gamepadconnected',()=>{if(!gpTimer){gpLast=performance.now();gpTimer=setInterval(pollGamepad,33);}});
/* ---------------- links de outras páginas (ex.: História da Presidência): ?sala=N abre a sala; ?ficha=id abre a ficha */
{const q=new URLSearchParams(location.search),sala=Number(q.get('sala')),ficha=q.get('ficha');
 if(room(sala))changeRoom(sala);
 if(ficha&&CATALOG.some(p=>p.id===ficha))openDetail(ficha);
 else if(room(sala))requestAnimationFrame(()=>document.querySelector('.museum-layout')?.scrollIntoView({block:'start'}));}
