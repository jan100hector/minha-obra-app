/* Trena digital — câmera + referência, realidade aumentada (WebXR/ARCore) e manual */
(function(){
  const $ = id => document.getElementById(id);
  const fmt = (n, d=2) => n.toLocaleString('pt-BR', {minimumFractionDigits: d, maximumFractionDigits: d});
  const num = id => { const v = Number(String($(id).value).replace(',', '.')); return isFinite(v) && v > 0 ? v : 0; };
  let mode = 'ref';
  let lastErr = { ref: null, ar: null };

  /* ================= Medidas A/B, área e lista ================= */
  let saved = []; try{ saved = JSON.parse(localStorage.getItem('mo_trena_saved')) || []; }catch(e){}
  const persist = () => { try{ localStorage.setItem('mo_trena_saved', JSON.stringify(saved)); }catch(e){} };
  function updArea(){
    $('trArea').textContent = fmt(num('trA') * num('trB')) + ' m²';
    const tot = saved.reduce((s, x) => s + x.a * x.b, 0);
    $('trTotalRow').classList.toggle('hidden', !saved.length);
    $('trTotal').textContent = fmt(tot) + ' m²';
    const ul = $('trSaved'); ul.innerHTML = '';
    saved.forEach((x, i) => {
      const li = document.createElement('li');
      li.innerHTML = `<span>Área ${i+1}: ${fmt(x.a)} × ${fmt(x.b)} m = <b>${fmt(x.a*x.b)} m²</b></span><button type="button" aria-label="Remover área ${i+1}"><svg class="i"><use href="#i-trash"/></svg></button>`;
      li.querySelector('button').onclick = () => { saved.splice(i, 1); persist(); updArea(); };
      ul.appendChild(li);
    });
  }
  ['trA', 'trB'].forEach(id => $(id).addEventListener('input', updArea));
  $('trAdd').onclick = () => {
    const a = num('trA'), b = num('trB');
    if(!a || !b){ MONative.toast('Preencha as medidas A e B primeiro.'); return; }
    saved.push({ a, b }); persist(); updArea();
    $('trA').value = ''; $('trB').value = ''; updArea();
    MONative.toast('Área somada à lista');
  };
  function setMeasure(which, meters, errPct){
    const id = which === 'A' ? 'trA' : 'trB';
    $(id).value = meters.toFixed(2); $(id).classList.remove('filled'); void $(id).offsetWidth; $(id).classList.add('filled');
    updArea();
    if(errPct != null) $('trErr').textContent = `Margem de erro estimada desta medida: ±${errPct.toFixed(0)}% (cerca de ±${fmt(meters * errPct / 100)} m). Confirme com trena física antes de comprar.`;
    MONative.toast('Medida ' + which + ': ' + fmt(meters) + ' m');
  }
  function errTextFor(m){
    if(m === 'manual') return 'Medidas digitadas: a precisão é a da sua trena física.';
    if(m === 'ar') return 'Realidade aumentada: erro típico de 1 a 5 cm por metro, maior em paredes lisas, pouca luz ou acima de 5 m.';
    return 'Câmera com referência: erro típico de 3% a 10%, desde que a referência esteja na mesma parede e a foto seja de frente.';
  }

  /* ================= Envio para as calculadoras ================= */
  document.querySelectorAll('[data-send]').forEach(b => b.onclick = () => {
    const k = b.dataset.send, a = num('trA'), bb = num('trB');
    const tot = saved.reduce((s, x) => s + x.a * x.b, 0);
    const area = saved.length ? tot + (a && bb ? a * bb : 0) : a * bb;
    let pre = null;
    if(k === 'pintura' || k === 'reboco' || k === 'contrapiso'){ if(!area){ MONative.toast('Meça A e B (ou some áreas) primeiro.'); return; } pre = { area: area.toFixed(2) }; }
    else { if(!a || !bb){ MONative.toast('Preencha as medidas A e B.'); return; }
      pre = k === 'muro' ? { length: a.toFixed(2), height: bb.toFixed(2) } : { length: a.toFixed(2), width: bb.toFixed(2) }; }
    stopCam();
    if(MO.from === k && history.state && history.state.v === 'trena'){
      history.back();
      setTimeout(() => { Object.keys(pre).forEach(id => { const el = $(id); if(el){ el.value = pre[id]; el.classList.remove('filled'); void el.offsetWidth; el.classList.add('filled'); } }); MONative.toast('Medidas enviadas para a calculadora'); }, 90);
    }else{
      MOCalc.openCalc(k, pre);
      MONative.toast('Medidas enviadas para a calculadora');
    }
  });

  /* ================= Modos ================= */
  function setMode(m){
    mode = m;
    document.querySelectorAll('[data-trmode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.trmode === m)));
    $('trRef').classList.toggle('hidden', m !== 'ref');
    $('trAr').classList.toggle('hidden', m !== 'ar');
    $('trErr').textContent = errTextFor(m);
    if(m !== 'ref') stopCam();
    if(m === 'ar') checkAR();
    if(m === 'manual') $('trA').focus();
  }
  document.querySelectorAll('[data-trmode]').forEach(b => b.onclick = () => setMode(b.dataset.trmode));

  /* ================= Câmera + objeto de referência ================= */
  const cv = $('trCanvas'), cx = cv.getContext('2d'), video = $('trVideo'), camBox = $('trCamBox');
  let stream = null, base = null; // base = canvas com a foto
  let refPts = [], lines = [[]], dragging = null;

  async function startCam(){
    if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){ return usePhoto('camera'); }
    try{
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
      video.srcObject = stream; await video.play();
      camBox.classList.add('live'); $('trCamEmpty').classList.add('hidden');
      cv.width = video.videoWidth; cv.height = video.videoHeight; drawGuide();
      $('trCamBtns').classList.add('hidden'); $('trShot').classList.remove('hidden'); $('trSteps').classList.add('hidden');
    }catch(e){
      console.warn(e);
      MONative.toast('Não consegui abrir a câmera ao vivo. Abrindo a câmera de fotos…');
      usePhoto('camera');
    }
  }
  function drawGuide(){
    if(!stream) return;
    cx.clearRect(0, 0, cv.width, cv.height);
    cx.strokeStyle = 'rgba(255,255,255,.7)'; cx.lineWidth = Math.max(2, cv.width / 400);
    const w = cv.width, h = cv.height; cx.beginPath();
    cx.moveTo(w/2 - 30, h/2); cx.lineTo(w/2 + 30, h/2); cx.moveTo(w/2, h/2 - 30); cx.lineTo(w/2, h/2 + 30); cx.stroke();
    cx.strokeRect(w * .08, h * .08, w * .84, h * .84);
  }
  function stopCam(){
    if(stream){ stream.getTracks().forEach(t => t.stop()); stream = null; }
    camBox.classList.remove('live'); video.srcObject = null;
    if(!base){ $('trCamBtns').classList.remove('hidden'); $('trShot').classList.add('hidden'); }
  }
  $('trLive').onclick = startCam;
  $('trPhoto').onclick = () => usePhoto('gallery');
  $('trShot').onclick = () => {
    if(!stream) return;
    const s = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));
    const c = document.createElement('canvas'); c.width = Math.round(video.videoWidth * s); c.height = Math.round(video.videoHeight * s);
    c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
    stopCam(); setBase(c);
  };
  async function usePhoto(src){
    const d = await MONative.pickImage(src); if(!d) return;
    const im = await MONative.loadImage(d);
    const s = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    setBase(c);
  }
  function setBase(c){
    base = c; cv.width = c.width; cv.height = c.height; camBox.classList.add('has-img');
    refPts = []; lines = [[]];
    $('trCamEmpty').classList.add('hidden'); $('trShot').classList.add('hidden');
    $('trCamBtns').classList.remove('hidden'); $('trLive').innerHTML = '<svg class="i"><use href="#i-camera"/></svg>Nova foto';
    $('trSteps').classList.remove('hidden');
    redraw(); updSteps();
    $('trSteps').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function refCm(){ const v = $('trRefObj').value; return v === 'custom' ? Number($('trCustom').value) || 0 : Number(v); }
  $('trRefObj').onchange = () => { $('trCustomWrap').classList.toggle('hidden', $('trRefObj').value !== 'custom'); redraw(); updSteps(); };
  $('trCustom').oninput = () => { redraw(); updSteps(); };
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  function measureOf(line){
    if(refPts.length < 2 || !line || line.length < 2) return null;
    const refPx = dist(refPts[0], refPts[1]); if(refPx < 4 || !refCm()) return null;
    const px = dist(line[0], line[1]);
    const m = px * refCm() / refPx / 100;
    const err = (0.03 + 3 / refPx + 3 / Math.max(1, px)) * 100;
    return { m, err, refPx };
  }
  function label(x, y, text, bg){
    const fs = Math.max(14, cv.width / 38); cx.font = `800 ${fs}px system-ui, sans-serif`;
    const w = cx.measureText(text).width + fs; const h = fs * 1.6;
    cx.fillStyle = bg; cx.beginPath(); cx.roundRect ? cx.roundRect(x - w/2, y - h - 8, w, h, h/2) : cx.rect(x - w/2, y - h - 8, w, h); cx.fill();
    cx.fillStyle = bg === '#ffc529' ? '#1b1a14' : '#fff'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(text, x, y - h/2 - 8);
  }
  function drawSeg(pts, color, text){
    const lw = Math.max(3, cv.width / 260), r = Math.max(7, cv.width / 110);
    if(pts.length === 2){
      cx.strokeStyle = 'rgba(0,0,0,.55)'; cx.lineWidth = lw + 3; cx.beginPath(); cx.moveTo(pts[0].x, pts[0].y); cx.lineTo(pts[1].x, pts[1].y); cx.stroke();
      cx.strokeStyle = color; cx.lineWidth = lw; cx.stroke();
    }
    pts.forEach(p => { cx.fillStyle = color; cx.strokeStyle = '#fff'; cx.lineWidth = lw * .8; cx.beginPath(); cx.arc(p.x, p.y, r, 0, Math.PI * 2); cx.fill(); cx.stroke();
      cx.strokeStyle = '#000'; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(p.x - r*2, p.y); cx.lineTo(p.x + r*2, p.y); cx.moveTo(p.x, p.y - r*2); cx.lineTo(p.x, p.y + r*2); cx.stroke(); });
    if(pts.length === 2 && text) label((pts[0].x + pts[1].x) / 2, Math.min(pts[0].y, pts[1].y), text, color);
  }
  function redraw(){
    if(!base) return;
    cx.drawImage(base, 0, 0);
    const rc = refCm();
    drawSeg(refPts, '#2fb6e9', refPts.length === 2 ? 'Ref. ' + (rc >= 100 ? fmt(rc/100) + ' m' : fmt(rc, 1).replace(',0','') + ' cm') : '');
    lines.forEach(l => { const r = measureOf(l); drawSeg(l, '#ffc529', r ? fmt(r.m) + ' m' : ''); });
  }
  function updSteps(){
    const refOk = refPts.length === 2;
    $('trStep1').className = refOk ? 'done' : 'on';
    $('trStep2').className = refOk ? 'on' : '';
    const r = measureOf(lines[lines.length - 1]);
    $('trReading').innerHTML = r ? `${fmt(r.m)} m<small>margem estimada ±${r.err.toFixed(0)}% (≈ ±${fmt(r.m * r.err / 100)} m)</small>` : (refOk ? 'Toque nas duas pontas do que quer medir' : 'Marque a referência primeiro');
    $('trReading').classList.toggle('idle', !r);
    $('trUseA').disabled = $('trUseB').disabled = !r;
  }
  function toImg(e){ const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * cv.width, y: (e.clientY - r.top) / r.height * cv.height, k: cv.width / r.width }; }
  function loupe(e, p){
    const lp = $('trLoupe'); if(!p){ lp.classList.add('hidden'); return; }
    const r = camBox.getBoundingClientRect();
    lp.classList.remove('hidden');
    let lx = e.clientX - r.left - 55, ly = e.clientY - r.top - 150; if(ly < 0) ly = e.clientY - r.top + 40;
    lp.style.left = Math.max(0, Math.min(r.width - 110, lx)) + 'px'; lp.style.top = ly + 'px';
    const lc = lp.querySelector('canvas').getContext('2d'); const z = 3, s = 110 / z * p.k / (p.k || 1);
    const src = 110 / z * (cv.width / r.width);
    lc.imageSmoothingEnabled = false; lc.clearRect(0,0,110,110);
    lc.drawImage(cv, p.x - src/2, p.y - src/2, src, src, 0, 0, 110, 110);
    lc.strokeStyle = '#ff3b30'; lc.lineWidth = 1.5; lc.beginPath(); lc.moveTo(55, 40); lc.lineTo(55, 70); lc.moveTo(40, 55); lc.lineTo(70, 55); lc.stroke();
  }
  camBox.addEventListener('pointerdown', e => {
    if(!base || stream) return;
    camBox.setPointerCapture(e.pointerId);
    const p = toImg(e), hit = 26 * p.k;
    const all = refPts.map(q => ({ q, arr: refPts })).concat(lines.flatMap(l => l.map(q => ({ q, arr: l }))));
    const near = all.find(o => dist(o.q, p) < hit);
    if(near){ dragging = near.q; }
    else{
      if(refPts.length < 2){ refPts.push({ x: p.x, y: p.y }); dragging = refPts[refPts.length - 1]; }
      else{ let l = lines[lines.length - 1]; if(l.length >= 2){ l = []; lines.push(l); } l.push({ x: p.x, y: p.y }); dragging = l[l.length - 1]; }
      try{ navigator.vibrate && navigator.vibrate(6); }catch(_){}
    }
    redraw(); updSteps(); loupe(e, p);
  });
  camBox.addEventListener('pointermove', e => { if(!dragging) return; const p = toImg(e); dragging.x = Math.max(0, Math.min(cv.width, p.x)); dragging.y = Math.max(0, Math.min(cv.height, p.y)); redraw(); updSteps(); loupe(e, p); });
  const up = () => { dragging = null; loupe(null, null); };
  camBox.addEventListener('pointerup', up); camBox.addEventListener('pointercancel', up);
  $('trRedoRef').onclick = () => { refPts = []; redraw(); updSteps(); };
  $('trNewLine').onclick = () => { if(lines[lines.length - 1].length) lines.push([]); updSteps(); MONative.toast('Toque em dois novos pontos'); };
  $('trUseA').onclick = () => { const r = measureOf(lines[lines.length - 1]); if(r){ lastErr.ref = r.err; setMeasure('A', r.m, r.err); } };
  $('trUseB').onclick = () => { const r = measureOf(lines[lines.length - 1]); if(r){ lastErr.ref = r.err; setMeasure('B', r.m, r.err); } };

  /* ================= Realidade aumentada (WebXR + ARCore) ================= */
  let arSupported = null;
  async function checkAR(){
    const st = $('trArStatus'), btn = $('trArStart'), chrome = $('trArChrome');
    if(arSupported === null){
      try{ arSupported = !!(navigator.xr && await navigator.xr.isSessionSupported('immersive-ar')); }catch(e){ arSupported = false; }
    }
    btn.disabled = !arSupported;
    chrome.classList.add('hidden');
    if(arSupported){ st.textContent = 'Aparelho compatível. Aponte a câmera para o chão ou a parede, mova o celular devagar até aparecer o alvo e toque para marcar cada ponta.'; return; }
    if(MONative.isNative){
      st.textContent = 'Dentro do aplicativo instalado o Android ainda não libera a realidade aumentada para páginas (WebXR). Use a medição pela câmera com referência ou digite as medidas.';
      const url = (window.MO_CONFIG || {}).WEB_APP_URL;
      if(url){ chrome.href = url.replace(/\/$/, '') + '/#trena-ar'; chrome.classList.remove('hidden'); st.textContent += ' Se o seu celular tiver ARCore, você também pode abrir a trena AR no Chrome.'; }
    }else{
      st.textContent = 'Este navegador ou aparelho não aceita realidade aumentada. Ela funciona no Google Chrome para Android em celulares compatíveis com ARCore (Serviços do Google Play para RA), em página segura (https). Use a câmera com referência ou digite as medidas.';
    }
  }
  $('trArStart').onclick = startAR;

  function mul(a, b){ const o = new Float32Array(16); for(let i=0;i<4;i++) for(let j=0;j<4;j++){ let s=0; for(let k=0;k<4;k++) s += a[k*4+j] * b[i*4+k]; o[i*4+j] = s; } return o; }
  function project(M, p, w, h){
    const x = p.x, y = p.y, z = p.z;
    const cxp = M[0]*x + M[4]*y + M[8]*z + M[12], cyp = M[1]*x + M[5]*y + M[9]*z + M[13], cw = M[3]*x + M[7]*y + M[11]*z + M[15];
    if(cw <= 0.0001) return null;
    return { x: (cxp / cw + 1) / 2 * w, y: (1 - cyp / cw) / 2 * h };
  }
  const d3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

  async function startAR(){
    const ov = document.createElement('div'); ov.id = 'arOverlay';
    ov.innerHTML = `<canvas></canvas><div class="ar-read" id="arRead">Procurando superfície…<small>mova o celular devagar</small></div>
      <div class="ar-ui"><div class="ar-row"><button class="calc" id="arMark" type="button">Marcar ponto</button></div>
      <div class="ar-row"><button class="btn-2" id="arUseA" type="button" disabled>Usar como A</button><button class="btn-2" id="arUseB" type="button" disabled>Usar como B</button></div>
      <div class="ar-row"><button class="btn-2" id="arUndo" type="button">Desfazer</button><button class="btn-2" id="arExit" type="button">Sair</button></div></div>`;
    document.body.appendChild(ov);
    const c2 = ov.querySelector('canvas'), g2 = c2.getContext('2d');
    let session;
    try{
      session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test', 'local'], optionalFeatures: ['dom-overlay'], domOverlay: { root: ov } });
    }catch(e){ ov.remove(); MONative.toast('Não foi possível iniciar a realidade aumentada: ' + (e.message || e)); return; }
    const glc = document.createElement('canvas'); const gl = glc.getContext('webgl', { xrCompatible: true, alpha: true });
    session.updateRenderState({ baseLayer: new XRWebGLLayer(session, gl) });
    const refSpace = await session.requestReferenceSpace('local');
    const viewer = await session.requestReferenceSpace('viewer');
    const hitSrc = await session.requestHitTestSource({ space: viewer });
    let reticle = null, pts = [], lastM = null;
    const mark = () => { if(!reticle){ MONative.toast('Aguarde o alvo aparecer'); return; } pts.push({ ...reticle }); try{ navigator.vibrate && navigator.vibrate(8); }catch(_){} };
    ov.querySelector('.ar-ui').addEventListener('beforexrselect', e => e.preventDefault());
    session.addEventListener('select', mark);
    ov.querySelector('#arMark').onclick = mark;
    ov.querySelector('#arUndo').onclick = () => { pts.pop(); };
    ov.querySelector('#arExit').onclick = () => session.end();
    const use = w => { if(lastM){ lastErr.ar = Math.min(15, (0.03 / Math.max(.3, lastM) + 0.01) * 100); setMeasure(w, lastM, lastErr.ar); } };
    ov.querySelector('#arUseA').onclick = () => use('A');
    ov.querySelector('#arUseB').onclick = () => use('B');
    session.addEventListener('end', () => { hitSrc.cancel && hitSrc.cancel(); ov.remove(); });

    const onFrame = (t, frame) => {
      const s = frame.session; s.requestAnimationFrame(onFrame);
      const layer = s.renderState.baseLayer; gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
      const pose = frame.getViewerPose(refSpace); if(!pose) return;
      const hits = frame.getHitTestResults(hitSrc);
      reticle = hits.length ? (({x,y,z}) => ({x,y,z}))(hits[0].getPose(refSpace).transform.position) : null;
      const view = pose.views[0]; const M = mul(view.projectionMatrix, view.transform.inverse.matrix);
      const w = c2.width = ov.clientWidth * devicePixelRatio, h = c2.height = ov.clientHeight * devicePixelRatio;
      g2.clearRect(0, 0, w, h); const k = devicePixelRatio;
      const dot = (p, col) => { const q = project(M, p, w, h); if(!q) return null; g2.fillStyle = col; g2.strokeStyle = '#fff'; g2.lineWidth = 3*k; g2.beginPath(); g2.arc(q.x, q.y, 8*k, 0, 7); g2.fill(); g2.stroke(); return q; };
      const seg = (a, b, txt) => { const qa = project(M, a, w, h), qb = project(M, b, w, h); if(!qa || !qb) return;
        g2.strokeStyle = '#ffc529'; g2.lineWidth = 5*k; g2.beginPath(); g2.moveTo(qa.x, qa.y); g2.lineTo(qb.x, qb.y); g2.stroke();
        g2.font = `800 ${18*k}px system-ui`; g2.textAlign = 'center'; const mx = (qa.x+qb.x)/2, my = (qa.y+qb.y)/2 - 14*k; const tw = g2.measureText(txt).width + 18*k;
        g2.fillStyle = 'rgba(0,0,0,.7)'; g2.fillRect(mx - tw/2, my - 16*k, tw, 30*k); g2.fillStyle = '#ffc529'; g2.fillText(txt, mx, my + 6*k); };
      for(let i=0; i+1<pts.length; i+=2) seg(pts[i], pts[i+1], fmt(d3(pts[i], pts[i+1])) + ' m');
      pts.forEach(p => dot(p, '#ffc529'));
      const open = pts.length % 2 === 1 ? pts[pts.length-1] : null;
      if(reticle){
        const q = project(M, reticle, w, h);
        if(q){ g2.strokeStyle = '#fff'; g2.lineWidth = 3*k; g2.beginPath(); g2.arc(q.x, q.y, 22*k, 0, 7); g2.stroke(); g2.beginPath(); g2.arc(q.x, q.y, 3*k, 0, 7); g2.fillStyle = '#fff'; g2.fill(); }
        if(open) seg(open, reticle, fmt(d3(open, reticle)) + ' m');
      }
      const done = pts.length >= 2 ? d3(pts[(pts.length % 2 ? pts.length - 3 : pts.length - 2)], pts[(pts.length % 2 ? pts.length - 2 : pts.length - 1)]) : null;
      lastM = done;
      const rd = ov.querySelector('#arRead');
      if(!reticle) rd.innerHTML = 'Procurando superfície…<small>mova o celular devagar, com boa luz</small>';
      else if(open) rd.innerHTML = fmt(d3(open, reticle)) + ' m<small>toque para marcar a outra ponta</small>';
      else rd.innerHTML = (done ? fmt(done) + ' m' : 'Alvo pronto') + `<small>${done ? 'erro típico ±1 a 5 cm por metro' : 'toque para marcar a primeira ponta'}</small>`;
      ov.querySelector('#arUseA').disabled = ov.querySelector('#arUseB').disabled = !done;
    };
    session.requestAnimationFrame(onFrame);
  }

  /* ================= Integração com a navegação ================= */
  window.addEventListener('mo:screen', e => {
    if(e.detail.id !== 'trena') { stopCam(); return; }
    updArea(); $('trErr').textContent = errTextFor(mode);
    const from = MO.from && MOCalc.configs[MO.from];
    $('trIntro').textContent = from ? `Meça e envie direto para "${from.title}". A = largura/comprimento, B = altura/largura.` : 'Meça com a câmera e um objeto de tamanho conhecido, com realidade aumentada (quando o aparelho permitir) ou digite as medidas.';
  });
  if(location.hash === '#trena-ar') setTimeout(() => { MONav.navigate('trena'); setMode('ar'); }, 300);
  updArea();
  window.Trena = { setMode, setBase, get refPts(){ return refPts; }, get lines(){ return lines; }, measureOf, checkAR };
})();
