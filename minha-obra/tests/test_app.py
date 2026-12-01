import json, sys, time
from playwright.sync_api import sync_playwright

APP = "http://localhost:8080/index.html"
ORIG = "file://" + __import__("os").path.abspath("app_minha_obra2.0_original.html") + ""
FN = "http://127.0.0.1:8000"
CFG = f'window.MO_CONFIG={{SUPABASE_URL:"{FN}",SUPABASE_ANON_KEY:"anon-test",FUNCTION_NAME:"ze-prumo",WEB_APP_URL:""}};'
fails = []
def check(cond, msg):
    print(("  ok   " if cond else "  FAIL ") + msg)
    if not cond: fails.append(msg)

kinds = ["muro", "pintura", "reboco", "contrapiso", "telhado", "piso"]
scen = {
 "muro": [{}, {"length": "7.3", "height": "1.8", "joint": "1.5", "waste": "5", "block": "2"}, {"block": "1"}, {"block": "3"}],
 "pintura": [{}, {"area": "123.4", "deduct": "9", "coats": "3", "coverage": "8"}],
 "reboco": [{}, {"area": "1500", "thickness": "2.5"}],
 "contrapiso": [{}, {"area": "0"}],
 "telhado": [{}, {"slope": "45", "length": "12.5"}],
 "piso": [{}, {"tileL": "45", "tileW": "45", "box": "2.03", "perimeter": "18"}],
}
def run_calc(page, url, kind, vals):
    page.goto(url); page.wait_for_timeout(150)
    page.click(f'.tile[data-kind="{kind}"]')
    for k, v in vals.items():
        if k == "block": page.select_option("#block", v)
        else: page.fill(f"#{k}", v)
    page.click("#calculate"); page.wait_for_timeout(850)
    return [(s.inner_text(), sp.inner_text()) for s, sp in zip(page.query_selector_all(".result strong"), page.query_selector_all(".result span"))], page.inner_text(".note")

def canvas_px(page, sel, x, y):
    return page.evaluate(f"(()=>{{const c=document.querySelector('{sel}');return Array.from(c.getContext('2d').getImageData({x},{y},1,1).data)}})()")

def tap_canvas(page, sel, ix, iy):
    page.evaluate(f"(()=>{{const c=document.querySelector('{sel}');const r=c.getBoundingClientRect();const y=r.top+{iy}/c.height*r.height;if(y<120||y>innerHeight-40)scrollBy(0,y-innerHeight/2)}})()")
    box = page.evaluate(f"(()=>{{const c=document.querySelector('{sel}');const r=c.getBoundingClientRect();return [r.left,r.top,r.width,r.height,c.width,c.height]}})()")
    x = box[0] + ix / box[4] * box[2]; y = box[1] + iy / box[5] * box[3]
    page.mouse.click(x, y)
    return x, y

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
    for name, vp, mobile in [("mobile", {"width": 390, "height": 844}, True), ("desktop", {"width": 1280, "height": 860}, False)]:
        print(f"\n===== {name} =====")
        ctx = b.new_context(viewport=vp, is_mobile=mobile, has_touch=mobile, accept_downloads=True, permissions=["camera"])
        page = ctx.new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.on("console", lambda m: m.type == "error" and "Failed to load resource" not in m.text and errs.append("console: " + m.text))

        print("[1] Fórmulas idênticas ao original")
        allok = True
        for k in kinds:
            for v in scen[k]:
                a = run_calc(page, ORIG, k, v); n = run_calc(page, APP, k, v)
                if a != n: allok = False; print("    diff", k, v, a, n)
        check(allok, "14 cenários iguais ao app original")

        print("[2] Navegação, tema e dicas")
        page.goto(APP); page.wait_for_timeout(400)
        check(not page.evaluate("document.documentElement.classList.contains('dark-mode')"), "inicia no modo claro")
        page.screenshot(path=f"shots/{name}_home.png", full_page=True)
        page.click('.tile[data-kind="piso"]'); page.wait_for_timeout(300)
        page.go_back(); page.wait_for_timeout(300)
        check(page.is_visible("#home"), "voltar do sistema leva ao início")
        page.click("#tipsOpen"); page.wait_for_timeout(300)
        page.query_selector_all(".tips-category")[0].click(); page.click("#tipsNext")
        check(page.inner_text("#tipsCount") == "Dica 2 de 5", "dicas navegam")
        page.go_back(); page.wait_for_timeout(300)
        check(not page.evaluate("tipsDialog.open") and page.is_visible("#home"), "voltar fecha as dicas e fica no início")
        page.click("#themeSettings summary"); page.click('[data-theme-choice="dark"]'); page.wait_for_timeout(300)
        page.screenshot(path=f"shots/{name}_home_dark.png", full_page=True)
        page.click("#themeSettings summary"); page.click('[data-theme-choice="light"]')

        print("[3] Zé Prumo sem servidor configurado")
        page.click("#aiBanner"); page.wait_for_timeout(300)
        check(page.is_visible("#chat"), "abre o chat")
        check("ainda não está conectado" in page.inner_text("#chatLog"), "avisa que falta configurar (sem resposta falsa)")
        page.go_back(); page.wait_for_timeout(200)

        print("[4] Zé Prumo com servidor (função real + IA simulada)")
        page.route("**/js/config.js", lambda r: r.fulfill(status=200, content_type="application/javascript", body=CFG))
        page.goto(APP); page.wait_for_timeout(300)
        page.evaluate("localStorage.clear()"); page.reload(); page.wait_for_timeout(300)
        page.click("#fabChat"); page.wait_for_timeout(300)
        page.fill("#chatInput", "Quantas latas para 40 m2?"); page.click("#chatSend")
        page.wait_for_selector(".msg.bot", timeout=8000)
        bot = page.inner_text(".msg.bot")
        check("Resposta de teste" in bot and "Foto: não" in bot, "resposta da IA aparece")
        check(page.query_selector(".msg.bot ol li") is not None and page.query_selector(".msg.bot strong") is not None, "markdown (lista e negrito) renderizado")
        # segunda pergunta com foto
        with page.expect_file_chooser() as fc: page.click("#chatGalBtn")
        fc.value.set_files("room.jpg"); page.wait_for_timeout(600)
        check(page.is_visible("#attachPreview"), "prévia da foto anexada")
        page.fill("#chatInput", "Essa parede tem problema?"); page.click("#chatSend")
        page.wait_for_function("document.querySelectorAll('.msg.bot').length>=2", timeout=8000)
        bot2 = page.query_selector_all(".msg.bot")[-1].inner_text()
        check("Foto: sim" in bot2 and "Histórico com 2" in bot2, "foto e histórico enviados à IA")
        check(page.query_selector(".msg.user img") is not None, "miniatura da foto na conversa")
        page.screenshot(path=f"shots/{name}_chat.png", full_page=True)
        import urllib.request; calls = json.loads(urllib.request.urlopen('http://127.0.0.1:9100/__calls').read())
        sysok = "engenheiro" in json.dumps(calls["calls"][-1]["systemInstruction"])
        check(sysok, "regras de segurança (engenheiro) enviadas no prompt")
        dev = page.evaluate("ZePrumo.deviceId")
        convs = [c for c in calls["db"]["zp_conversations"] if c["device_id"] == dev]
        msgs = [m for m in calls["db"]["zp_messages"] if m["device_id"] == dev]
        check(len(convs) == 1 and len(msgs) == 4 and msgs[2]["has_image"], "histórico gravado no banco (1 conversa, 4 mensagens)")
        # nova conversa + histórico
        page.click("#chatNewBtn"); page.wait_for_timeout(200)
        check(page.query_selector(".chat-empty") is not None, "nova conversa limpa a tela")
        page.click("#chatHistoryBtn"); page.wait_for_timeout(400)
        items = page.query_selector_all("#histList .open")
        check(len(items) == 1 and "Quantas latas" in items[0].inner_text(), "histórico lista a conversa")
        items[0].click(); page.wait_for_timeout(300)
        check(len(page.query_selector_all(".msg.bot")) == 2, "reabre conversa do histórico")
        # restaurar da nuvem
        page.evaluate("localStorage.removeItem('mo_chats_v1')"); page.reload(); page.wait_for_timeout(2200)
        page.click("#fabChat"); page.wait_for_timeout(200)
        page.click("#chatHistoryBtn"); page.wait_for_timeout(800)
        items = page.query_selector_all("#histList .open")
        check(len(items) == 1 and "nuvem" in items[0].inner_text(), "conversa recuperada do Supabase")
        if items:
            items[0].click(); page.wait_for_selector(".msg.bot", timeout=5000)
            check(len(page.query_selector_all(".msg.bot")) == 2, "mensagens baixadas da nuvem")
        # limite por hora (6)
        page.click("#chatNewBtn")
        hit = False
        for i in range(5):
            page.fill("#chatInput", f"teste {i}"); page.click("#chatSend"); page.wait_for_timeout(500)
            if page.query_selector(".msg.err"): hit = True; break
        check(hit and "limite" in page.inner_text(".msg.err"), "limite de uso por hora protege a cota")
        # apagar
        page.on("dialog", lambda d: d.accept())
        page.click("#chatHistoryBtn"); page.wait_for_timeout(300)
        n0 = len(page.query_selector_all("#histList li .icon-btn"))
        page.query_selector_all("#histList li .icon-btn")[0].click(); page.wait_for_timeout(500)
        check(len(page.query_selector_all("#histList li .icon-btn")) == n0 - 1, "apagar conversa")
        page.keyboard.press("Escape"); page.wait_for_timeout(200)
        page.unroute("**/js/config.js")

        print("[5] Simulador de pintura")
        page.goto(APP); page.wait_for_timeout(300)
        page.click('.tile[data-kind="pintura"]'); page.wait_for_timeout(200)
        page.click('.calc-tools [data-go="paintsim"]'); page.wait_for_timeout(300)
        with page.expect_file_chooser() as fc: page.click("#psGallery")
        fc.value.set_files("room.jpg")
        page.wait_for_function("PaintSim.mask && !document.getElementById('psWork').classList.contains('hidden') && document.getElementById('psBusy').classList.contains('hidden')", timeout=15000)
        page.wait_for_timeout(300)
        st = page.evaluate("""(()=>{const m=PaintSim.mask,{W,H}=PaintSim.size,s=W/1200;let wall=0,wallIn=0,bad=0,badIn=0;
          const isWall=(x,y)=>y>70&&y<710&&!(x>=70&&x<=310&&y>=170)&&!(x>=420&&x<=980&&y>=490)&&!(x>=690&&x<=910&&y>=190&&y<=350)&&!(x>=1040&&x<=1080&&y>=390&&y<=440);
          const isObj=(x,y)=>(x>=90&&x<=290&&y>=200&&y<=700)||(x>=460&&x<=940&&y>=590&&y<=710)||(x>=715&&x<=885&&y>=215&&y<=325)||y>740||y<50;
          for(let y=0;y<H;y+=3)for(let x=0;x<W;x+=3){const ox=x/s,oy=y/s,v=m[y*W+x];if(isWall(ox,oy)){wall++;wallIn+=v}else if(isObj(ox,oy)){bad++;badIn+=v}}
          return {recall:wallIn/wall,fp:badIn/bad}})()""")
        print("    detecção:", st)
        check(st["recall"] > 0.9, f"parede detectada automaticamente ({st['recall']*100:.0f}% da parede)")
        check(st["fp"] < 0.03, f"móveis, porta, quadro e piso preservados ({st['fp']*100:.1f}% marcados por engano)")
        # cor aplicada só na parede, preservando sombra
        page.query_selector_all(".swatch")[11].click(); page.wait_for_timeout(500)  # azul petróleo
        s = page.evaluate("PaintSim.size.W/1200")
        w1 = canvas_px(page, "#psAfter", int(400*s), int(150*s)); w2 = canvas_px(page, "#psAfter", int(1150*s), int(150*s))
        sofa = canvas_px(page, "#psAfter", int(700*s), int(650*s)); sofa0 = canvas_px(page, "#psBefore", int(700*s), int(650*s))
        check(w1[2] > w1[0] and abs(w1[0]-214) > 40, f"parede recolorida {w1[:3]}")
        check(sum(w1[:3]) > sum(w2[:3]) + 30, "sombreamento preservado (lado esquerdo mais claro)")
        check(max(abs(sofa[i]-sofa0[i]) for i in range(3)) <= 2, "sofá não foi alterado")
        # comparação antes/depois
        page.evaluate("psCompare.scrollIntoView({block:'center'})"); page.wait_for_timeout(200)
        bx = page.query_selector("#psCompare").bounding_box()
        page.mouse.move(bx["x"]+bx["width"]*0.5, bx["y"]+bx["height"]*0.5); page.mouse.down(); page.mouse.move(bx["x"]+bx["width"]*0.2, bx["y"]+bx["height"]*0.5, steps=4); page.mouse.up()
        cut = page.evaluate("getComputedStyle(psCompare).getPropertyValue('--cut')")
        check(abs(float(cut.strip('%'))-20) < 3, f"arrastar comparação antes/depois ({cut})")
        page.screenshot(path=f"shots/{name}_paint.png", full_page=True)
        # edição manual: borracha + desfazer + varinha
        page.click('[data-psmode="edit"]'); page.click('[data-pstool="erase"]')
        before = page.evaluate("PaintSim.mask.reduce((a,b)=>a+b,0)")
        page.mouse.move(bx["x"]+bx["width"]*0.4, bx["y"]+bx["height"]*0.15); page.mouse.down(); page.mouse.move(bx["x"]+bx["width"]*0.6, bx["y"]+bx["height"]*0.15, steps=6); page.mouse.up(); page.wait_for_timeout(300)
        after = page.evaluate("PaintSim.mask.reduce((a,b)=>a+b,0)")
        check(after < before, "borracha remove área")
        page.click("#psUndo"); page.wait_for_timeout(300)
        check(page.evaluate("PaintSim.mask.reduce((a,b)=>a+b,0)") == before, "desfazer")
        page.click('[data-pstool="wand"]'); tap_canvas(page, "#psAfter", int(800*s), int(260*s)); page.wait_for_timeout(500)
        q = page.evaluate(f"PaintSim.mask[{int(260*s)}*PaintSim.size.W+{int(800*s)}]")
        check(q == 1, "varinha adiciona o quadro quando tocado")
        page.screenshot(path=f"shots/{name}_paint_edit.png", full_page=True)
        page.click("#psUndo"); page.click('[data-psmode="compare"]')
        with page.expect_download() as dl: page.click("#psSave")
        check(dl.value.suggested_filename.startswith("simulacao-pintura"), "salvar imagem")
        with page.expect_download() as dl2: page.click("#psShare")
        check(dl2.value is not None, "compartilhar (navegador sem share de arquivos baixa a imagem)")
        page.click("#psToCalc"); page.wait_for_timeout(400)
        check(page.is_visible("#calculator") and page.query_selector("#colorChip") and "Azul petróleo" in page.inner_text("#colorChip"), "volta à calculadora de pintura com a cor")
        page.click("#calculate"); page.wait_for_timeout(800)
        check("Azul petróleo" in page.inner_text("#output") and page.inner_text(".result strong") == "37,00 m²", "resultado mostra a cor e mantém o cálculo")

        print("[6] Trena digital")
        page.click('.calc-tools [data-go="trena"]'); page.wait_for_timeout(300)
        check("Pintar parede" in page.inner_text("#trIntro"), "trena sabe que veio da pintura")
        with page.expect_file_chooser() as fc: page.click("#trPhoto")
        fc.value.set_files("a4wall.png"); page.wait_for_timeout(600)
        page.select_option("#trRefObj", "29.7")
        tap_canvas(page, "#trCanvas", 200, 400); tap_canvas(page, "#trCanvas", 497, 400)
        tap_canvas(page, "#trCanvas", 100, 700); tap_canvas(page, "#trCanvas", 1300, 700)
        page.wait_for_timeout(200)
        rd = page.inner_text("#trReading")
        print("    leitura:", rd.replace("\n", " | "))
        check(rd.startswith("1,2"), "mede 1,20 m usando a folha A4 como referência")
        # arrastar ponto final para 1000 px => 0,90 m
        page.evaluate("(()=>{const r=trCanvas.getBoundingClientRect();scrollBy(0,r.top+700/trCanvas.height*r.height-innerHeight/2)})()"); page.wait_for_timeout(150)
        bxc = page.evaluate("(()=>{const r=trCanvas.getBoundingClientRect();return [r.left,r.top,r.width/trCanvas.width]})()")
        page.mouse.move(bxc[0]+1300*bxc[2], bxc[1]+700*bxc[2]); page.mouse.down(); page.mouse.move(bxc[0]+1000*bxc[2], bxc[1]+700*bxc[2], steps=5); page.mouse.up()
        rd2 = page.inner_text("#trReading")
        check(rd2.startswith("0,9"), f"arrastar ponto ajusta a medida ({rd2.splitlines()[0]})")
        page.screenshot(path=f"shots/{name}_trena.png", full_page=True)
        page.click("#trUseA"); page.fill("#trB", "2.7"); page.dispatch_event("#trB", "input")
        check(page.inner_text("#trArea") == "2,43 m²", f"área A×B ({page.inner_text('#trArea')})")
        check("±" in page.inner_text("#trErr"), "mostra margem de erro")
        page.click("#trAdd"); page.fill("#trA", "4"); page.fill("#trB", "2.7"); page.dispatch_event("#trB", "input"); page.click("#trAdd")
        check(page.inner_text("#trTotal") == "13,23 m²", f"soma de áreas ({page.inner_text('#trTotal')})")
        page.click('[data-send="pintura"]'); page.wait_for_timeout(500)
        check(page.is_visible("#calculator") and page.input_value("#area") == "13.23", "área enviada para a pintura")
        check(page.input_value("#coats") == "2", "outros campos preservados")
        # piso a partir do início
        page.goto(APP); page.wait_for_timeout(300); page.evaluate("localStorage.removeItem('mo_trena_saved')"); page.reload(); page.wait_for_timeout(300)
        page.click('.tool-card[data-go="trena"]'); page.wait_for_timeout(200)
        page.click('[data-trmode="manual"]')
        page.fill("#trA", "5.5"); page.fill("#trB", "3.2"); page.dispatch_event("#trB", "input")
        page.click('[data-send="piso"]'); page.wait_for_timeout(400)
        check(page.input_value("#length") == "5.50" and page.input_value("#width") == "3.20", "medidas manuais enviadas ao piso")
        page.click("#calculate"); page.wait_for_timeout(800)
        check(page.inner_text(".result strong") == "17,60 m²", "piso calcula com as medidas da trena")
        # AR e câmera ao vivo
        page.click('.calc-tools [data-go="trena"]'); page.wait_for_timeout(200)
        page.click('[data-trmode="ar"]'); page.wait_for_timeout(500)
        check(page.is_disabled("#trArStart") and "não aceita" in page.inner_text("#trArStatus"), "AR indisponível é informado com clareza")
        page.click('[data-trmode="ref"]')
        page.click("#trLive"); page.wait_for_timeout(1200)
        check(page.is_visible("#trShot") and page.evaluate("trVideo.videoWidth>0"), "câmera ao vivo abre")
        page.click("#trShot"); page.wait_for_timeout(300)
        check(page.is_visible("#trSteps") and not page.evaluate("!!trVideo.srcObject"), "captura a imagem e desliga a câmera")
        page.go_back(); page.wait_for_timeout(300)
        check(page.is_visible("#calculator"), "voltar da trena retorna à calculadora")

        # overflow horizontal em todas as telas
        for scr in ["home", "chat", "paintsim", "trena"]:
            page.evaluate(f"MONav.showScreen('{scr}')"); page.wait_for_timeout(250)
            ow = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            check(ow <= 0, f"sem rolagem lateral em {scr}")
        page.evaluate("MONav.showScreen('trena')")
        page.click("#themeSettings summary"); page.click('[data-theme-choice="dark"]'); page.wait_for_timeout(300)
        page.screenshot(path=f"shots/{name}_trena_dark.png", full_page=True)
        check(not errs, "sem erros de JavaScript" + (": " + "; ".join(errs[:3]) if errs else ""))
        ctx.close()
    b.close()
print("\nFALHAS:", len(fails))
for f in fails: print(" -", f)
