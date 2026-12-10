/* Zé Prumo IA — conversa por texto e foto, com histórico local + Supabase */
(function(){
  const $ = id => document.getElementById(id);
  const CFG = window.MO_CONFIG || {};
  const configured = !!(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY);
  const endpoint = configured ? CFG.SUPABASE_URL.replace(/\/$/, '') + '/functions/v1/' + (CFG.FUNCTION_NAME || 'ze-prumo') : '';
  const LS_KEY = 'mo_chats_v1', LS_DEV = 'mo_device_id';
  const MAX_CONVS = 40;

  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random()*16|0; return (c === 'x' ? r : (r&3|8)).toString(16); }));
  function store(k, v){ try{ if(v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); return true; }catch(e){ return null; } }
  let deviceId = (()=>{ try{ let d = localStorage.getItem(LS_DEV); if(!d){ d = uuid(); localStorage.setItem(LS_DEV, d); } return d; }catch(e){ return uuid(); } })();

  let chats = store(LS_KEY) || [];           // [{id,title,updated,messages:[{role,text,thumb?}] }]
  let active = null;                         // conversa aberta
  let pendingImage = null;                   // {dataUrl, mime, b64, thumb}
  let sending = false;

  function save(){
    chats.sort((a,b)=>b.updated - a.updated);
    chats = chats.slice(0, MAX_CONVS);
    if(!store(LS_KEY, chats)){ // cota cheia: remove miniaturas antigas e tenta de novo
      chats.slice(5).forEach(c => c.messages.forEach(m => delete m.thumb));
      store(LS_KEY, chats);
    }
  }

  /* ---------- Markdown simples e seguro ---------- */
  function esc(s){ return s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function inline(s){ return s.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g,'$1<em>$2</em>').replace(/`([^`]+)`/g,'<code>$1</code>'); }
  function md(text){
    const lines = esc(text).split(/\r?\n/); let html = '', list = null, para = [];
    const flushP = () => { if(para.length){ html += '<p>' + inline(para.join('<br>')) + '</p>'; para = []; } };
    const flushL = () => { if(list){ html += `<${list.t}>` + list.items.map(i => '<li>' + inline(i) + '</li>').join('') + `</${list.t}>`; list = null; } };
    for(const raw of lines){
      const l = raw.trim();
      let m;
      if(!l){ flushP(); flushL(); continue; }
      if((m = l.match(/^#{1,4}\s+(.*)/))){ flushP(); flushL(); html += '<h4>' + inline(m[1]) + '</h4>'; continue; }
      if((m = l.match(/^[-*•]\s+(.*)/))){ flushP(); if(!list || list.t !== 'ul'){ flushL(); list = {t:'ul', items:[]}; } list.items.push(m[1]); continue; }
      if((m = l.match(/^\d+[.)]\s+(.*)/))){ flushP(); if(!list || list.t !== 'ol'){ flushL(); list = {t:'ol', items:[]}; } list.items.push(m[1]); continue; }
      flushL(); para.push(l);
    }
    flushP(); flushL(); return html;
  }

  /* ---------- Render ---------- */
  const log = $('chatLog');
  function scrollEnd(){ requestAnimationFrame(()=>window.scrollTo({top: document.body.scrollHeight, behavior: 'smooth'})); }
  function bubble(m){
    const d = document.createElement('div');
    d.className = 'msg ' + (m.role === 'user' ? 'user' : m.role === 'assistant' ? 'bot' : m.role);
    let h = '';
    if(m.thumb) h += `<img src="${m.thumb}" alt="Foto enviada">`;
    else if(m.hadImage && m.role === 'user') h += `<p><em>[foto enviada]</em></p>`;
    h += m.role === 'assistant' ? md(m.text) : (m.text ? '<p>' + esc(m.text).replace(/\n/g,'<br>') + '</p>' : '');
    if(m.role === 'assistant') h += `<div class="msg-actions"><button type="button" data-listen><svg class="i"><use href="#i-vol"/></svg>Ouvir</button><button type="button" data-copy>Copiar</button></div>`;
    d.innerHTML = h;
    const ls = d.querySelector('[data-listen]');
    if(ls) ls.onclick = () => { if(!window.ZeVoz) return; if(!ZeVoz.canSpeak()){ MONative.toast('Este aparelho não tem leitura de voz.'); return; } ZeVoz.speak(m.text, { force: true }); };
    const cp = d.querySelector('[data-copy]');
    if(cp) cp.onclick = async () => { try{ await navigator.clipboard.writeText(m.text); MONative.toast('Resposta copiada'); }catch(e){ MONative.toast('Não foi possível copiar'); } };
    return d;
  }
  const SUGGESTIONS = [
    'Quantas latas de tinta preciso para um quarto de 3 × 4 m?',
    'Apareceu uma rachadura na parede. Como saber se é grave?',
    'Qual a diferença entre massa corrida e massa acrílica?',
    'Como tirar mofo da parede do banheiro de vez?',
    'Qual argamassa usar para porcelanato no piso?'
  ];
  function renderEmpty(){
    log.innerHTML = `<div class="chat-empty"><span class="ai-avatar"><svg class="i"><use href="#i-helmet"/></svg></span>
      <h3>Olá! Sou o Zé Prumo.</h3><p>Pergunte sobre materiais, pintura, reforma, orçamento ou acabamento. Você também pode mandar uma foto do problema.</p>
      <div class="mode-pick"><button type="button" class="voice" data-mode="voice"><span class="mp-ico"><svg class="i"><use href="#i-mic"/></svg></span>Conversar por voz<small>Fale e ouça o Zé</small></button><button type="button" data-mode="text"><span class="mp-ico"><svg class="i"><use href="#i-keyboard"/></svg></span>Escrever<small>Digite sua pergunta</small></button></div>
      <div class="suggest">${SUGGESTIONS.map(s=>`<button type="button">${esc(s)}</button>`).join('')}</div>
      <div class="disclaimer"><b>Importante:</b> sou uma inteligência artificial e posso errar. Análises por foto são apenas uma orientação inicial e não substituem a avaliação presencial de um engenheiro ou arquiteto, principalmente em rachaduras e problemas de estrutura.</div></div>`;
    if(!configured) log.appendChild(bubble({role:'sys', text:''})).innerHTML = notConfiguredHTML();
    log.querySelectorAll('.suggest button').forEach(b => b.onclick = () => { $('chatInput').value = b.textContent; autoGrow(); send(); });
    const mv = log.querySelector('[data-mode="voice"]'); if(mv) mv.onclick = () => VoiceMode.open();
    const mt = log.querySelector('[data-mode="text"]'); if(mt) mt.onclick = () => { $('chatInput').focus(); };
  }
  function notConfiguredHTML(){
    return '<p><b>O assistente ainda não está conectado.</b> Para funcionar, o Zé Prumo precisa do servidor (Supabase) e de uma chave de IA. Siga o passo a passo do arquivo LEIA-ME.md e preencha <code>www/js/config.js</code>.</p>';
  }
  function render(){
    if(!active || !active.messages.length){ renderEmpty(); return; }
    log.innerHTML = '';
    active.messages.forEach(m => log.appendChild(bubble(m)));
    scrollEnd();
  }

  function newChat(){ active = { id: uuid(), title: 'Nova conversa', updated: Date.now(), messages: [] }; clearAttach(); render(); }

  /* ---------- Foto ---------- */
  async function attach(source, opts){
    const raw = await MONative.pickImage(source);
    if(!raw) return;
    try{
      const dataUrl = await MONative.resizeDataUrl(raw, 1280, .82);
      const thumb = await MONative.resizeDataUrl(raw, 360, .6);
      pendingImage = { dataUrl, mime: 'image/jpeg', b64: dataUrl.split(',')[1], thumb };
      $('attachImg').src = thumb; $('attachPreview').classList.remove('hidden');
      $('chatInput').placeholder = 'Descreva o problema da foto…';
      syncSendBtn();
      if(!opts || !opts.quiet) $('chatInput').focus();
      return true;
    }catch(e){ MONative.toast('Não consegui abrir essa imagem.'); }
  }
  function clearAttach(){ pendingImage = null; $('attachPreview').classList.add('hidden'); $('attachImg').removeAttribute('src'); $('chatInput').placeholder = 'Pergunte sobre sua obra…'; if($('chatVoiceBtn')) syncSendBtn(); }
  $('chatCamBtn').onclick = () => attach('camera');
  $('chatGalBtn').onclick = () => attach('gallery');
  $('attachRemove').onclick = clearAttach;

  /* ---------- Envio ---------- */
  async function api(payload){
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: CFG.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + CFG.SUPABASE_ANON_KEY },
      body: JSON.stringify(Object.assign({ device_id: deviceId, lang: (window.MOi18n && MOi18n.lang) || 'pt' }, payload))
    });
    let data = {}; try{ data = await res.json(); }catch(e){}
    if(!res.ok) throw Object.assign(new Error(data.error || ('Erro ' + res.status)), { status: res.status, code: data.code });
    return data;
  }

  function autoGrow(){ const t = $('chatInput'); t.style.height = 'auto'; t.style.height = Math.min(140, t.scrollHeight) + 'px'; syncSendBtn(); }
  function syncSendBtn(){ const has = !!($('chatInput').value.trim() || pendingImage); $('chatSend').classList.toggle('hidden', !has); $('chatForm').classList.toggle('has-text', !!$('chatInput').value.trim()); $('chatVoiceBtn').classList.toggle('hidden', has); }
  $('chatInput').addEventListener('input', autoGrow);
  $('chatInput').addEventListener('keydown', e => { if(e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches){ e.preventDefault(); send(); } });
  $('chatForm').addEventListener('submit', e => { e.preventDefault(); send(); });

  async function send(){
    if(sending) return null;
    const text = $('chatInput').value.trim();
    if(!text && !pendingImage) return null;
    if(!active) newChat();
    if(!active.messages.length) log.innerHTML = '';
    const img = pendingImage;
    const userMsg = { role: 'user', text, thumb: img ? img.thumb : undefined, hadImage: !!img };
    const prior = active.messages.filter(m => m.role === 'user' || m.role === 'assistant').map(m => ({ role: m.role, text: m.text || (m.hadImage ? '[foto]' : '') }));
    active.messages.push(userMsg);
    if(active.title === 'Nova conversa') active.title = (text || 'Conversa com foto').slice(0, 60);
    active.updated = Date.now();
    if(!chats.includes(active)) chats.unshift(active);
    save();
    log.appendChild(bubble(userMsg));
    $('chatInput').value = ''; autoGrow(); clearAttach();
    scrollEnd();

    if(!configured){ const b = bubble({role:'sys', text:''}); b.innerHTML = notConfiguredHTML(); log.appendChild(b); scrollEnd(); return { error: 'O assistente ainda não está conectado.' }; }

    sending = true; $('chatSend').disabled = true; $('chatStatus').textContent = 'Digitando…';
    const typing = document.createElement('div'); typing.className = 'typing'; typing.innerHTML = '<i></i><i></i><i></i>'; log.appendChild(typing); scrollEnd();
    const conv = active;
    try{
      const data = await api({ action: 'chat', conversation_id: conv.id, title: conv.title, history: prior, message: text, image: img ? { mime: img.mime, data: img.b64 } : null });
      const bot = { role: 'assistant', text: data.reply };
      conv.messages.push(bot); conv.updated = Date.now(); save();
      typing.remove();
      if(active === conv){ log.appendChild(bubble(bot)); scrollEnd(); }
      if(window.MONative) try{ navigator.vibrate && navigator.vibrate(10); }catch(e){}
      return { reply: data.reply };
    }catch(e){
      typing.remove();
      let msg = e.message;
      if(e instanceof TypeError || /Failed to fetch|NetworkError|Load failed/i.test(msg)) msg = 'Sem conexão com a internet ou servidor indisponível. Verifique a conexão e tente de novo.';
      const b = bubble({ role: 'err', text: '' }); b.innerHTML = '<p>' + esc(msg) + '</p>';
      log.appendChild(b); scrollEnd();
      return { error: msg };
    }finally{
      sending = false; $('chatSend').disabled = false; $('chatStatus').textContent = 'Assistente de obras';
    }
  }

  /* ---------- Histórico ---------- */
  const hd = $('historyDialog');
  function fmtDate(t){ const d = new Date(t); return d.toLocaleDateString('pt-BR', {day:'2-digit', month:'short'}) + ' · ' + d.toLocaleTimeString('pt-BR', {hour:'2-digit', minute:'2-digit'}); }
  function renderHistory(){
    const ul = $('histList');
    const list = chats.filter(c => c.messages.length || c.remote);
    if(!list.length){ ul.innerHTML = '<li class="empty">Nenhuma conversa ainda.</li>'; return; }
    ul.innerHTML = '';
    list.forEach(c => {
      const li = document.createElement('li');
      li.innerHTML = `<button type="button" class="open" ${active && active.id === c.id ? 'aria-current="true"' : ''}><strong></strong><small>${fmtDate(c.updated)}${c.remote && !c.messages.length ? ' · salva na nuvem' : ''}</small></button><button type="button" class="icon-btn" aria-label="Apagar conversa"><svg class="i"><use href="#i-trash"/></svg></button>`;
      li.querySelector('strong').textContent = c.title;
      li.querySelector('.open').onclick = () => openChat(c);
      li.querySelector('.icon-btn').onclick = () => delChat(c);
      ul.appendChild(li);
    });
  }
  async function openChat(c){
    active = c; hd.close();
    if(!c.messages.length && c.remote && configured){
      log.innerHTML = '<div class="typing"><i></i><i></i><i></i></div>';
      try{
        const data = await api({ action: 'get', conversation_id: c.id });
        c.messages = (data.messages || []).map(m => ({ role: m.role, text: m.content === '[foto]' ? '' : m.content, hadImage: m.has_image }));
        save();
      }catch(e){ MONative.toast('Não consegui baixar essa conversa.'); }
    }
    render();
  }
  async function delChat(c){
    if(!confirm('Apagar esta conversa? Isso não pode ser desfeito.')) return;
    chats = chats.filter(x => x !== c); save();
    if(active === c) newChat();
    renderHistory();
    if(configured) try{ await api({ action: 'delete', conversation_id: c.id }); }catch(e){}
  }
  async function syncRemote(){
    if(!configured) return;
    try{
      const data = await api({ action: 'list' });
      let added = false;
      (data.conversations || []).forEach(r => {
        if(!chats.some(c => c.id === r.id)){ chats.push({ id: r.id, title: r.title, updated: Date.parse(r.updated_at) || Date.now(), messages: [], remote: true }); added = true; }
      });
      if(added){ save(); if(hd.open) renderHistory(); }
    }catch(e){}
  }
  $('chatHistoryBtn').onclick = () => { renderHistory(); MODialog.open(hd); syncRemote(); };
  $('histNew').onclick = () => { hd.close(); newChat(); };
  $('chatNewBtn').onclick = () => { newChat(); MONative.toast('Nova conversa'); };

  /* ---------- Voz: liga/desliga, abertura e modo conversa por voz ---------- */
  const vt = $('voiceToggle');
  function syncVoiceToggle(){ const on = !window.ZeVoz || ZeVoz.enabled; vt.setAttribute('aria-pressed', String(on)); vt.setAttribute('aria-label', on ? 'Voz do Zé ligada' : 'Voz do Zé desligada'); vt.querySelector('use').setAttribute('href', on ? '#i-vol' : '#i-vol-off'); }
  vt.onclick = () => { if(!window.ZeVoz) return; ZeVoz.setEnabled(!ZeVoz.enabled); syncVoiceToggle(); MONative.toast(ZeVoz.enabled ? 'Voz do Zé ligada' : 'Voz do Zé desligada'); };
  syncVoiceToggle();
  $('chatVoiceBtn').onclick = () => VoiceMode.open();

  /* Microfone de ditado: a pessoa fala e o texto vai aparecendo no campo, para revisar e enviar.
     Continua ouvindo depois das pausas; aperte de novo para parar. */
  const dict = $('chatDictate');
  let dictating = false, dictCtl = null, dictStarting = false;
  function setDict(on){
    dictating = on; dict.setAttribute('aria-pressed', String(on));
    dict.setAttribute('aria-label', on ? 'Parar de ouvir' : 'Falar para digitar');
    $('chatInput').classList.toggle('dictating', on);
    $('chatInput').placeholder = on ? 'Pode falar…' : (pendingImage ? 'Descreva o problema da foto…' : 'Pergunte sobre sua obra…');
    if(!on) dict.style.setProperty('--lv', 0);
  }
  dict.onclick = async () => {
    if(!window.ZeVoz || dictStarting) return;
    if(dictCtl){ dictCtl.stop(); return; }
    if(!ZeVoz.canListen()){ MONative.toast('Este aparelho não tem reconhecimento de voz. Use o modo escrito.', 3500); return; }
    const box = $('chatInput');
    const base = box.value.replace(/\s+$/, '');
    const compose = t => { t = (t || '').trim(); if(!t) return base; if(!base) return t.charAt(0).toUpperCase() + t.slice(1); return base + ' ' + t; };
    const show = t => { box.value = compose(t); autoGrow(); box.scrollTop = box.scrollHeight; };
    dictStarting = true; setDict(true);
    try{ navigator.vibrate && navigator.vibrate(12); }catch(e){}
    try{
      dictCtl = await ZeVoz.dictate({ onText: show, onLevel: v => dict.style.setProperty('--lv', Math.min(1, v).toFixed(2)) });
      dictStarting = false;
      show(await dictCtl.done);
    }catch(e){ box.value = base; }
    finally{ dictStarting = false; dictCtl = null; setDict(false); autoGrow(); try{ navigator.vibrate && navigator.vibrate(8); }catch(e){} }
  };

  const VoiceMode = (function(){
    const dlg = $('voiceDialog'), orb = $('vdOrb'), st = $('vdStatus'), heard = $('vdHeard'), ans = $('vdAnswer');
    let running = false, loopOn = true, busy = false;
    const STATUS = { idle: 'Toque no microfone para falar', listening: 'Estou ouvindo…', thinking: 'Deixa eu ver…', speaking: 'Zé falando… (toque para interromper)' };
    function setState(s){ dlg.dataset.state = s; orb.dataset.state = s; st.textContent = STATUS[s]; }
    function showPhoto(){ const has = !!pendingImage; $('vdPhoto').classList.toggle('hidden', !has); if(has) $('vdPhotoImg').src = pendingImage.thumb; }
    async function turn(){
      if(busy || !running) return;
      if(!window.ZeVoz || !ZeVoz.canListen()){ MONative.toast('Este aparelho não tem reconhecimento de voz. Use o modo escrito.', 3500); setState('idle'); return; }
      busy = true; heard.textContent = ''; setState('listening');
      let said = '';
      try{ said = await ZeVoz.listen({ onPartial: t => { heard.textContent = t; }, onLevel: v => orb.style.setProperty('--lv', Math.min(1, v).toFixed(2)) }); }
      catch(e){ busy = false; setState('idle'); return; }
      if(!running){ busy = false; return; }
      if(!said && !pendingImage){ busy = false; setState('idle'); return; }
      heard.textContent = said ? '“' + said + '”' : '';
      setState('thinking');
      $('chatInput').value = said || (window.MOi18n && MOi18n.lang === 'en' ? 'Take a look at this photo.' : 'Dá uma olhada nessa foto.');
      const r = await send(); showPhoto();
      if(!running){ busy = false; return; }
      if(!r || r.error){ ans.classList.remove('hidden'); ans.textContent = r && r.error ? r.error : 'Não consegui responder agora.'; busy = false; setState('idle'); if(ZeVoz.enabled) ZeVoz.speak(ans.textContent); return; }
      ans.classList.remove('hidden'); ans.innerHTML = md(r.reply); ans.scrollTop = 0;
      setState('speaking');
      await ZeVoz.speak(r.reply, { force: true });
      busy = false;
      if(running && loopOn && dlg.dataset.state === 'speaking') turn(); else if(running) setState('idle');
    }
    function open(){
      if(!dlg.open) MODialog.open(dlg);
      running = true; loopOn = true; ans.classList.add('hidden'); heard.textContent = ''; showPhoto(); setState('idle');
      setTimeout(turn, 250);
    }
    function close(){ running = false; if(window.ZeVoz){ ZeVoz.stopListening(); ZeVoz.stop(); } busy = false; }
    dlg.addEventListener('close', close);
    $('vdClose').onclick = () => dlg.close();
    $('vdKeyboard').onclick = () => { dlg.close(); setTimeout(() => $('chatInput').focus(), 150); };
    $('vdMic').onclick = () => {
      const s = dlg.dataset.state;
      if(s === 'listening'){ ZeVoz.stopListening(); return; }
      if(s === 'speaking'){ ZeVoz.stop(); busy = false; loopOn = true; turn(); return; }
      if(s === 'idle'){ loopOn = true; turn(); }
    };
    $('vdStop').onclick = () => { loopOn = false; if(window.ZeVoz){ ZeVoz.stop(); ZeVoz.stopListening(); } busy = false; setState('idle'); };
    $('vdPhotoBtn').onclick = async () => {
      if(dlg.dataset.state === 'listening') ZeVoz.stopListening();
      ZeVoz.stop(); busy = false;
      const ok = await attach('camera', { quiet: true }); showPhoto();
      if(ok){ st.textContent = 'Foto pronta! Agora fale sua pergunta.'; setTimeout(() => { loopOn = true; turn(); }, 600); }
    };
    $('vdPhotoX').onclick = () => { clearAttach(); showPhoto(); };
    return { open, close };
  })();

  window.addEventListener('mo:screen', e => {
    if(e.detail.id === 'chat'){
      if(!active) { const last = chats[0]; if(last && last.messages.length && Date.now() - last.updated < 6*3600e3) active = last; else newChat(); }
      render(); syncSendBtn();
      if(window.ZeVoz) ZeVoz.playOpening();
    }else if(window.ZeVoz){ ZeVoz.stop(); if(dictCtl) dictCtl.stop(); }
  });
  if(configured) setTimeout(syncRemote, 1500);
  window.ZePrumo = { configured, get deviceId(){ return deviceId; }, newChat, VoiceMode };
})();
