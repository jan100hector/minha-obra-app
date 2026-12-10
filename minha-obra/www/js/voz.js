/* Zé Prumo — voz: microfone (reconhecimento do Android), fala grátis do celular e abertura com a voz do Yuri.
   Nada aqui gasta créditos: o reconhecimento e a fala são do próprio aparelho.
   O único áudio do ElevenLabs (Yuri) é a abertura, gravada uma vez em www/audio/. */
(function(){
  const Cap = window.Capacitor;
  const isNative = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  const plug = name => { if(!Cap) return null; const P = Cap.Plugins || {}; if(P[name]) return P[name]; try{ return Cap.registerPlugin ? Cap.registerPlugin(name) : null; }catch(e){ return null; } };
  const SR = isNative ? plug('SpeechRecognition') : null;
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

  /* ---------- Microfone → texto ---------- */
  let listening = false, stopListen = null;
  const WebRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const canListen = () => !!(SR || WebRec);

  async function ensurePermission(){
    if(!SR) return true;
    try{
      const av = await SR.available(); if(!av || !av.available) return 'indisponivel';
      let st = await SR.checkPermissions();
      if(!st || st.speechRecognition !== 'granted') st = await SR.requestPermissions();
      return st && st.speechRecognition === 'granted' ? true : 'negado';
    }catch(e){ return 'indisponivel'; }
  }

  /* listen({onPartial}) → Promise<string> com o que a pessoa falou ('' se nada). */
  async function listen(opts){
    opts = opts || {};
    if(listening) return '';
    stop();
    const perm = await ensurePermission();
    if(perm !== true){
      const msg = perm === 'negado' ? 'Permita o uso do microfone nas configurações do Android.' : 'Este aparelho não tem reconhecimento de voz. Instale ou ative o app Google.';
      if(window.MONative) MONative.toast(msg, 3500);
      throw Object.assign(new Error(msg), { code: perm });
    }
    listening = true;
    let last = '';
    try{
      if(SR){
        await SR.removeAllListeners().catch(() => {});
        const done = new Promise(resolve => {
          let finished = false; const fin = () => { if(!finished){ finished = true; resolve(); } };
          SR.addListener('partialResults', d => { if(d && d.matches && d.matches[0]){ last = d.matches[0]; opts.onPartial && opts.onPartial(last); } });
          SR.addListener('listeningState', d => { if(d && d.status === 'stopped') setTimeout(fin, 350); });
          stopListen = () => { SR.stop().catch(() => {}); setTimeout(fin, 700); };
          setTimeout(() => { SR.stop().catch(() => {}); setTimeout(fin, 700); }, 25000);
        });
        const r = await SR.start({ language: locale(), maxResults: 1, partialResults: true, popup: false });
        if(r && r.matches && r.matches[0]) last = r.matches[0];
        await done;
        await SR.removeAllListeners().catch(() => {});
      }else if(WebRec){
        await new Promise(resolve => {
          const rec = new WebRec(); rec.lang = locale(); rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
          rec.onresult = e => { let s = ''; for(let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript; last = s; opts.onPartial && opts.onPartial(last); };
          rec.onerror = () => resolve(); rec.onend = () => resolve();
          stopListen = () => { try{ rec.stop(); }catch(e){} };
          rec.start();
        });
      }
    }finally{ listening = false; stopListen = null; }
    return (last || '').trim();
  }
  function stopListening(){ if(stopListen) stopListen(); }

  function setEnabled(v){ enabled = !!v; try{ localStorage.setItem(LS_ON, enabled ? '1' : '0'); }catch(e){} if(!enabled) stop(); }

  window.ZeVoz = { speak, stop, playOpening, listen, stopListening, canListen, canSpeak, clean,
    get enabled(){ return enabled; }, setEnabled, get listening(){ return listening; }, isNative };
})();
