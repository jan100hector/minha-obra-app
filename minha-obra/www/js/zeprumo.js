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
    if(m.role === 'assistant') h += `<div class="msg-actions"><button type="button" data-copy>Copiar</button></div>`;
    d.innerHTML = h;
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
      <div class="suggest">${SUGGESTIONS.map(s=>`<button type="button">${esc(s)}</button>`).join('')}</div>
      <div class="disclaimer"><b>Importante:</b> sou uma inteligência artificial e posso errar. Análises por foto são apenas uma orientação inicial e não substituem a avaliação presencial de um engenheiro ou arquiteto, principalmente em rachaduras e problemas de estrutura.</div></div>`;
    if(!configured) log.appendChild(bubble({role:'sys', text:''})).innerHTML = notConfiguredHTML();
    log.querySelectorAll('.suggest button').forEach(b => b.onclick = () => { $('chatInput').value = b.textContent; autoGrow(); send(); });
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
  async function attach(source){
    const raw = await MONative.pickImage(source);
    if(!raw) return;
    try{
      const dataUrl = await MONative.resizeDataUrl(raw, 1280, .82);
      const thumb = await MONative.resizeDataUrl(raw, 360, .6);
      pendingImage = { dataUrl, mime: 'image/jpeg', b64: dataUrl.split(',')[1], thumb };
      $('attachImg').src = thumb; $('attachPreview').classList.remove('hidden');
      $('chatInput').placeholder = 'Descreva o problema da foto…';
      $('chatInput').focus();
    }catch(e){ MONative.toast('Não consegui abrir essa imagem.'); }
  }
  function clearAttach(){ pendingImage = null; $('attachPreview').classList.add('hidden'); $('attachImg').removeAttribute('src'); $('chatInput').placeholder = 'Pergunte sobre sua obra…'; }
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

  function autoGrow(){ const t = $('chatInput'); t.style.height = 'auto'; t.style.height = Math.min(140, t.scrollHeight) + 'px'; }
  $('chatInput').addEventListener('input', autoGrow);
  $('chatInput').addEventListener('keydown', e => { if(e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches){ e.preventDefault(); send(); } });
  $('chatForm').addEventListener('submit', e => { e.preventDefault(); send(); });

  async function send(){
    if(sending) return;
    const text = $('chatInput').value.trim();
    if(!text && !pendingImage) return;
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

    if(!configured){ const b = bubble({role:'sys', text:''}); b.innerHTML = notConfiguredHTML(); log.appendChild(b); scrollEnd(); return; }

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
    }catch(e){
      typing.remove();
      let msg = e.message;
      if(e instanceof TypeError || /Failed to fetch|NetworkError|Load failed/i.test(msg)) msg = 'Sem conexão com a internet ou servidor indisponível. Verifique a conexão e tente de novo.';
      const b = bubble({ role: 'err', text: '' }); b.innerHTML = '<p>' + esc(msg) + '</p>';
      log.appendChild(b); scrollEnd();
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

  window.addEventListener('mo:screen', e => {
    if(e.detail.id === 'chat'){
      if(!active) { const last = chats[0]; if(last && last.messages.length && Date.now() - last.updated < 6*3600e3) active = last; else newChat(); }
      render();
    }
  });
  if(configured) setTimeout(syncRemote, 1500);
  window.ZePrumo = { configured, get deviceId(){ return deviceId; }, newChat };
})();
