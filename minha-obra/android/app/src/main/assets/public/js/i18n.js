/* Minha Obra — idiomas (Português / English)
   Como funciona: o app continua escrito em português. Quando o idioma é inglês,
   este arquivo troca os textos da tela pelo dicionário abaixo (inclusive os que
   aparecem depois, como resultados, avisos e dicas).
   Para adicionar ou corrigir uma tradução, edite o dicionário EN. */
(function(){
  var KEY = 'mo_lang';
  function detect(){
    try{ var s = localStorage.getItem(KEY); if(s === 'pt' || s === 'en') return s; }catch(e){}
    var n = (navigator.language || 'pt').toLowerCase();
    return n.indexOf('pt') === 0 ? 'pt' : 'en';
  }
  var lang = detect();

  /* ===================== DICIONÁRIO PT → EN ===================== */
  var EN = {
    /* Cabeçalho e menu */
    'com Zé Prumo':'with Zé Prumo','Dicas':'Tips','Abrir dicas do Zé Prumo':'Open Zé Prumo tips',
    'Configurações':'Settings','Aparência':'Appearance','Modo claro':'Light mode','Modo escuro':'Dark mode',
    'Idioma':'Language',
    /* Início */
    'Pergunte ao Zé Prumo':'Ask Zé Prumo','Tire dúvidas de obra por texto ou foto':'Ask building questions by text or photo',
    'O que você vai fazer?':'What are you going to do?','Escolha um serviço para começar sua estimativa.':'Choose a job to start your estimate.',
    'Construir muro':'Build a wall','Blocos, argamassa, cimento e areia':'Blocks, mortar, cement and sand',
    'Pintar parede':'Paint a wall','Tinta conforme área e demãos':'Paint by area and coats',
    'Fazer reboco':'Plaster a wall','Volume de argamassa e materiais':'Mortar volume and materials',
    'Fazer contrapiso':'Lay a subfloor','Volume, cimento e areia':'Volume, cement and sand',
    'Fazer telhado':'Build a roof','Área inclinada e telhas':'Sloped area and roof tiles',
    'Colocar piso':'Lay flooring','Caixas, peças e rodapé':'Boxes, tiles and baseboard',
    'Ferramentas':'Tools','Simular pintura':'Paint simulator','Veja a cor na sua parede antes de comprar':'See the color on your wall before you buy',
    'Trena digital':'Digital tape measure','Meça paredes e cômodos com a câmera':'Measure walls and rooms with the camera',
    'Estimativas iniciais para planejamento. Confira as especificações do fabricante e as condições reais da obra antes de comprar.':'Initial estimates for planning. Check the manufacturer\'s specifications and the real site conditions before buying.',
    'Perguntar ao Zé Prumo':'Ask Zé Prumo','Voltar':'Back',
    /* Calculadoras */
    'Medir com a trena':'Measure with the tape','Calcular materiais':'Calculate materials','Cor simulada:':'Simulated color:','Remover cor':'Remove color',
    'Informe as dimensões do muro e o tipo de bloco. O cálculo considera uma estimativa de 10% de perda.':'Enter the wall size and block type. The calculation includes an estimated 10% waste.',
    'Comprimento do muro':'Wall length','Altura do muro':'Wall height','Tipo de bloco':'Block type',
    'Bloco cerâmico 9 × 19 × 19 cm':'Clay block 9 × 19 × 19 cm','Bloco cerâmico 14 × 19 × 29 cm':'Clay block 14 × 19 × 29 cm',
    'Bloco de concreto 14 × 19 × 39 cm':'Concrete block 14 × 19 × 39 cm','Bloco de concreto 19 × 19 × 39 cm':'Concrete block 19 × 19 × 39 cm',
    'Junta de argamassa':'Mortar joint','Margem de perda':'Waste margin',
    'Some a área das paredes. Desconte portas e janelas se quiser uma estimativa mais próxima.':'Add up the wall area. Subtract doors and windows for a closer estimate.',
    'Área total das paredes':'Total wall area','Área de portas e janelas':'Door and window area','Número de demãos':'Number of coats','demãos':'coats',
    'Rendimento da tinta por litro/demão':'Paint coverage per liter/coat',
    'Estimativa de argamassa para uma camada de reboco. O traço e o consumo variam conforme a areia e a aplicação.':'Mortar estimate for one plaster coat. The mix and consumption vary with the sand and application.',
    'Área a rebocar':'Area to plaster','Espessura do reboco':'Plaster thickness','Cimento por m³ de argamassa':'Cement per m³ of mortar','sacos de 50 kg':'50 kg bags','Areia por m³ de argamassa':'Sand per m³ of mortar',
    'Calcule o volume pela área e espessura. Os coeficientes são editáveis para adaptar ao traço escolhido.':'Calculate the volume from area and thickness. The coefficients can be edited to match your mix.',
    'Área do piso':'Floor area','Espessura do contrapiso':'Subfloor thickness','Cimento por m³':'Cement per m³','Areia por m³':'Sand per m³',
    'Informe a projeção horizontal e a inclinação aproximada. A quantidade de telhas depende do modelo escolhido.':'Enter the horizontal projection and approximate slope. The number of tiles depends on the chosen model.',
    'Comprimento do telhado':'Roof length','Largura horizontal':'Horizontal width','Inclinação do telhado':'Roof slope','Telhas por m²':'Tiles per m²','unidades/m²':'units/m²',
    'Informe o tamanho do cômodo e da peça. Para caixas, informe quantos metros quadrados cada caixa cobre.':'Enter the room and tile size. For boxes, enter how many square meters each box covers.',
    'Comprimento do cômodo':'Room length','Largura do cômodo':'Room width','Comprimento da peça':'Tile length','Largura da peça':'Tile width',
    'Cobertura por caixa':'Coverage per box','m²/caixa':'m²/box','Rodapé em metros (opcional)':'Baseboard in meters (optional)',
    /* Resultados */
    'Sua estimativa de materiais':'Your materials estimate','Cor escolhida no simulador:':'Color chosen in the simulator:',
    'Área do muro':'Wall area','Quantidade estimada':'Estimated quantity','Argamassa de assentamento (referência)':'Laying mortar (reference)',
    'Área líquida':'Net area','Tinta estimada':'Estimated paint','Compra arredondada (referência)':'Rounded purchase (reference)',
    'Volume estimado de argamassa':'Estimated mortar volume','Cimento (coeficiente informado)':'Cement (entered coefficient)','Areia (coeficiente informado)':'Sand (entered coefficient)',
    'Volume estimado':'Estimated volume','Projeção horizontal':'Horizontal projection','Área inclinada estimada':'Estimated sloped area',
    'Área do cômodo':'Room area','Peças estimadas':'Estimated tiles','Caixas para comprar':'Boxes to buy','Rodapé informado':'Baseboard entered',
    'Incluí a margem de perda informada.':'The entered waste margin is included.',
    'Valores aproximados: confirme o consumo e as dimensões na embalagem do fabricante.':'Approximate values: check consumption and dimensions on the manufacturer\'s packaging.',
    'Não contempla pilares, canaletas, fundação, vergas, cintas nem projeto estrutural.':'Does not include columns, U-blocks, foundation, lintels, bond beams or structural design.',
    'O consumo de argamassa varia com o bloco e a junta.':'Mortar consumption varies with the block and joint.',
    'O rendimento real depende da tinta, cor, superfície, ferramenta e número de demãos.':'Real coverage depends on the paint, color, surface, tool and number of coats.',
    'A embalagem pode ter outros volumes.':'Cans may come in other sizes.',
    'Os coeficientes de cimento e areia são editáveis e servem como referência, não como especificação de traço.':'The cement and sand coefficients are editable and serve as a reference, not as a mix specification.',
    'O traço adequado depende da finalidade, base, carga e orientação técnica.':'The right mix depends on the purpose, base, load and technical guidance.',
    'Não inclui cumeeiras, espigões, beirais, estrutura, ripas, parafusos ou acessórios.':'Does not include ridge caps, hips, eaves, framing, battens, screws or accessories.',
    'Confira o consumo por m² do fabricante.':'Check the manufacturer\'s tiles per m².',
    'O rodapé é apresentado conforme a metragem informada; desconte portas e vãos.':'The baseboard is shown as entered; subtract doors and openings.',
    'A paginação e os recortes podem aumentar as perdas.':'Layout and cuts may increase waste.',
    /* Zé Prumo (chat) */
    /* Voz do Zé (v3.3) */
    'Falar para digitar':'Speak to type','Pode falar…':'Go ahead, speak…','Sem internet para reconhecer a voz. Tente de novo.':'No internet to recognize speech. Try again.','O reconhecimento de voz deste idioma não está instalado no aparelho.':'Speech recognition for this language is not installed on this device.','O microfone falhou. Tente de novo.':'The microphone failed. Try again.','Parar de ouvir':'Stop listening',
    'Voz do Zé ligada':'Zé voice on','Voz do Zé desligada':'Zé voice off','Conversar por voz':'Talk by voice','Fale e ouça o Zé':'Talk and hear Zé',
    'Escrever':'Type','Digite sua pergunta':'Type your question','Ouvir':'Listen','Falar':'Talk','Mandar foto':'Send photo','Parar a voz':'Stop voice',
    'Conversa por voz com o Zé Prumo':'Voice chat with Zé Prumo','Toque no microfone para falar':'Tap the mic to talk','Estou ouvindo…':"I'm listening…",
    'Deixa eu ver…':'Let me see…','Zé falando… (toque para interromper)':'Zé is talking… (tap to interrupt)','Foto pronta! Agora fale sua pergunta.':'Photo ready! Now ask your question.',
    'Fale normalmente. Quando o Zé terminar de responder, o microfone volta a ouvir sozinho.':'Just talk normally. When Zé finishes answering, the mic listens again on its own.',
    'Este aparelho não tem leitura de voz.':'This device has no text-to-speech.','Permita o uso do microfone nas configurações do Android.':'Allow microphone access in Android settings.',
    'Este aparelho não tem reconhecimento de voz. Instale ou ative o app Google.':'This device has no speech recognition. Install or enable the Google app.',
    'Este aparelho não tem reconhecimento de voz. Use o modo escrito.':'This device has no speech recognition. Use typing mode.',
    'Não consegui responder agora.':"I couldn't answer right now.",'O assistente ainda não está conectado.':'The assistant is not connected yet.',
    'Zé Prumo, assistente':'Zé Prumo, assistant','Assistente de obras':'Building assistant','Digitando…':'Typing…',
    'Histórico de conversas':'Chat history','Nova conversa':'New chat','Foto anexada':'Attached photo','Remover foto':'Remove photo',
    'Tirar foto':'Take photo','Escolher foto da galeria':'Choose photo from gallery','Pergunte sobre sua obra…':'Ask about your project…',
    'Descreva o problema da foto…':'Describe the problem in the photo…','Mensagem':'Message','Enviar':'Send','Copiar':'Copy',
    'Foto enviada':'Photo sent','[foto enviada]':'[photo sent]','Resposta copiada':'Reply copied','Não foi possível copiar':'Could not copy',
    'Olá! Sou o Zé Prumo.':'Hi! I\'m Zé Prumo.',
    'Pergunte sobre materiais, pintura, reforma, orçamento ou acabamento. Você também pode mandar uma foto do problema.':'Ask about materials, painting, renovation, budget or finishing. You can also send a photo of the problem.',
    'Importante:':'Important:',
    'sou uma inteligência artificial e posso errar. Análises por foto são apenas uma orientação inicial e não substituem a avaliação presencial de um engenheiro ou arquiteto, principalmente em rachaduras e problemas de estrutura.':'I\'m an artificial intelligence and I can make mistakes. Photo analyses are only initial guidance and do not replace an on-site assessment by an engineer or architect, especially for cracks and structural problems.',
    'Quantas latas de tinta preciso para um quarto de 3 × 4 m?':'How much paint do I need for a 3 × 4 m bedroom?',
    'Apareceu uma rachadura na parede. Como saber se é grave?':'A crack appeared on my wall. How do I know if it\'s serious?',
    'Qual a diferença entre massa corrida e massa acrílica?':'What\'s the difference between interior and acrylic wall putty?',
    'Como tirar mofo da parede do banheiro de vez?':'How do I get rid of bathroom wall mold for good?',
    'Qual argamassa usar para porcelanato no piso?':'Which tile adhesive should I use for porcelain floor tiles?',
    'Conversas':'Chats','Fechar':'Close','Nenhuma conversa ainda.':'No chats yet.','Apagar conversa':'Delete chat','Conversa com foto':'Chat with photo',
    'Não consegui baixar essa conversa.':'Could not download this chat.','Apagar esta conversa? Isso não pode ser desfeito.':'Delete this chat? This cannot be undone.',
    'Sem conexão com a internet ou servidor indisponível. Verifique a conexão e tente de novo.':'No internet connection or server unavailable. Check your connection and try again.',
    'O serviço de IA está no limite de uso no momento. Tente de novo em alguns minutos.':'The AI service is at its usage limit right now. Try again in a few minutes.',
    'A IA ainda não foi configurada no servidor (falta a chave da API).':'The AI is not configured on the server yet (API key missing).',
    'Não consegui falar com a IA agora. Tente de novo.':'Could not reach the AI right now. Try again.',
    'Formato de imagem não aceito (use JPG, PNG ou WEBP)':'Image format not accepted (use JPG, PNG or WEBP)','Imagem muito grande':'Image too large','Mensagem vazia':'Empty message','Erro interno':'Internal error',
    'O assistente ainda não está conectado.':'The assistant is not connected yet.',
    /* Dicas */
    '💡 Dicas do Zé Prumo':'💡 Zé Prumo\'s tips','Escolha uma categoria:':'Choose a category:','← Anterior':'← Previous','Próxima →':'Next →',
    'Ver categorias':'See categories','Não achou? Pergunte ao Zé Prumo':'Didn\'t find it? Ask Zé Prumo','Escolher dica':'Choose tip',
    '🎨 Pintura':'🎨 Painting','🧱 Alvenaria':'🧱 Masonry','🪣 Reboco':'🪣 Plaster','📐 Concreto e contrapiso':'📐 Concrete and subfloor',
    '🏠 Telhado':'🏠 Roof','🔲 Pisos e revestimentos':'🔲 Floors and tiling','💰 Economia de materiais':'💰 Saving materials','🦺 Segurança na obra':'🦺 Site safety',
    'Limpe a parede e remova poeira antes de pintar.':'Clean the wall and remove dust before painting.',
    'Confira o rendimento e a diluição na embalagem.':'Check coverage and thinning on the can.',
    'Respeite o intervalo entre demãos indicado pelo fabricante.':'Respect the time between coats given by the manufacturer.',
    'Proteja pisos e rodapés com lona e fita.':'Protect floors and baseboards with drop cloths and tape.',
    'Teste a cor em uma pequena área antes de comprar toda a tinta.':'Test the color on a small area before buying all the paint.',
    'Confira o prumo e o nível durante o assentamento.':'Check plumb and level while laying.',
    'Planeje os vãos de portas e janelas antes de comprar blocos.':'Plan door and window openings before buying blocks.',
    'Confira as dimensões reais dos blocos.':'Check the real block dimensions.',
    'Não altere paredes estruturais sem avaliação profissional.':'Do not alter load-bearing walls without a professional assessment.',
    'Proteja os materiais da chuva.':'Protect materials from rain.',
    'Remova poeira e partes soltas da base.':'Remove dust and loose parts from the base.',
    'Verifique a compatibilidade da argamassa com a superfície.':'Check that the mortar suits the surface.',
    'Use referências de nível para controlar a espessura.':'Use level guides to control thickness.',
    'Respeite os tempos de cura antes do acabamento.':'Respect curing times before finishing.',
    'Evite aplicar sobre superfícies com infiltração não resolvida.':'Avoid applying over surfaces with unresolved leaks.',
    'Meça a área e a espessura antes de estimar o volume.':'Measure area and thickness before estimating volume.',
    'Não adicione água indiscriminadamente à mistura.':'Do not add water to the mix carelessly.',
    'Planeje juntas e caimentos conforme o projeto.':'Plan joints and slopes according to the design.',
    'Proteja o concreto durante a cura conforme orientação técnica.':'Protect the concrete while curing as technically advised.',
    'Para concreto estrutural, siga o projeto de um profissional habilitado.':'For structural concrete, follow a licensed professional\'s design.',
    'Confira a inclinação mínima exigida pelo fabricante da telha.':'Check the minimum slope required by the tile manufacturer.',
    'Considere sobreposições e recortes na compra.':'Account for overlaps and cuts when buying.',
    'Planeje calhas e escoamento da chuva.':'Plan gutters and rain drainage.',
    'Não suba em telhados molhados ou sem proteção adequada.':'Do not climb wet roofs or without proper protection.',
    'Peça avaliação profissional da estrutura de suporte.':'Get a professional assessment of the supporting structure.',
    'Confira lote, tonalidade e calibre das peças.':'Check batch, shade and size of the tiles.',
    'Planeje a paginação antes de começar o assentamento.':'Plan the layout before you start laying.',
    'Use argamassa compatível com a peça e o ambiente.':'Use adhesive suited to the tile and the room.',
    'Respeite as juntas indicadas pelo fabricante.':'Respect the joints recommended by the manufacturer.',
    'Guarde algumas peças para reparos futuros.':'Keep a few tiles for future repairs.',
    'Compare preços por litro, quilo ou metro quadrado.':'Compare prices per liter, kilo or square meter.',
    'Meça duas vezes antes de comprar.':'Measure twice before buying.',
    'Considere perdas conforme os recortes previstos.':'Account for waste from expected cuts.',
    'Confira frete e prazo de entrega no orçamento.':'Check shipping and delivery time in the quote.',
    'Armazene materiais conforme as instruções para evitar desperdício.':'Store materials as instructed to avoid waste.',
    'Use proteção ocular e equipamentos adequados à tarefa.':'Use eye protection and equipment suited to the task.',
    'Mantenha crianças longe da área de trabalho.':'Keep children away from the work area.',
    'Não improvise andaimes ou escadas.':'Do not improvise scaffolds or ladders.',
    'Contrate profissional qualificado para serviços elétricos.':'Hire a qualified professional for electrical work.',
    'Controle a poeira e use proteção respiratória adequada ao material.':'Control dust and use respiratory protection suited to the material.',
    /* Simulador de pintura */
    'Fotografe a parede de frente e com boa luz. O app marca a parede automaticamente; você pode ajustar a área antes de comparar as cores.':'Photograph the wall straight on and in good light. The app marks the wall automatically; you can adjust the area before comparing colors.',
    'Tirar foto da parede':'Take a photo of the wall','Escolher da galeria':'Choose from gallery','Comparar antes e depois':'Compare before and after',
    'Antes':'Before','Depois':'After','Procurando a parede…':'Looking for the wall…','Modo':'Mode','Comparar':'Compare','Ajustar área':'Adjust area',
    'Varinha':'Wand','Pincel':'Brush','Borracha':'Eraser',
    'Toque numa parte da parede para incluí-la. Toque de novo numa área já marcada para removê-la.':'Tap part of the wall to include it. Tap a marked area again to remove it.',
    'Passe o dedo para pintar a área que falta marcar.':'Drag your finger to paint the area still unmarked.',
    'Passe o dedo sobre móveis, portas ou janelas que ficaram marcados.':'Drag your finger over furniture, doors or windows that got marked.',
    'Sensibilidade':'Sensitivity','Tamanho do pincel':'Brush size','Detectar de novo':'Detect again','Desfazer':'Undo',
    'Cor da tinta':'Paint color','Cores':'Colors','Outra cor':'Other color','Cor personalizada':'Custom color',
    'As cores são aproximadas e mudam conforme a tela, a luz e o acabamento. Peça um teste da tinta na loja antes de comprar.':'Colors are approximate and change with the screen, light and finish. Ask the store for a paint sample before buying.',
    'Salvar':'Save','Compartilhar':'Share','Outra foto':'Another photo','Calcular tinta para esta cor':'Calculate paint for this color',
    'Parede marcada. Confira a área em "Ajustar área".':'Wall marked. Check the area in "Adjust area".',
    'Não encontrei a parede sozinho. Use "Ajustar área" e toque na parede.':'I couldn\'t find the wall on my own. Use "Adjust area" and tap the wall.',
    'Área removida':'Area removed','Área adicionada':'Area added','Nada para desfazer':'Nothing to undo','Não consegui abrir essa imagem.':'Could not open this image.',
    'Simulação de pintura no app Minha Obra — cor':'Paint simulation in the Minha Obra app — color',
    'Branco neve':'Snow white','Amarelo canário':'Canary yellow','Rosa queimado':'Dusty rose','Azul sereno':'Serene blue','Azul petróleo':'Petrol blue',
    'Verde sálvia':'Sage green','Verde oliva':'Olive green','Cinza urbano':'Urban gray','Marrom café':'Coffee brown','Pêssego':'Peach','Palha':'Straw','Terracota':'Terracotta',
    'Areia':'Sand','Gelo':'Ice white','Cinza':'Gray','Grafite':'Graphite','Branco':'White','Preto':'Black','Bege':'Beige','Lavanda':'Lavender','Vermelho':'Red','Azul':'Blue','Verde':'Green','Amarelo':'Yellow','Laranja':'Orange','Rosa':'Pink','Marrom':'Brown',
    /* Trena */
    'Meça com a câmera e um objeto de tamanho conhecido, com realidade aumentada (quando o aparelho permitir) ou digite as medidas.':'Measure with the camera and an object of known size, with augmented reality (when the device allows it) or type the measurements.',
    'Forma de medir':'How to measure','Câmera':'Camera','Manual':'Manual',
    'Coloque um objeto de tamanho conhecido encostado na parede (uma folha A4, por exemplo) e fotografe de frente.':'Place an object of known size against the wall (an A4 sheet, for example) and take the photo straight on.',
    'Abrir câmera':'Open camera','Usar uma foto':'Use a photo','Capturar imagem':'Capture image','Nova foto':'New photo',
    'Objeto de referência na foto':'Reference object in the photo',
    'Folha A4 — lado maior (29,7 cm)':'A4 sheet — long side (29.7 cm)','Folha A4 — lado menor (21 cm)':'A4 sheet — short side (21 cm)',
    'Cartão de banco — largura (8,56 cm)':'Bank card — width (8.56 cm)','Porta comum — altura (2,10 m)':'Standard door — height (2.10 m)',
    'Porta comum — largura (80 cm)':'Standard door — width (80 cm)','Bloco cerâmico — lado (19 cm)':'Clay block — side (19 cm)','Outra medida conhecida…':'Other known size…',
    'Tamanho real da referência':'Real size of the reference',
    'Toque nas duas pontas do objeto de referência.':'Tap both ends of the reference object.',
    'Toque nas duas pontas do que quer medir. Arraste os pontos para ajustar.':'Tap both ends of what you want to measure. Drag the points to adjust.',
    'Toque nas duas pontas do que quer medir':'Tap both ends of what you want to measure','Marque a referência primeiro':'Mark the reference first','Toque em dois novos pontos':'Tap two new points',
    'Usar como medida A':'Use as measurement A','Usar como medida B':'Use as measurement B','Refazer referência':'Redo reference','Nova medição':'New measurement',
    'Verificando se este aparelho aceita realidade aumentada…':'Checking if this device supports augmented reality…',
    'Iniciar medição AR':'Start AR measurement','Abrir a trena AR no Chrome':'Open the AR tape in Chrome',
    'Medidas':'Measurements','Medida A':'Measurement A','largura ou comprimento, m':'width or length, m','Medida B':'Measurement B','altura ou largura, m':'height or width, m',
    'Área (A × B)':'Area (A × B)','Margem de erro: depende da forma de medir. Veja as limitações abaixo.':'Margin of error: depends on how you measure. See the limitations below.',
    'Somar esta área à lista':'Add this area to the list','Total das áreas somadas':'Total of added areas','Enviar para a calculadora':'Send to the calculator',
    'Pintura':'Painting','Piso':'Flooring','Muro':'Wall','Reboco':'Plaster','Contrapiso':'Subfloor','Telhado':'Roof',
    'Precisão e limitações':'Accuracy and limitations','Câmera com referência:':'Camera with reference:','Realidade aumentada (ARCore):':'Augmented reality (ARCore):',
    'erro típico de 3% a 10%. Só é confiável quando a referência está encostada na mesma superfície medida e a foto é tirada de frente. Ângulo, lente grande-angular e distância aumentam o erro.':'typical error of 3% to 10%. Only reliable when the reference is against the same surface being measured and the photo is taken straight on. Angle, wide-angle lenses and distance increase the error.',
    'erro típico de 1 a 5 cm por metro em boa luz, piora em paredes lisas e sem textura, pouca luz e distâncias acima de 5 m. Só funciona em aparelhos compatíveis com ARCore abertos no Google Chrome.':'typical error of 1 to 5 cm per meter in good light; worse on smooth, textureless walls, in low light and beyond 5 m. Only works on ARCore-compatible devices in Google Chrome.',
    'Para comprar material, confirme as medidas principais com uma trena física.':'Before buying material, confirm the main measurements with a physical tape measure.',
    'Preencha as medidas A e B primeiro.':'Fill in measurements A and B first.','Preencha as medidas A e B.':'Fill in measurements A and B.',
    'Área somada à lista':'Area added to the list','Meça A e B (ou some áreas) primeiro.':'Measure A and B (or add areas) first.','Medidas enviadas para a calculadora':'Measurements sent to the calculator',
    'Medidas digitadas: a precisão é a da sua trena física.':'Typed measurements: accuracy is that of your physical tape.',
    'Realidade aumentada: erro típico de 1 a 5 cm por metro, maior em paredes lisas, pouca luz ou acima de 5 m.':'Augmented reality: typical error of 1 to 5 cm per meter, higher on smooth walls, in low light or beyond 5 m.',
    'Câmera com referência: erro típico de 3% a 10%, desde que a referência esteja na mesma parede e a foto seja de frente.':'Camera with reference: typical error of 3% to 10%, as long as the reference is on the same wall and the photo is straight on.',
    'Não consegui abrir a câmera ao vivo. Abrindo a câmera de fotos…':'Could not open the live camera. Opening the photo camera…',
    'Aparelho compatível. Aponte a câmera para o chão ou a parede, mova o celular devagar até aparecer o alvo e toque para marcar cada ponta.':'Device compatible. Point the camera at the floor or wall, move the phone slowly until the target appears and tap to mark each end.',
    'Dentro do aplicativo instalado o Android ainda não libera a realidade aumentada para páginas (WebXR). Use a medição pela câmera com referência ou digite as medidas.':'Inside the installed app, Android does not yet allow augmented reality for pages (WebXR). Use camera measurement with a reference or type the measurements.',
    'Se o seu celular tiver ARCore, você também pode abrir a trena AR no Chrome.':'If your phone has ARCore, you can also open the AR tape in Chrome.',
    'Não foi possível iniciar a realidade aumentada:':'Could not start augmented reality:',
    'Procurando superfície…':'Looking for a surface…','mova o celular devagar':'move the phone slowly','mova o celular devagar, com boa luz':'move the phone slowly, in good light',
    'toque para marcar a outra ponta':'tap to mark the other end','toque para marcar a primeira ponta':'tap to mark the first end','erro típico ±1 a 5 cm por metro':'typical error ±1 to 5 cm per meter',
    'Aguarde o alvo aparecer':'Wait for the target to appear','Alvo pronto':'Target ready','Marcar ponto':'Mark point','Desfazer ponto':'Undo point','Sair':'Exit','Concluir':'Done',
    /* Avisos do sistema */
    'Permita o acesso à câmera e às fotos nas configurações do Android.':'Allow camera and photo access in Android settings.',
    'Imagem salva em Documentos/MinhaObra':'Image saved to Documents/MinhaObra','Imagem salva na pasta do app':'Image saved to the app folder',
    'Não foi possível salvar:':'Could not save:','Imagem baixada':'Image downloaded','Não foi possível compartilhar.':'Could not share.',
    'Seu navegador não compartilha imagens; o arquivo foi baixado.':'Your browser doesn\'t share images; the file was downloaded.'
  };

  /* Textos com números ou nomes no meio */
  var RULES = [
    [/^Dica (\d+) de (\d+)$/, 'Tip $1 of $2'], [/^Dica (\d+)$/, 'Tip $1'],
    [/^([\d.,]+) blocos$/, '$1 blocks'], [/^([\d.,]+) latas de 3,6 L$/, '$1 cans of 3.6 L'], [/^([\d.,]+) sacos$/, '$1 bags'],
    [/^([\d.,]+) telhas$/, '$1 tiles'], [/^([\d.,]+) peças$/, '$1 tiles'], [/^([\d.,]+) caixas$/, '$1 boxes'],
    [/^Área (\d+):/, 'Area $1:'], [/^Remover área (\d+)$/, 'Remove area $1'],
    [/^Margem de erro estimada desta medida: ±(\d+)% \(cerca de ±([\d.,]+) m\)\. Confirme com trena física antes de comprar\.$/, 'Estimated margin of error for this measurement: ±$1% (about ±$2 m). Confirm with a physical tape before buying.'],
    [/^margem estimada ±(\d+)% \(≈ ±([\d.,]+) m\)$/, 'estimated margin ±$1% (≈ ±$2 m)'],
    [/^\((#[0-9A-Fa-f]{3,8})\)\. Leve a foto à loja para conferir o tom\.$/, '($1). Take the photo to the store to check the shade.'],
    [/^Você atingiu o limite de (\d+) perguntas por hora\. Tente de novo mais tarde\.$/, 'You reached the limit of $1 questions per hour. Try again later.'],
    [/^Erro (\d+)$/, 'Error $1'],
    [/^(.*) · salva na nuvem$/, function(m, a){ return a + ' · saved in the cloud'; }],
    [/^Meça e envie direto para "(.+)"\. A = largura\/comprimento, B = altura\/largura\.$/, function(m, a){ return 'Measure and send straight to "' + t(a) + '". A = width/length, B = height/width.'; }],
    [/^(.+?) · (#[0-9A-Fa-f]{6})$/, function(m, a, b){ var r = t(a); return r === a ? m : r + ' · ' + b; }],
    [/^Depois · (.+?) (#[0-9A-F]+)$/, function(m, a, b){ return 'After · ' + t(a) + ' ' + b; }]
  ];

  function rule(s){
    for(var i = 0; i < RULES.length; i++){ if(RULES[i][0].test(s)) return s.replace(RULES[i][0], RULES[i][1]); }
    return null;
  }
  /* Traduz um texto: dicionário → regras → frase por frase */
  function t(s){
    if(lang !== 'en' || s == null) return s;
    var str = String(s), core = str.trim();
    if(!core) return str;
    var lead = str.slice(0, str.indexOf(core)), trail = str.slice(str.indexOf(core) + core.length);
    var out = EN[core];
    if(out === undefined) out = rule(core);
    if(out == null){
      var parts = core.match(/[^.!?]+[.!?]+(\s+|$)|[^.!?]+$/g);
      if(parts && parts.length > 1){
        var ok = true, res = parts.map(function(p){ var c = p.trim(); var r = EN[c]; if(r === undefined) r = rule(c); if(r == null){ ok = false; return p; } return r + (p.match(/\s+$/) ? ' ' : ''); });
        if(ok) out = res.join('').trim();
      }
    }
    return out == null ? str : lead + out + trail;
  }

  /* ---------- Tradução da tela ---------- */
  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  function skip(el, attr){
    if(!el || !el.closest) return false;
    if(el.closest(attr ? 'script,style,code' : 'script,style,textarea,code')) return true;
    var m = el.closest('.msg'); // mensagens do chat (usuário e IA) não são traduzidas
    return !!(m && (m.classList.contains('user') || m.classList.contains('bot')) && !el.closest('.msg-actions'));
  }
  function doText(n){
    if(skip(n.parentElement)) return;
    var v = n.nodeValue, r = t(v);
    if(r !== v) n.nodeValue = r;
  }
  function doEl(el){
    if(skip(el, true)) return;
    for(var i = 0; i < ATTRS.length; i++){
      var a = el.getAttribute && el.getAttribute(ATTRS[i]);
      if(a){ var r = t(a); if(r !== a) el.setAttribute(ATTRS[i], r); }
    }
  }
  function walk(root){
    if(root.nodeType === 3){ doText(root); return; }
    if(root.nodeType !== 1) return;
    doEl(root);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT), n;
    while((n = w.nextNode())){ if(n.nodeType === 3) doText(n); else doEl(n); }
  }

  /* ---------- Seletor de idioma no menu ⋮ ---------- */
  function setLang(l){ try{ localStorage.setItem(KEY, l); }catch(e){} location.reload(); }
  function addSelector(){
    var menu = document.querySelector('#themeSettings .theme-menu');
    if(!menu || document.getElementById('langMenu')) return;
    var box = document.createElement('div'); box.id = 'langMenu';
    box.innerHTML = '<strong>Idioma / Language</strong>' +
      '<button type="button" data-lang="pt" aria-pressed="' + (lang === 'pt') + '">🇧🇷 Português</button>' +
      '<button type="button" data-lang="en" aria-pressed="' + (lang === 'en') + '">🇺🇸 English</button>';
    box.style.cssText = 'display:contents';
    menu.appendChild(box);
    box.querySelectorAll('[data-lang]').forEach(function(b){
      b.addEventListener('click', function(){ if(b.dataset.lang !== lang) setLang(b.dataset.lang); });
    });
  }

  window.MOi18n = { lang: lang, t: t, set: setLang };
  addSelector();

  if(lang === 'en'){
    document.documentElement.lang = 'en';
    var md = document.querySelector('meta[name="description"]');
    if(md) md.content = 'Materials calculator for small building jobs and renovations, with the Zé Prumo assistant, paint simulator and digital tape measure.';
    walk(document.body);
    new MutationObserver(function(list){
      list.forEach(function(m){
        if(m.type === 'characterData') doText(m.target);
        else if(m.type === 'attributes') doEl(m.target);
        else m.addedNodes.forEach(walk);
      });
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    var c0 = window.confirm.bind(window), a0 = window.alert.bind(window);
    window.confirm = function(s){ return c0(t(s)); };
    window.alert = function(s){ return a0(t(s)); };
  }
})();
