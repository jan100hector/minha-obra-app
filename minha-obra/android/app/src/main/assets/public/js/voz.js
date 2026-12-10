/* Zé Prumo — voz: microfone (reconhecimento do Android), fala grátis do celular e abertura com a voz do Yuri.
   Nada aqui gasta créditos: o reconhecimento e a fala são do próprio aparelho.
   O único áudio do ElevenLabs (Yuri) é a abertura, gravada uma vez em www/audio/. */
(function(){
  const Cap = window.Capacitor;
  const isNative = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  const plug = name => { if(!Cap) return null; const P = Cap.Plugins || {}; if(P[name]) return P[name]; try{ return Cap.registerPlugin ? Cap.registerPlugin(name) : null; }catch(e){ return null; } };
  const SR = isNative ? plug('ZeFala') : null; // motor de microfone próprio (android/.../ZeFalaPlugin.java)
  const TTS = isNative ? plug('TextToSpeech') : null;
  const lang = () => (window.MOi18n && MOi18n.lang === 'en') ? 'en' : 'pt';
  const locale = () => lang() === 'en' ? 'en-US' : 'pt-BR';
  const LS_ON = 'mo_voz_on';

  let enabled = (()=>{ try{ return localStorage.getItem(LS_ON) !== '0'; }catch(e){ return true; } })();
  let speakToken = 0, audioEl = null;

  /* ---------- Texto → fala (limpa a formatação) ---------- */
  function clean(text){
    return String(text || '')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/[*_`#>]+/g, '')
      .replace(/^\s*[-•]\s+/gm, '')
      .replace(/(\d)\s*m²/g, lang() === 'en' ? '$1 square meters' : '$1 metros quadrados')
      .replace(/(\d)\s*m³/g, lang() === 'en' ? '$1 cubic meters' : '$1 metros cúbicos')
      .replace(/(\d)\s*×\s*(\d)/g, lang() === 'en' ? '$1 by $2' : '$1 por $2')
      .replace(/\bR\$\s*/g, lang() === 'en' ? 'R$ ' : 'reais ')
      .replace(/\s+\n/g, '\n').replace(/\n{2,}/g, '\n').trim();
  }
  function chunks(text){
    const out = []; let cur = '';
    text.split(/(?<=[.!?:;\n])\s+/).forEach(s => {
      if((cur + ' ' + s).length > 380 && cur){ out.push(cur.trim()); cur = s; } else cur += ' ' + s;
    });
    if(cur.trim()) out.push(cur.trim());
    return out;
  }
  let webVoice = null;
  function pickWebVoice(){
    if(!('speechSynthesis' in window)) return null;
    const vs = speechSynthesis.getVoices(); const want = locale().toLowerCase();
    return vs.find(v => v.lang.toLowerCase() === want && /male|masc|daniel|antonio|ricardo/i.test(v.name)) || vs.find(v => v.lang.toLowerCase() === want) || vs.find(v => v.lang.toLowerCase().startsWith(want.slice(0, 2))) || null;
  }
  if('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => { webVoice = pickWebVoice(); };

  function speakChunk(t, token){
    if(token !== speakToken) return Promise.resolve();
    if(TTS){
      return TTS.speak({ text: t, lang: locale(), rate: 1.05, pitch: 0.92, volume: 1.0 }).catch(() => {});
    }
    if('speechSynthesis' in window){
      return new Promise(res => {
        const u = new SpeechSynthesisUtterance(t);
        u.lang = locale(); u.rate = 1.05; u.pitch = 0.92;
        webVoice = webVoice || pickWebVoice(); if(webVoice) u.voice = webVoice;
        u.onend = u.onerror = () => res();
        try{ speechSynthesis.speak(u); }catch(e){ res(); return; }
        setTimeout(res, Math.max(4000, t.length * 120)); // segurança caso o navegador não avise o fim
      });
    }
    return Promise.resolve();
  }
  /* Fala o texto inteiro. Resolve quando termina (ou quando é interrompido). */
  async function speak(text, opts){
    opts = opts || {};
    if(!enabled && !opts.force) return;
    stop();
    const token = ++speakToken;
    const parts = chunks(clean(text));
    for(const p of parts){
      if(token !== speakToken) return;
      await speakChunk(p, token);
    }
  }
  function stop(){
    speakToken++;
    try{ if(TTS) TTS.stop(); }catch(e){}
    try{ if('speechSynthesis' in window) speechSynthesis.cancel(); }catch(e){}
    if(audioEl){ try{ audioEl.pause(); }catch(e){} audioEl = null; }
  }
  const canSpeak = () => !!(TTS || ('speechSynthesis' in window));

  /* ---------- Abertura gravada no ElevenLabs: Yuri (português) e Killian (inglês) ---------- */
  let lastOpening = 0;
  function playOpening(){
    if(!enabled) return Promise.resolve();
    if(Date.now() - lastOpening < 45000) return Promise.resolve(); // não repete se voltar à tela logo em seguida
    lastOpening = Date.now();
    stop(); const token = ++speakToken;
    const file = lang() === 'en' ? 'audio/ze-abertura-en.mp3' : 'audio/ze-abertura-pt.mp3';
    return new Promise(res => {
      const a = new Audio(file); audioEl = a;
      a.onended = a.onerror = () => { if(audioEl === a) audioEl = null; res(); };
      const p = a.play(); if(p && p.catch) p.catch(() => { if(audioEl === a) audioEl = null; res(); });
      const watch = setInterval(() => { if(token !== speakToken){ clearInterval(watch); try{ a.pause(); }catch(e){} res(); } if(!audioEl){ clearInterval(watch); } }, 200);
    });
  }

  /* ---------- Microfone → texto ----------
     No celular usa o motor nativo ZeFala: mostra o texto enquanto a pessoa fala e, no ditado,
     continua ouvindo depois das pausas até a pessoa apertar para parar (como o teclado do Google).
     No navegador usa o reconhecimento de voz do Chrome. */
  const WebRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const canListen = () => !!(SR || WebRec);
  let listening = false, current = null;
  const joinText = (a, b) => { a = (a || '').trim(); b = (b || '').trim(); return a && b ? a + ' ' + b : (a || b); };
  const ERR = {
    negado: 'Permita o uso do microfone nas configurações do Android.',
    indisponivel: 'Este aparelho não tem reconhecimento de voz. Instale ou ative o app Google.',
    rede: 'Sem internet para reconhecer a voz. Tente de novo.',
    idioma: 'O reconhecimento de voz deste idioma não está instalado no aparelho.',
    falha: 'O microfone falhou. Tente de novo.'
  };
  const toastErr = code => { if(window.MONative && ERR[code]) MONative.toast(ERR[code], 3500); };

  async function ensurePermission(){
    if(!SR) return true;
    try{
      const av = await SR.available(); if(!av || !av.available) return 'indisponivel';
      const p = await SR.ensurePermission(); return p && p.granted ? true : 'negado';
    }catch(e){ return 'indisponivel'; }
  }

  /* Abre uma escuta. opts: continuous, onText(textoAtéAgora), onLevel(0..1), onState(status), idleMs.
     Retorna { stop(), cancel(), done: Promise<textoFinal> }. */
  async function session(opts){
    opts = opts || {};
    if(current){ current.cancel(); await current.done.catch(() => {}); }
    stop();
    const perm = await ensurePermission();
    if(perm !== true){ toastErr(perm); throw Object.assign(new Error(ERR[perm]), { code: perm }); }
    let committed = '', partial = '', finished = false, idleT = null, maxT = null, cleanup = () => {}, resolveDone;
    const done = new Promise(r => { resolveDone = r; });
    const text = () => joinText(committed, partial);
    const emit = () => { opts.onText && opts.onText(text()); };
    const ctl = { stop(){}, cancel(){}, done, get text(){ return text(); } };
    const idleMs = opts.idleMs || (opts.continuous ? 20000 : 12000);
    const bump = () => { clearTimeout(idleT); idleT = setTimeout(() => ctl.stop(), idleMs); };
    const finish = () => {
      if(finished) return; finished = true;
      clearTimeout(idleT); clearTimeout(maxT);
      if(current === ctl) current = null;
      listening = false; cleanup();
      opts.onLevel && opts.onLevel(0); opts.onState && opts.onState('idle');
      resolveDone(text().trim());
    };
    current = ctl; listening = true;
    opts.onState && opts.onState('listening');
    if(SR){
      const hs = [];
      const on = async (ev, fn) => { try{ hs.push(await SR.addListener(ev, fn)); }catch(e){} };
      await on('partial', d => { partial = (d && d.text) || ''; bump(); emit(); });
      await on('final', d => { committed = joinText(committed, d && d.text); partial = ''; bump(); emit(); });
      await on('level', d => { opts.onLevel && opts.onLevel(d ? +d.value || 0 : 0); });
      await on('state', d => { if(d && d.status && d.status !== 'idle') opts.onState && opts.onState(d.status); });
      await on('error', d => { if(d) toastErr(d.code); });
      await on('end', () => finish());
      cleanup = () => hs.forEach(h => { try{ h.remove(); }catch(e){} });
      ctl.stop = () => { SR.stop().catch(() => {}); setTimeout(finish, 2600); };
      ctl.cancel = () => { SR.cancel().catch(() => {}); finish(); };
      try{ await SR.start({ language: locale(), continuous: !!opts.continuous }); }
      catch(e){ toastErr((e && e.code) || 'falha'); finish(); return ctl; }
    }else if(WebRec){
      let rec = null, wantOn = true;
      const startRec = () => {
        rec = new WebRec(); rec.lang = locale(); rec.interimResults = true; rec.continuous = !!opts.continuous; rec.maxAlternatives = 1;
        rec.onresult = e => {
          let all = '';
          for(let i = 0; i < e.results.length; i++) all = joinText(all, e.results[i][0].transcript);
          partial = all; bump(); emit();
        };
        rec.onerror = ev => { if(ev && (ev.error === 'not-allowed' || ev.error === 'service-not-allowed')){ toastErr('negado'); wantOn = false; } else if(ev && ev.error === 'network'){ toastErr('rede'); wantOn = false; } };
        rec.onend = () => {
          committed = joinText(committed, partial); partial = '';
          if(wantOn && opts.continuous && !finished){ try{ startRec(); }catch(e){ finish(); } } else finish();
        };
        rec.start();
      };
      ctl.stop = () => { wantOn = false; try{ rec && rec.stop(); }catch(e){} setTimeout(finish, 2600); };
      ctl.cancel = () => { wantOn = false; try{ rec && rec.abort(); }catch(e){} finish(); };
      try{ startRec(); }catch(e){ finish(); return ctl; }
    }else{ finish(); return ctl; }
    bump();
    maxT = setTimeout(() => ctl.stop(), opts.continuous ? 180000 : 30000);
    return ctl;
  }
  /* Ditado: continua ouvindo depois das pausas até chamar stop(). */
  const dictate = opts => session(Object.assign({}, opts, { continuous: true }));
  /* Uma fala só (modo conversa por voz): termina quando a pessoa para de falar. */
  async function listen(opts){
    opts = opts || {};
    const s = await session({ continuous: false, onText: opts.onPartial, onLevel: opts.onLevel });
    return s.done;
  }
  function stopListening(){ if(current) current.stop(); }

  function setEnabled(v){ enabled = !!v; try{ localStorage.setItem(LS_ON, enabled ? '1' : '0'); }catch(e){} if(!enabled) stop(); }

  window.ZeVoz = { speak, stop, playOpening, listen, dictate, stopListening, canListen, canSpeak, clean,
    get enabled(){ return enabled; }, setEnabled, get listening(){ return listening; }, isNative };
})();
