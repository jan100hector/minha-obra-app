/* Minha Obra — ponte com recursos nativos (Capacitor) com alternativa para navegador */
(function(){
  const Cap = window.Capacitor;
  const isNative = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  const P = (Cap && Cap.Plugins) || {};

  function toast(msg, ms){
    const t = document.getElementById('toast'); if(!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(()=>t.classList.remove('show'), ms || 2600);
  }

  /* Escolhe uma imagem: source = 'camera' | 'gallery'. Retorna dataURL (string) ou null se cancelado. */
  async function pickImage(source){
    if(isNative && P.Camera){
      try{
        let media = null;
        if(source === 'camera' && P.Camera.takePhoto){
          media = await P.Camera.takePhoto({ quality: 85, targetWidth: 2000, targetHeight: 2000, correctOrientation: true, saveToGallery: false });
        }else if(source !== 'camera' && P.Camera.chooseFromGallery){
          const r = await P.Camera.chooseFromGallery({ limit: 1, quality: 85, targetWidth: 2000, targetHeight: 2000, correctOrientation: true });
          media = r && r.results && r.results[0];
        }else{
          const photo = await P.Camera.getPhoto({ quality: 85, resultType: 'dataUrl', allowEditing: false, correctOrientation: true,
            source: source === 'camera' ? 'CAMERA' : 'PHOTOS', width: 2000, saveToGallery: false });
          return photo && photo.dataUrl || null;
        }
        if(!media) return null;
        const path = media.webPath || (media.uri && Cap.convertFileSrc ? Cap.convertFileSrc(media.uri) : null);
        if(!path) return null;
        const blob = await (await fetch(path)).blob();
        return await new Promise(res=>{ const fr = new FileReader(); fr.onload = ()=>res(fr.result); fr.onerror = ()=>res(null); fr.readAsDataURL(blob); });
      }catch(e){
        const m = String(e && e.message || e);
        if(/cancel/i.test(m)) return null;
        if(/denied|permission/i.test(m)){ toast('Permita o acesso à câmera e às fotos nas configurações do Android.'); return null; }
        console.warn('Camera plugin falhou, usando seletor de arquivo', e);
      }
    }
    return new Promise(resolve=>{
      const input = document.getElementById(source === 'camera' ? 'fileCam' : 'fileGal');
      const done = ()=>{ input.removeEventListener('change', onChange); window.removeEventListener('focus', onFocus); };
      function onChange(){
        const f = input.files && input.files[0]; done();
        if(!f){ resolve(null); return; }
        const r = new FileReader(); r.onload = ()=>resolve(r.result); r.onerror = ()=>resolve(null); r.readAsDataURL(f);
        input.value = '';
      }
      function onFocus(){ setTimeout(()=>{ if(!input.files || !input.files.length){ done(); resolve(null); } }, 800); }
      input.addEventListener('change', onChange);
      window.addEventListener('focus', onFocus);
      input.click();
    });
  }

  function loadImage(src){
    return new Promise((res, rej)=>{ const im = new Image(); im.onload = ()=>res(im); im.onerror = rej; im.src = src; });
  }

  /* Redimensiona para JPEG com lado maior = max. Retorna dataURL. */
  async function resizeDataUrl(dataUrl, max, quality){
    const im = await loadImage(dataUrl);
    const s = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', quality || 0.85);
  }

  function dataUrlToBlob(dataUrl){
    const [h, b] = dataUrl.split(','); const mime = h.match(/:(.*?);/)[1];
    const bin = atob(b); const arr = new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], {type: mime});
  }

  /* Salva imagem. No Android grava em Documentos/MinhaObra. No navegador baixa o arquivo. */
  async function saveImage(dataUrl, name){
    if(isNative && P.Filesystem){
      try{
        const res = await P.Filesystem.writeFile({ path: 'MinhaObra/' + name, data: dataUrl.split(',')[1], directory: 'DOCUMENTS', recursive: true });
        toast('Imagem salva em Documentos/MinhaObra');
        return res.uri;
      }catch(e){
        console.warn(e);
        try{
          const res = await P.Filesystem.writeFile({ path: name, data: dataUrl.split(',')[1], directory: 'EXTERNAL', recursive: true });
          toast('Imagem salva na pasta do app'); return res.uri;
        }catch(e2){ toast('Não foi possível salvar: ' + (e2.message || e2)); return null; }
      }
    }
    const a = document.createElement('a'); a.href = dataUrl; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    toast('Imagem baixada'); return name;
  }

  /* Compartilha imagem (WhatsApp, etc.) */
  async function shareImage(dataUrl, name, text){
    if(isNative && P.Filesystem && P.Share){
      try{
        const res = await P.Filesystem.writeFile({ path: name, data: dataUrl.split(',')[1], directory: 'CACHE' });
        await P.Share.share({ title: 'Minha Obra', text: text || '', files: [res.uri], dialogTitle: 'Compartilhar' });
        return true;
      }catch(e){ if(!/cancel/i.test(String(e && e.message || e))) toast('Não foi possível compartilhar.'); return false; }
    }
    try{
      const file = new File([dataUrlToBlob(dataUrl)], name, {type: 'image/jpeg'});
      if(navigator.canShare && navigator.canShare({files: [file]})){ await navigator.share({files: [file], title: 'Minha Obra', text: text || ''}); return true; }
    }catch(e){ if(e && e.name === 'AbortError') return false; }
    await saveImage(dataUrl, name);
    toast('Seu navegador não compartilha imagens; o arquivo foi baixado.');
    return false;
  }

  window.MONative = { isNative, plugins: P, toast, pickImage, loadImage, resizeDataUrl, saveImage, shareImage, dataUrlToBlob };
})();
