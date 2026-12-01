-- Histórico de conversas do Zé Prumo IA
-- Acesso SOMENTE pela Edge Function (service role). RLS ligado e sem políticas públicas:
-- o app nunca lê/grava estas tabelas diretamente.

create table if not exists public.zp_conversations (
  id          uuid primary key,
  device_id   uuid not null,
  title       text not null default 'Nova conversa',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.zp_messages (
  id               bigint generated always as identity primary key,
  conversation_id  uuid not null references public.zp_conversations(id) on delete cascade,
  device_id        uuid not null,
  role             text not null check (role in ('user','assistant')),
  content          text not null,
  has_image        boolean not null default false,
  created_at       timestamptz not null default now()
);

create index if not exists zp_conversations_device_idx on public.zp_conversations (device_id, updated_at desc);
create index if not exists zp_messages_conv_idx on public.zp_messages (conversation_id, id);
create index if not exists zp_messages_rate_idx on public.zp_messages (device_id, role, created_at desc);

alter table public.zp_conversations enable row level security;
alter table public.zp_messages enable row level security;

-- Garante que anon/authenticated não tenham acesso direto
revoke all on public.zp_conversations from anon, authenticated;
revoke all on public.zp_messages from anon, authenticated;
