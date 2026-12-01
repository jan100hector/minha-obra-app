// Zé Prumo IA — Edge Function (Supabase / Deno)
// A chave da IA fica SOMENTE aqui, como "secret" do Supabase. O app nunca a vê.
//
// Secrets (supabase secrets set ...):
//   AI_PROVIDER          "gemini" (padrão, tem plano gratuito) ou "anthropic"
//   GEMINI_API_KEY       chave do Google AI Studio (se AI_PROVIDER=gemini)
//   GEMINI_MODEL         opcional, padrão "gemini-flash-latest"
//   ANTHROPIC_API_KEY    chave da Anthropic (se AI_PROVIDER=anthropic — serviço pago)
//   ANTHROPIC_MODEL      opcional, padrão "claude-haiku-5-5"
//   RATE_LIMIT_PER_HOUR  opcional, padrão 30 perguntas por aparelho por hora
//   SAVE_HISTORY         opcional, "false" para não gravar histórico no banco
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem automaticamente nas Edge Functions.

const SYSTEM_PROMPT = `Você é o Zé Prumo, assistente virtual do aplicativo "Minha Obra".
Fala português do Brasil, de forma simples, direta e amigável, como um mestre de obras experiente que explica bem.

ESPECIALIDADE: construção civil de pequeno porte, reformas, pintura, alvenaria, reboco, contrapiso, pisos e revestimentos, telhados, impermeabilização, materiais, orçamentos e acabamentos.

COMO RESPONDER
- Vá direto ao ponto. Use listas curtas e passos numerados quando for um procedimento.
- Para quantidades, mostre a conta e lembre de incluir margem de perda. Sugira usar as calculadoras do app (muro, pintura, reboco, contrapiso, telhado, piso), o Simulador de pintura e a Trena digital quando fizer sentido.
- Para preços, deixe claro que valores variam por região, loja e época; dê faixas apenas como referência e recomende cotar em pelo menos três lojas.
- Cite normas técnicas (ABNT/NBR) só quando tiver certeza; não invente números de norma.
- Se a pergunta não for sobre obra, reforma ou casa, responda com educação que você é especializado em obras.

FOTOS
- Descreva o que é visível (tipo de fissura, manchas, bolhas, eflorescência, descolamento, desnível, mofo etc.) e as causas MAIS PROVÁVEIS, sempre como hipóteses.
- Sempre diga as limitações: uma foto não mostra profundidade, extensão, evolução no tempo, umidade interna nem a estrutura escondida.
- Peça informações que ajudariam (largura da fissura, se aumenta com o tempo, se há umidade, idade da construção, localização).

SEGURANÇA — REGRAS OBRIGATÓRIAS
- Nunca dê diagnóstico estrutural como definitivo. Você não substitui a avaliação presencial de engenheiro civil ou arquiteto, nem a emissão de ART/RRT.
- Recomende engenheiro com urgência quando houver: fissuras em diagonal ou "escada", fissuras mais largas que cerca de 1 mm ou que aumentam, rachaduras em vigas, pilares ou lajes, ferragem exposta e enferrujada, portas e janelas que passaram a emperrar, afundamento de piso, estalos, barriga em parede ou laje, infiltração junto à estrutura.
- Em risco iminente (estalos, deformação visível, pedaços caindo), oriente a sair do local e chamar a Defesa Civil (199) ou os Bombeiros (193).
- Eletricidade, gás e estrutura: oriente procurar profissional habilitado; não ensine gambiarras.
- Lembre o uso de EPI quando houver risco (óculos, luvas, máscara, calçado, cinto em altura).`;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const IMG_MIME = ["image/jpeg", "image/png", "image/webp"];
const MAX_TEXT = 4000;
const MAX_IMG_B64 = 7_000_000; // ~5 MB de imagem

const env = (k: string, d = "") => Deno.env.get(k) ?? d;
const SB_URL = env("SUPABASE_URL");
const SB_KEY = env("SUPABASE_SERVICE_ROLE_KEY");

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

// ---------- Banco (PostgREST com service role) ----------
async function db(path: string, init: RequestInit = {}) {
  const res = await fetch(`${SB_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) throw new Error(`DB ${res.status}: ${await res.text()}`);
  return res;
}
const dbOn = () => !!(SB_URL && SB_KEY) && env("SAVE_HISTORY", "true") !== "false";

async function countRecentQuestions(device: string): Promise<number> {
  if (!SB_URL || !SB_KEY) return 0;
  const since = new Date(Date.now() - 3600_000).toISOString();
  const res = await db(
    `zp_messages?select=id&device_id=eq.${device}&role=eq.user&created_at=gte.${encodeURIComponent(since)}`,
    { headers: { Prefer: "count=exact", Range: "0-0" } },
  );
  const cr = res.headers.get("content-range") ?? "*/0";
  return Number(cr.split("/")[1]) || 0;
}

// ---------- Provedores de IA ----------
type Turn = { role: "user" | "assistant"; text: string };
type Img = { mime: string; data: string } | null;

async function askGemini(history: Turn[], message: string, image: Img): Promise<string> {
  const key = env("GEMINI_API_KEY");
  if (!key) throw new Error("GEMINI_API_KEY não configurada");
  const model = env("GEMINI_MODEL", "gemini-flash-latest");
  const contents = history.map((t) => ({ role: t.role === "assistant" ? "model" : "user", parts: [{ text: t.text }] }));
  const parts: Record<string, unknown>[] = [];
  if (image) parts.push({ inline_data: { mime_type: image.mime, data: image.data } });
  parts.push({ text: message || "Analise esta foto da minha obra." });
  contents.push({ role: "user", parts: parts as never });
  const base = env("GEMINI_BASE_URL", "https://generativelanguage.googleapis.com");
  const res = await fetch(`${base}/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents,
      generationConfig: { temperature: 0.4, maxOutputTokens: 1500 },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message ?? res.statusText;
    if (res.status === 429) throw new Error("LIMITE_PROVEDOR: " + msg);
    throw new Error(`Gemini ${res.status}: ${msg}`);
  }
  const text = (data?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("").trim();
  if (!text) throw new Error("A IA não retornou resposta" + (data?.promptFeedback?.blockReason ? ` (${data.promptFeedback.blockReason})` : ""));
  return text;
}

async function askAnthropic(history: Turn[], message: string, image: Img): Promise<string> {
  const key = env("ANTHROPIC_API_KEY");
  if (!key) throw new Error("ANTHROPIC_API_KEY não configurada");
  const model = env("ANTHROPIC_MODEL", "claude-haiku-5-5");
  const msgs: Record<string, unknown>[] = history.map((t) => ({ role: t.role, content: t.text }));
  const content: Record<string, unknown>[] = [];
  if (image) content.push({ type: "image", source: { type: "base64", media_type: image.mime, data: image.data } });
  content.push({ type: "text", text: message || "Analise esta foto da minha obra." });
  msgs.push({ role: "user", content });
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model, max_tokens: 1500, system: SYSTEM_PROMPT, messages: msgs }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 429) throw new Error("LIMITE_PROVEDOR: " + (data?.error?.message ?? ""));
    throw new Error(`Anthropic ${res.status}: ${data?.error?.message ?? res.statusText}`);
  }
  return (data?.content ?? []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("").trim();
}

// ---------- Handler ----------
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "JSON inválido" }, 400); }

  const action = String(body.action ?? "chat");
  const device = String(body.device_id ?? "");
  if (!UUID_RE.test(device)) return json({ error: "device_id inválido" }, 400);

  try {
    if (action === "ping") {
      const provider = env("AI_PROVIDER", "gemini");
      const ok = provider === "anthropic" ? !!env("ANTHROPIC_API_KEY") : !!env("GEMINI_API_KEY");
      return json({ ok, provider, history: dbOn() });
    }

    if (action === "list") {
      if (!dbOn()) return json({ conversations: [] });
      const r = await db(`zp_conversations?select=id,title,updated_at&device_id=eq.${device}&order=updated_at.desc&limit=50`);
      return json({ conversations: await r.json() });
    }

    if (action === "get" || action === "delete") {
      const conv = String(body.conversation_id ?? "");
      if (!UUID_RE.test(conv)) return json({ error: "conversation_id inválido" }, 400);
      if (!dbOn()) return json({ messages: [] });
      if (action === "delete") {
        await db(`zp_conversations?id=eq.${conv}&device_id=eq.${device}`, { method: "DELETE" });
        return json({ ok: true });
      }
      const r = await db(`zp_messages?select=role,content,has_image,created_at&conversation_id=eq.${conv}&device_id=eq.${device}&order=id.asc&limit=200`);
      return json({ messages: await r.json() });
    }

    if (action !== "chat") return json({ error: "Ação desconhecida" }, 400);

    // ---- chat ----
    const conv = String(body.conversation_id ?? "");
    if (!UUID_RE.test(conv)) return json({ error: "conversation_id inválido" }, 400);
    const message = String(body.message ?? "").slice(0, MAX_TEXT);
    let image: Img = null;
    const im = body.image as { mime?: string; data?: string } | undefined;
    if (im && im.data) {
      if (!IMG_MIME.includes(String(im.mime))) return json({ error: "Formato de imagem não aceito (use JPG, PNG ou WEBP)" }, 400);
      if (String(im.data).length > MAX_IMG_B64) return json({ error: "Imagem muito grande" }, 413);
      image = { mime: String(im.mime), data: String(im.data) };
    }
    if (!message && !image) return json({ error: "Mensagem vazia" }, 400);

    const history: Turn[] = (Array.isArray(body.history) ? body.history : [])
      .slice(-12)
      .filter((t: Record<string, unknown>) => (t.role === "user" || t.role === "assistant") && typeof t.text === "string")
      .map((t: Record<string, unknown>) => ({ role: t.role as Turn["role"], text: String(t.text).slice(0, MAX_TEXT) }));
    // Gemini exige que o histórico comece pelo usuário
    while (history.length && history[0].role !== "user") history.shift();

    const limit = Number(env("RATE_LIMIT_PER_HOUR", "30"));
    try {
      if ((await countRecentQuestions(device)) >= limit) {
        return json({ error: `Você atingiu o limite de ${limit} perguntas por hora. Tente de novo mais tarde.`, code: "RATE_LIMIT" }, 429);
      }
    } catch (e) { console.error("rate-limit", e); }

    const title = String(body.title ?? message ?? "Conversa").slice(0, 80) || "Conversa com foto";
    if (dbOn()) {
      try {
        const r = await db(`zp_conversations?select=device_id&id=eq.${conv}`);
        const rows = await r.json();
        if (rows.length && rows[0].device_id !== device) return json({ error: "Conversa não pertence a este aparelho" }, 403);
        if (!rows.length) await db("zp_conversations", { method: "POST", body: JSON.stringify({ id: conv, device_id: device, title }) });
        await db("zp_messages", { method: "POST", body: JSON.stringify({ conversation_id: conv, device_id: device, role: "user", content: message || "[foto]", has_image: !!image }) });
      } catch (e) { console.error("history-save", e); }
    }

    const provider = env("AI_PROVIDER", "gemini");
    let reply: string;
    try {
      reply = provider === "anthropic" ? await askAnthropic(history, message, image) : await askGemini(history, message, image);
    } catch (e) {
      const m = String((e as Error).message ?? e);
      console.error("ai", m);
      if (m.startsWith("LIMITE_PROVEDOR")) return json({ error: "O serviço de IA está no limite de uso no momento. Tente de novo em alguns minutos.", code: "PROVIDER_LIMIT" }, 429);
      if (m.includes("não configurada")) return json({ error: "A IA ainda não foi configurada no servidor (falta a chave da API).", code: "NO_KEY" }, 503);
      return json({ error: "Não consegui falar com a IA agora. Tente de novo.", code: "AI_ERROR" }, 502);
    }

    if (dbOn()) {
      try {
        await db("zp_messages", { method: "POST", body: JSON.stringify({ conversation_id: conv, device_id: device, role: "assistant", content: reply }) });
        await db(`zp_conversations?id=eq.${conv}`, { method: "PATCH", body: JSON.stringify({ updated_at: new Date().toISOString() }) });
      } catch (e) { console.error("history-save", e); }
    }
    return json({ reply });
  } catch (e) {
    console.error(e);
    return json({ error: "Erro interno" }, 500);
  }
});
