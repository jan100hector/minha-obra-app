/* ============================================================
   CONFIGURAÇÃO DO ZÉ PRUMO IA
   Preencha depois de criar o projeto no Supabase (veja LEIA-ME.md).
   Estes dois valores são PÚBLICOS (anon key) e podem ficar no app.
   A chave da IA (Gemini/Anthropic) NUNCA vai aqui: ela fica como
   "secret" na Edge Function do Supabase.
   ============================================================ */
window.MO_CONFIG = {
  SUPABASE_URL: "",          // ex.: "https://abcdefghijk.supabase.co"
  SUPABASE_ANON_KEY: "",     // ex.: "eyJhbGciOi..." ou "sb_publishable_..."
  FUNCTION_NAME: "ze-prumo",
  // Opcional: endereço do app hospedado (https) para abrir a trena AR no Chrome
  WEB_APP_URL: ""
};
