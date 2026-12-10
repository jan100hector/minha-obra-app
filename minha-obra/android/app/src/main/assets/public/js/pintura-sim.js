/* Simulador de pintura — processamento 100% no aparelho (não envia a foto para nenhum servidor) */
(function(){
  const $ = id => document.getElementById(id);
  const MAXSIDE = 960;
  const COLORS = [
    ['Branco neve','#f6f6f2'],['Gelo','#e9ece8'],['Off-white','#efe9dc'],['Areia','#d9c7a7'],['Palha','#e6d3a3'],
    ['Amarelo canário','#f2d24b'],['Pêssego','#f3b995'],['Terracota','#b8613f'],['Rosa queimado','#c98d86'],['Lavanda','#b7a9cf'],
    ['Azul sereno','#9fbcd6'],['Azul petróleo','#2f5e6b'],['Verde sálvia','#9fb39a'],['Verde oliva','#7a7d4a'],['Cinza urbano','#a5a7a6'],
    ['Grafite','#4a4d52'],['Bege','#cdb79a'],['Marrom café','#6b4a37']
  ];

  let W = 0, H = 0, N = 0;
  let orig = null;           // ImageData original
  let L, A, B;               // Lab
  let Lb, Ab, Bb;            // Lab suavizado (detecção de bordas)
  let mask = null;           // Uint8Array
  let undo = [];
  let color = { name: COLORS[12][0], hex: COLORS[12][1] };
  let mode = 'compare', tool = 'wand';
  const cvA = $('psAfter'), cvB = $('psBefore'), cvM = $('psMask'), box = $('psCompare');

  /* ---------- Cor: sRGB <-> Lab ---------- */
  const s2l = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const l2s = c => { c = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; return Math.max(0, Math.min(255, Math.round(c * 255))); };
  const LUT = new Float32Array(256); for(let i=0;i<256;i++) LUT[i] = s2l(i);
  const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  function rgb2lab(r, g, b){
    const R = LUT[r], G = LUT[g], Bb = LUT[b];
    const x = (R * 0.4124 + G * 0.3576 + Bb * 0.1805) / 0.95047;
    const y = (R * 0.2126 + G * 0.7152 + Bb * 0.0722);
    const z = (R * 0.0193 + G * 0.1192 + Bb * 0.9505) / 1.08883;
    const fx = f(x), fy = f(y), fz = f(z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }
  function lab2rgb(l, a, b, out, o){
    const fy = (l + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
    const fi = t => { const t3 = t * t * t; return t3 > 0.008856 ? t3 : (t - 16 / 116) / 7.787; };
    const x = fi(fx) * 0.95047, y = fi(fy), z = fi(fz) * 1.08883;
    out[o]   = l2s(x * 3.2406 + y * -1.5372 + z * -0.4986);
    out[o+1] = l2s(x * -0.9689 + y * 1.8758 + z * 0.0415);
    out[o+2] = l2s(x * 0.0557 + y * -0.2040 + z * 1.0570);
  }
  const hexRgb = h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];

  /* ---------- Carregar foto ---------- */
  async function load(dataUrl){
    const im = await MONative.loadImage(dataUrl);
    const s = Math.min(1, MAXSIDE / Math.max(im.naturalWidth, im.naturalHeight));
    W = Math.round(im.naturalWidth * s); H = Math.round(im.naturalHeight * s); N = W * H;
    [cvA, cvB, cvM].forEach(c => { c.width = W; c.height = H; });
    const ctx = cvB.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(im, 0, 0, W, H);
    orig = ctx.getImageData(0, 0, W, H);
    L = new Float32Array(N); A = new Float32Array(N); B = new Float32Array(N);
    const d = orig.data;
    for(let i=0, p=0; i<N; i++, p+=4){ const lab = rgb2lab(d[p], d[p+1], d[p+2]); L[i] = lab[0]; A[i] = lab[1]; B[i] = lab[2]; }
    Lb = blur(L); Ab = blur(A); Bb = blur(B);
    mask = new Uint8Array(N); undo = [];
    $('psPick').classList.add('hidden'); $('psWork').classList.remove('hidden');
    setMode('compare'); setCut(50);
    cvA.getContext('2d').putImageData(orig, 0, 0);
    await autoDetect();
  }

  /* média móvel 5x5 (separável) — remove a textura e deixa só as bordas reais */
  function blur(src){
    const t = new Float32Array(N), o = new Float32Array(N), r = 2;
    for(let y=0;y<H;y++){ let acc=0,n=0; for(let x=-r;x<W+r;x++){ if(x+r<W){acc+=src[y*W+x+r];n++} if(x-r-1>=0){acc-=src[y*W+x-r-1];n--} if(x>=0&&x<W) t[y*W+x]=acc/n; } }
    for(let x=0;x<W;x++){ let acc=0,n=0; for(let y=-r;y<H+r;y++){ if(y+r<H){acc+=t[(y+r)*W+x];n++} if(y-r-1>=0){acc-=t[(y-r-1)*W+x];n--} if(y>=0&&y<H) o[y*W+x]=acc/n; } }
    return o;
  }

  /* ---------- Crescimento de região ---------- */
  function grow(seed, tol, out, label){
    // média da semente (janela 5x5)
    const sx = seed % W, sy = (seed / W) | 0; let mL=0, mA=0, mB=0, c=0;
    for(let y=Math.max(0,sy-2); y<=Math.min(H-1,sy+2); y++) for(let x=Math.max(0,sx-2); x<=Math.min(W-1,sx+2); x++){ const i=y*W+x; mL+=Lb[i]; mA+=Ab[i]; mB+=Bb[i]; c++; }
    mL/=c; mA/=c; mB/=c;
    const stack = new Int32Array(N); let sp = 0, count = 0, sumX = 0, sumY = 0, bottom = 0;
    const tolC = tol, tolStep = tol * 0.12, tolL = tol * 3.2;
    out[seed] = label; stack[sp++] = seed;
    while(sp){
      const i = stack[--sp]; count++; const x = i % W, y = (i / W) | 0; sumX += x; sumY += y; if(y > H * 0.92) bottom++;
      const nb = [x > 0 ? i-1 : -1, x < W-1 ? i+1 : -1, y > 0 ? i-W : -1, y < H-1 ? i+W : -1];
      for(let k=0;k<4;k++){
        const n = nb[k]; if(n < 0 || out[n]) continue;
        const da = Ab[n]-mA, db = Bb[n]-mB;
        if(Math.sqrt(da*da + db*db) > tolC) continue;
        const sl = Lb[n]-Lb[i], sa = Ab[n]-Ab[i], sb = Bb[n]-Bb[i];
        if(Math.sqrt(sl*sl + sa*sa + sb*sb) > tolStep) continue;   // borda real
        if(Math.abs(Lb[n]-mL) > tolL) continue;
        out[n] = label; stack[sp++] = n;
      }
    }
    return { count, cx: sumX / count / W, cy: sumY / count / H, bottom: bottom / Math.max(1, W * H * 0.08), mL, mA, mB };
  }

  function morphClose(m, r){
    const t = new Uint8Array(N), u = new Uint8Array(N);
    const pass = (src, dst, dil, horiz) => {
      for(let y=0;y<H;y++) for(let x=0;x<W;x++){
        let v = dil ? 0 : 1;
        for(let k=-r;k<=r;k++){
          const xx = horiz ? x+k : x, yy = horiz ? y : y+k;
          if(xx<0||yy<0||xx>=W||yy>=H){ if(!dil){ v = src[y*W+x]; } continue; }
          const s = src[yy*W+xx]; if(dil){ if(s){ v = 1; break; } } else if(!s){ v = 0; break; }
        }
        dst[y*W+x] = v;
      }
    };
    pass(m, t, true, true); pass(t, u, true, false); pass(u, t, false, true); pass(t, m, false, false);
  }

  function fillHoles(m, maxFrac){
    const seen = new Uint8Array(N), stack = new Int32Array(N); let sp = 0;
    const push = i => { if(!m[i] && !seen[i]){ seen[i] = 1; stack[sp++] = i; } };
    for(let x=0;x<W;x++){ push(x); push((H-1)*W+x); }
    for(let y=0;y<H;y++){ push(y*W); push(y*W+W-1); }
    while(sp){ const i = stack[--sp], x = i%W; if(x>0) push(i-1); if(x<W-1) push(i+1); if(i>=W) push(i-W); if(i<N-W) push(i+W); }
    const lim = N * maxFrac, comp = new Int32Array(N);
    for(let s=0;s<N;s++){
      if(m[s] || seen[s]) continue;
      let cs = 0; sp = 0; seen[s] = 1; stack[sp++] = s;
      while(sp){ const i = stack[--sp]; comp[cs++] = i; const x = i%W;
        const nb = [x>0?i-1:-1, x<W-1?i+1:-1, i>=W?i-W:-1, i<N-W?i+W:-1];
        for(const n of nb){ if(n>=0 && !m[n] && !seen[n]){ seen[n] = 1; stack[sp++] = n; } } }
      if(cs <= lim) for(let k=0;k<cs;k++) m[comp[k]] = 1;
    }
  }

  function busy(on){ $('psBusy').classList.toggle('hidden', !on); }
  const tick = () => new Promise(r => setTimeout(r, 30));

  async function autoDetect(){
    busy(true); await tick();
    pushUndo();
    const tol = Number($('psTol').value);
    const lab = new Int32Array(N); const regions = [];
    let label = 0;
    for(let gy=0; gy<4; gy++) for(let gx=0; gx<5; gx++){
      const x = Math.round(W * (0.15 + gx * 0.175)), y = Math.round(H * (0.12 + gy * 0.17));
      const s = y * W + x; if(lab[s]) continue;
      label++; const r = grow(s, tol, lab, label); r.label = label; regions.push(r);
    }
    regions.forEach(r => { r.score = r.count * (1 - 0.7 * Math.abs(r.cy - 0.42)) * (1 - 0.8 * Math.min(1, r.bottom)); });
    regions.sort((a,b) => b.score - a.score);
    const best = regions[0];
    mask = new Uint8Array(N);
    if(best && best.count > N * 0.02){
      const keep = new Set([best.label]);
      regions.forEach(r => {
        if(r === best || r.count < N * 0.03) return;
        const dc = Math.hypot(r.mA - best.mA, r.mB - best.mB);
        if(dc < tol * 0.8 && Math.abs(r.mL - best.mL) < 22 && r.bottom < 0.5) keep.add(r.label);
      });
      for(let i=0;i<N;i++) if(keep.has(lab[i])) mask[i] = 1;
      morphClose(mask, 2);
      fillHoles(mask, 0.012);
      MONative.toast('Parede marcada. Confira a área em "Ajustar área".');
    }else{
      MONative.toast('Não encontrei a parede sozinho. Use "Ajustar área" e toque na parede.');
      setMode('edit');
    }
    busy(false); paint();
  }

  /* ---------- Pintura (preserva sombras, luz e textura) ---------- */
  function paint(){
    if(!orig) return;
    const [r,g,b] = hexRgb(color.hex); const [Lt, at, bt] = rgb2lab(r,g,b);
    let sL=0, sA=0, sB=0, c=0;
    for(let i=0;i<N;i++) if(mask[i]){ sL+=L[i]; sA+=A[i]; sB+=B[i]; c++; }
    const out = new ImageData(new Uint8ClampedArray(orig.data), W, H);
    if(c){
      const mL = sL/c, mA = sA/c, mB = sB/c;
      const up = Math.min(1.15, (100 - Lt) / Math.max(4, 100 - mL)), down = Math.min(1.15, Lt / Math.max(4, mL));
      // alfa suavizado nas bordas (2 passadas de média 3x3)
      let al = new Float32Array(N); for(let i=0;i<N;i++) al[i] = mask[i];
      for(let p=0;p<2;p++){ const t = new Float32Array(N);
        for(let y=0;y<H;y++) for(let x=0;x<W;x++){ let s=0,n=0; for(let dy=-1;dy<=1;dy++){ const yy=y+dy; if(yy<0||yy>=H) continue; for(let dx=-1;dx<=1;dx++){ const xx=x+dx; if(xx<0||xx>=W) continue; s+=al[yy*W+xx]; n++; } } t[y*W+x]=s/n; }
        al = t; }
      const o = out.data, tmp = [0,0,0];
      for(let i=0, p=0; i<N; i++, p+=4){
        const a = al[i]; if(a <= 0.001) continue;
        let dev = L[i] - mL; dev *= dev > 0 ? up : down;
        const nl = Math.max(0, Math.min(100, Lt + dev));
        lab2rgb(nl, at + (A[i]-mA) * 0.25, bt + (B[i]-mB) * 0.25, tmp, 0);
        o[p]   = o[p]   * (1-a) + tmp[0] * a;
        o[p+1] = o[p+1] * (1-a) + tmp[1] * a;
        o[p+2] = o[p+2] * (1-a) + tmp[2] * a;
      }
    }
    cvA.getContext('2d').putImageData(out, 0, 0);
    drawMask();
  }
  function drawMask(){
    if(mode !== 'edit') return;
    const img = new ImageData(W, H), d = img.data;
    for(let i=0, p=0; i<N; i++, p+=4){
      if(mask[i]){
        const x = i % W, y = (i / W) | 0;
        const edge = (x>0 && !mask[i-1]) || (x<W-1 && !mask[i+1]) || (y>0 && !mask[i-W]) || (y<H-1 && !mask[i+W]);
        const stripe = ((x + y) >> 3) & 1;
        d[p] = 255; d[p+1] = 197; d[p+2] = 41; d[p+3] = edge ? 255 : (stripe ? 90 : 40);
      }
    }
    cvM.getContext('2d').putImageData(img, 0, 0);
  }

  /* ---------- Ferramentas de ajuste ---------- */
  function pushUndo(){ if(mask){ undo.push(mask.slice()); if(undo.length > 15) undo.shift(); } }
  function toImg(e){ const r = cvA.getBoundingClientRect(); return { x: Math.max(0, Math.min(W-1, Math.round((e.clientX - r.left) / r.width * W))), y: Math.max(0, Math.min(H-1, Math.round((e.clientY - r.top) / r.height * H))), scale: W / r.width }; }
  function stamp(x, y, rad, v){
    const r2 = rad * rad;
    for(let yy=Math.max(0,y-rad); yy<=Math.min(H-1,y+rad); yy++) for(let xx=Math.max(0,x-rad); xx<=Math.min(W-1,x+rad); xx++){ const dx=xx-x, dy=yy-y; if(dx*dx+dy*dy<=r2) mask[yy*W+xx] = v; }
  }
  function wand(x, y){
    pushUndo();
    const s = y * W + x, tol = Number($('psTol').value);
    const lab = new Int32Array(N); grow(s, tol, lab, 1);
    const remove = mask[s] === 1;
    if(remove){ for(let i=0;i<N;i++) if(lab[i] && mask[i]) mask[i] = 0; }
    else { const add = new Uint8Array(N); for(let i=0;i<N;i++) if(lab[i]) add[i] = 1; morphClose(add, 1); fillHoles(add, 0.004); for(let i=0;i<N;i++) if(add[i]) mask[i] = 1; }
    MONative.toast(remove ? 'Área removida' : 'Área adicionada', 1200);
    paint();
  }
  let drag = null, raf = 0;
  box.addEventListener('pointerdown', e => {
    if(!orig) return;
    box.setPointerCapture(e.pointerId);
    if(mode === 'compare'){ drag = { cmp: true }; moveCut(e); return; }
    const p = toImg(e);
    if(tool === 'wand'){ wand(p.x, p.y); return; }
    pushUndo();
    const rad = Math.max(2, Math.round(Number($('psSize').value) * p.scale / 2));
    drag = { rad, v: tool === 'brush' ? 1 : 0, lx: p.x, ly: p.y };
    stamp(p.x, p.y, rad, drag.v); drawMask();
  });
  box.addEventListener('pointermove', e => {
    if(!drag) return;
    if(drag.cmp){ moveCut(e); return; }
    const p = toImg(e); const dx = p.x - drag.lx, dy = p.y - drag.ly, steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (drag.rad / 2)));
    for(let s=1;s<=steps;s++) stamp(Math.round(drag.lx + dx*s/steps), Math.round(drag.ly + dy*s/steps), drag.rad, drag.v);
    drag.lx = p.x; drag.ly = p.y;
    if(!raf) raf = requestAnimationFrame(() => { raf = 0; drawMask(); });
  });
  const endDrag = () => { if(drag && !drag.cmp) paint(); drag = null; };
  box.addEventListener('pointerup', endDrag); box.addEventListener('pointercancel', endDrag);

  function setCut(pct){ box.style.setProperty('--cut', pct + '%'); $('psHandle').setAttribute('aria-valuenow', Math.round(pct)); }
  function moveCut(e){ const r = box.getBoundingClientRect(); setCut(Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100))); }
  $('psHandle').addEventListener('keydown', e => { const v = Number($('psHandle').getAttribute('aria-valuenow')); if(e.key === 'ArrowLeft') setCut(Math.max(0, v-5)); if(e.key === 'ArrowRight') setCut(Math.min(100, v+5)); });

  function setMode(m){
    mode = m; box.classList.toggle('editing', m === 'edit');
    document.querySelectorAll('[data-psmode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.psmode === m)));
    $('psEditTools').classList.toggle('hidden', m !== 'edit');
    if(m === 'edit') drawMask();
  }
  document.querySelectorAll('[data-psmode]').forEach(b => b.onclick = () => setMode(b.dataset.psmode));
  const HINTS = { wand: 'Toque numa parte da parede para incluí-la. Toque de novo numa área já marcada para removê-la.', brush: 'Passe o dedo para pintar a área que falta marcar.', erase: 'Passe o dedo sobre móveis, portas ou janelas que ficaram marcados.' };
  document.querySelectorAll('[data-pstool]').forEach(b => b.onclick = () => { tool = b.dataset.pstool; document.querySelectorAll('[data-pstool]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); $('psToolHint').textContent = HINTS[tool]; });
  $('psUndo').onclick = () => { if(!undo.length){ MONative.toast('Nada para desfazer'); return; } mask = undo.pop(); paint(); };
  $('psAuto').onclick = () => autoDetect();
  let tolT; $('psTol').addEventListener('input', () => { clearTimeout(tolT); });

  /* ---------- Cores ---------- */
  function renderSwatches(){
    const wrap = $('psSwatches'); wrap.innerHTML = '';
    COLORS.forEach(([name, hex]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'swatch'; b.style.background = hex;
      b.setAttribute('role', 'radio'); b.setAttribute('aria-label', name); b.title = name;
      b.setAttribute('aria-checked', String(color.hex === hex));
      b.onclick = () => { color = { name, hex }; $('psCustom').value = hex; updColor(); };
      wrap.appendChild(b);
    });
  }
  function updColor(){
    $('psColorName').textContent = color.name + ' · ' + color.hex.toUpperCase();
    document.querySelectorAll('.swatch').forEach(s => s.setAttribute('aria-checked', String(s.title === color.name)));
    paint();
  }
  $('psCustom').addEventListener('input', e => { color = { name: 'Cor personalizada', hex: e.target.value }; updColor(); });
  renderSwatches(); $('psColorName').textContent = color.name + ' · ' + color.hex.toUpperCase();

  /* ---------- Foto ---------- */
  async function pick(src){ const d = await MONative.pickImage(src); if(d) try{ await load(d); }catch(e){ MONative.toast('Não consegui abrir essa imagem.'); } }
  $('psCamera').onclick = () => pick('camera');
  $('psGallery').onclick = () => pick('gallery');
  $('psNew').onclick = () => { $('psWork').classList.add('hidden'); $('psPick').classList.remove('hidden'); orig = null; };

  /* ---------- Salvar / compartilhar ---------- */
  const stampName = () => 'simulacao-pintura-' + new Date().toISOString().slice(0,19).replace(/[:T]/g, '-') + '.jpg';
  function composite(){
    const gap = 8, lbl = 34, s = Math.min(1, 900 / W);
    const w = Math.round(W * s), h = Math.round(H * s);
    const c = document.createElement('canvas'); c.width = w * 2 + gap; c.height = h + lbl;
    const x = c.getContext('2d'); x.fillStyle = '#1b1f25'; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(cvB, 0, lbl, w, h); x.drawImage(cvA, w + gap, lbl, w, h);
    x.fillStyle = '#ffc529'; x.font = 'bold 18px system-ui, sans-serif'; x.textBaseline = 'middle';
    const T = v => (window.MOi18n ? MOi18n.t(v) : v); x.fillText(T('Antes'), 10, lbl/2); x.fillText(T('Depois') + ' · ' + T(color.name) + ' ' + color.hex.toUpperCase(), w + gap + 10, lbl/2);
    return c.toDataURL('image/jpeg', 0.9);
  }
  $('psSave').onclick = () => { if(orig) MONative.saveImage(cvA.toDataURL('image/jpeg', 0.92), stampName()); };
  $('psShare').onclick = () => { if(orig) MONative.shareImage(composite(), stampName(), (window.MOi18n ? MOi18n.t('Simulação de pintura no app Minha Obra — cor') + ' ' + MOi18n.t(color.name) : 'Simulação de pintura no app Minha Obra — cor ' + color.name) + ' (' + color.hex.toUpperCase() + ')'); };

  /* ---------- Integração com a calculadora de tinta ---------- */
  $('psToCalc').onclick = () => {
    MO.paintColor = { name: color.name, hex: color.hex };
    if(MO.from === 'pintura' && history.state && history.state.v === 'paintsim'){ history.back(); setTimeout(() => window.MOCalc.refreshColorChip && MOCalc.refreshColorChip(), 80); }
    else MOCalc.openCalc('pintura');
  };

  window.PaintSim = { load, get mask(){ return mask; }, get size(){ return {W, H}; }, autoDetect, setMode, wand, paint };
})();
