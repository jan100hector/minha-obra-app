# Minha Obra 3.5 — com Zé Prumo

Calculadora de materiais (muro, pintura, reboco, contrapiso, telhado e piso) com três recursos novos:

- **Zé Prumo IA**: assistente de obras por texto e foto, com histórico.
- **Simular pintura**: aplica a cor na parede da foto e mostra o antes e depois.
- **Trena digital**: mede pela câmera e envia as medidas para as calculadoras.

Projeto Android feito com **Capacitor 9**. O app em si fica na pasta `www/`.

---

## Novidades da 3.5.0 (código 37): microfone remasterizado

- Motor de microfone próprio (`android/app/src/main/java/com/zeprumo/minhaobra/ZeFalaPlugin.java`), no lugar do plugin pronto, que parava na primeira pausa e mostrava o texto atrasado.
- O texto aparece enquanto a pessoa fala, incluindo a parte que o Google ainda está decidindo ("instável").
- Ditado contínuo, como o teclado do Google: depois de uma pausa ele guarda o trecho e volta a ouvir na hora, até a pessoa apertar para parar. Sem bipe a cada pausa.
- Ao parar no meio da frase, espera o resultado final e não perde o pedaço que estava sendo falado.
- O botão do microfone pulsa conforme o volume da voz. Desliga sozinho depois de 20 s sem ninguém falar e ao sair da tela.
- Primeira letra em maiúscula; o ditado continua o que já estava escrito no campo.
- A conversa voz a voz usa o mesmo motor, uma fala por vez.

## Novidades da 3.4.0 (código 36)

- **Microfone de ditado** ao lado do campo de texto: a pessoa aperta, fala e o texto aparece no campo para revisar e enviar. Apertar de novo para de ouvir. Não abre a conversa por voz.
- O botão de ondas no canto continua abrindo a conversa voz a voz.
- Em celular estreito, os botões de foto se escondem enquanto há texto, para o campo ficar maior.

## Novidades da 3.3.0 (código 35): voz do Zé

- **Abertura falada:** ao entrar no Zé Prumo IA, toca a abertura gravada no ElevenLabs. Em português é a voz do Yuri (`www/audio/ze-abertura-pt.mp3`). Em inglês é a voz do Killian (`www/audio/ze-abertura-en.mp3`). Os áudios ficam dentro do app, então não gastam créditos depois de prontos. A abertura não repete se a pessoa sair e voltar em menos de 45 segundos.
- **Dois modos de conversa:** a tela inicial do Zé tem "Conversar por voz" e "Escrever". Com o campo vazio, o botão do canto vira o botão de voz; quando a pessoa digita, vira o botão de enviar.
- **Modo voz:** abre em tela cheia. A pessoa fala, o Zé responde em voz alta e o microfone volta a ouvir sozinho. Tem botão de foto, botão de parar e o botão "Escrever" para voltar ao modo texto. A conversa por voz também fica salva por escrito no histórico.
- **Custo zero nas respostas:** o microfone usa o reconhecimento de fala do Android, e as respostas são lidas pela voz do próprio celular. O ElevenLabs não é chamado durante o uso.
- **Botão de som no topo do chat:** liga e desliga a voz. Cada resposta tem também o botão "Ouvir".
- **Idioma:** com o app em inglês, a abertura, o microfone e a leitura das respostas passam para inglês.
- Plugins novos: `@capacitor-community/speech-recognition` e `@capacitor-community/text-to-speech`. A permissão `RECORD_AUDIO` foi adicionada; o Android pede o microfone na primeira vez.
- O microfone e a voz só funcionam de verdade no celular. No navegador do PC, depende do Chrome.

## 1. O que funciona sem configurar nada, e o que depende de algo externo

| Recurso | Funciona direto no APK? | Depende de |
|---|---|---|
| 6 calculadoras, dicas, tema claro/escuro | Sim, sem internet | — |
| Simulador de pintura (foto, detecção da parede, cores, ajuste manual, antes/depois, salvar, compartilhar, envio para a calculadora) | Sim, sem internet. A foto **não sai do celular** | Permissão de câmera e fotos |
| Trena: câmera com objeto de referência | Sim, sem internet | Permissão de câmera |
| Trena: digitar medidas | Sim | — |
| Trena: realidade aumentada (ARCore) | **Não dentro do APK** (veja a seção 6) | Google Chrome no Android + celular compatível com ARCore + app hospedado em https |
| Zé Prumo IA | Só depois da configuração da seção 3 | Supabase (plano gratuito) + chave de IA (Gemini tem plano gratuito) + internet |

---

## 2. Gerar o APK e o AAB

### Opção A: no seu PC (Android Studio)
1. Instale o **Node.js 24** (nodejs.org) e o **Android Studio** (developer.android.com/studio).
2. Abra um terminal na pasta do projeto e rode:
   ```
   npm install
   npx cap sync android
   npx cap open android
   ```
3. No Android Studio:
   - **APK para testar:** menu *Build > Build App Bundle(s) / APK(s) > Build APK(s)*.
   - **AAB para a Play Store:** menu *Build > Generate Signed App Bundle / APK*.

Sempre que alterar algo em `www/`, rode `npx cap sync android` de novo.

### Opção B: na nuvem, pelo GitHub (sem instalar nada)
1. Crie um repositório no GitHub e envie esta pasta (o `.gitignore` já exclui o que não deve subir).
2. Na aba **Actions**, rode o fluxo **"Android (APK e AAB)"**.
3. Ao terminar, baixe o arquivo **minha-obra-android**. Ele traz o APK de teste, o APK de lançamento e o AAB.

### Assinatura (obrigatória para publicar na Play Store)
Gere a chave uma única vez e **guarde-a com segurança**. Sem ela, você não consegue atualizar o app publicado.
```
keytool -genkey -v -keystore release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias minhaobra
```
- **No PC:** copie `release.jks` para `android/app/` e crie `android/keystore.properties`:
  ```
  storeFile=release.jks
  storePassword=SUA_SENHA
  keyAlias=minhaobra
  keyPassword=SUA_SENHA
  ```
- **No GitHub:** cadastre os segredos indicados no topo de `.github/workflows/android.yml`.

---

## 3. Ligar o Zé Prumo IA (Supabase + Gemini)

A chave da IA fica **somente no servidor** (Edge Function do Supabase). O app só conhece o endereço do projeto e a chave pública, que podem ser expostos sem problema.

1. **Chave da IA (gratuita):** entre em aistudio.google.com e crie uma *API key*. Use um projeto **sem faturamento ativado** para continuar no plano gratuito.
2. **Projeto Supabase (gratuito):** crie um projeto no plano *Free* em supabase.com.
3. **Tabelas do histórico:** no Supabase, abra *SQL Editor* e rode o conteúdo de `supabase/migrations/20261201000000_ze_prumo_historico.sql`.
4. **Publicar a função** (no terminal, na pasta do projeto):
   ```
   npx supabase login
   npx supabase link --project-ref SEU_PROJECT_REF
   npx supabase secrets set GEMINI_API_KEY=sua_chave
   npx supabase functions deploy ze-prumo --no-verify-jwt
   ```
5. **Conectar o app:** preencha `www/js/config.js` com `SUPABASE_URL` e `SUPABASE_ANON_KEY`. Encontre os dois em *Project Settings > API*. Depois rode `npx cap sync android`.

Configurações opcionais da função (via `supabase secrets set`):

| Nome | Padrão | Para quê |
|---|---|---|
| `GEMINI_MODEL` | `gemini-flash-latest` | Trocar o modelo |
| `RATE_LIMIT_PER_HOUR` | `30` | Perguntas por aparelho por hora (protege a cota gratuita) |
| `SAVE_HISTORY` | `true` | `false` para não guardar conversas no banco |
| `AI_PROVIDER` / `ANTHROPIC_API_KEY` | `gemini` | Usar Claude em vez do Gemini (**serviço pago**) |

**Segurança e privacidade**
- As tabelas têm RLS ativado e nenhuma política pública. Só a função acessa os dados.
- Cada aparelho recebe um identificador anônimo aleatório. As conversas ficam no celular e uma cópia vai para o Supabase.
- As fotos enviadas ao Zé Prumo vão para a IA analisar, mas **não são gravadas no banco**. Só o texto é salvo.
- No plano gratuito do Gemini, o Google pode usar as conversas para melhorar os produtos dele. Avise os usuários na política de privacidade antes de publicar o app.

---

## 4. Permissões Android configuradas

Arquivo `android/app/src/main/AndroidManifest.xml`:
- `INTERNET` e `ACCESS_NETWORK_STATE`: Zé Prumo IA.
- `CAMERA`: fotos e câmera ao vivo da trena. A câmera não é obrigatória para instalar o app.
- `READ_MEDIA_IMAGES`, mais `READ_EXTERNAL_STORAGE` (até Android 12): galeria.
- `WRITE_EXTERNAL_STORAGE` (até Android 10): salvar imagens em Documentos/MinhaObra.

---

## 5. Testes

O app foi testado automaticamente no Chrome, em tela de celular (390 px) e de desktop (1280 px): 106 verificações, 0 falhas. A pasta `tests/` traz o roteiro e as imagens de teste. O que foi verificado:
- As 6 calculadoras dão **exatamente** os mesmos resultados do app original em 14 cenários.
- Zé Prumo: a função real do servidor rodou no Deno, ligada a uma IA e a um banco **simulados**. Foram testados resposta, foto, histórico no banco, restauração da nuvem, limite por hora, apagar conversa e o aviso quando o servidor não está configurado.
- Simulador: na foto de teste, a detecção automática pegou 100% da parede e 0% de porta, sofá, quadro, teto e piso. Também foram testados a cor preservando a sombra, a borracha, o desfazer, a varinha, a comparação antes/depois, salvar e a integração com a calculadora.
- Trena: mediu 1,20 m usando uma folha A4 como referência. Também foram testados o ajuste por arrasto, a área, a soma de áreas, o envio para pintura e piso, a câmera ao vivo e o aviso de AR indisponível.

Para rodar os testes: `pip install playwright`, depois `python tests/test_app.py`. Antes, suba `tests/mock_backend.py` e a função com Deno (veja o início do arquivo de teste).

**Ainda precisa ser testado num celular de verdade:** câmera e galeria nativas, salvar em Documentos, compartilhar, botão voltar do Android, a IA real (com a sua chave) e o desempenho do simulador em fotos grandes.

---

## 6. Limitações (leia antes de publicar)

- **Realidade aumentada dentro do APK:** o Android não libera a tecnologia de AR para páginas (WebXR) dentro de aplicativos. A trena AR já está programada (WebXR com ARCore) e funciona quando o app é aberto no **Chrome** de um celular compatível. Para isso, hospede a pasta `www/` em um endereço https e preencha `WEB_APP_URL` em `config.js`. Assim, o APK mostra o botão "Abrir a trena AR no Chrome". Ter AR nativa dentro do APK exigiria um plugin nativo em Kotlin com o SDK do ARCore. Isso é um trabalho à parte e precisa de testes em aparelho físico.
- **Trena por câmera:** o erro é de 3% a 10%. A referência precisa estar encostada na mesma superfície, e a foto tirada de frente. O app mostra a margem estimada em cada medida.
- **Detecção da parede:** é feita no próprio celular, por análise de cor e de bordas, sem IA. Funciona bem em parede lisa com boa luz. Em paredes muito texturizadas, com papel de parede ou com pouca luz, use "Ajustar área" (varinha, pincel e borracha). A cor na tela é uma aproximação: teste a tinta na loja.
- **Zé Prumo:** é uma IA e pode errar. As instruções no servidor proíbem diagnóstico estrutural definitivo e mandam recomendar engenheiro, a Defesa Civil (199) ou os Bombeiros (193) nos casos de risco.

---

## Estrutura

```
www/                     app (HTML, CSS, JS) — é o que vai dentro do APK
  js/app.js              navegação + calculadoras (fórmulas originais)
  js/zeprumo.js          conversa com a IA e histórico
  js/pintura-sim.js      simulador de pintura
  js/trena.js            trena digital
  js/native.js           câmera, galeria, salvar e compartilhar (Capacitor)
  js/config.js           ← preencha com os dados do Supabase
supabase/functions/ze-prumo/index.ts   servidor da IA (chave protegida)
supabase/migrations/...sql             tabelas do histórico
android/                 projeto Android (Capacitor)
.github/workflows/android.yml          compilação na nuvem
tests/                   testes automáticos
```
