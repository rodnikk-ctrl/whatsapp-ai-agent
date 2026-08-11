create extension if not exists pgcrypto;

create table tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  locale text not null default 'he-IL',
  timezone text not null default 'Asia/Jerusalem',
  agent_mode text not null default 'approval' check (agent_mode in ('approval', 'automatic')),
  created_at timestamptz not null default now()
);

create table whatsapp_accounts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  phone_number_id text not null unique,
  business_account_id text,
  display_phone_number text,
  created_at timestamptz not null default now()
);

create table contacts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  wa_id text not null,
  display_name text,
  created_at timestamptz not null default now(),
  unique (tenant_id, wa_id)
);

create table conversations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  contact_id uuid not null references contacts(id) on delete cascade,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  unique (tenant_id, contact_id)
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  conversation_id uuid not null references conversations(id) on delete cascade,
  whatsapp_message_id text not null unique,
  direction text not null check (direction in ('inbound', 'outbound')),
  message_type text not null,
  body text,
  occurred_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table reply_suggestions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  conversation_id uuid not null references conversations(id) on delete cascade,
  source_message_id uuid not null references messages(id) on delete cascade,
  suggested_text text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'edited', 'rejected', 'sent')),
  created_at timestamptz not null default now()
);

create table commitments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  conversation_id uuid not null references conversations(id) on delete cascade,
  source_message_id uuid references messages(id) on delete set null,
  title text not null,
  starts_at timestamptz,
  ends_at timestamptz,
  status text not null default 'suggested' check (status in ('suggested', 'confirmed', 'declined', 'cancelled')),
  calendar_event_id text,
  created_at timestamptz not null default now()
);

create index messages_conversation_occurred_idx on messages (conversation_id, occurred_at desc);
create index commitments_tenant_time_idx on commitments (tenant_id, starts_at, ends_at);

create or replace function ingest_whatsapp_message(
  p_phone_number_id text,
  p_whatsapp_message_id text,
  p_sender text,
  p_message_type text,
  p_body text,
  p_occurred_at timestamptz
) returns void language plpgsql as $$
declare
  v_tenant_id uuid;
  v_contact_id uuid;
  v_conversation_id uuid;
begin
  select tenant_id into v_tenant_id
  from whatsapp_accounts
  where phone_number_id = p_phone_number_id;

  if v_tenant_id is null then
    raise exception 'Unknown WhatsApp phone number ID';
  end if;

  insert into contacts (tenant_id, wa_id)
  values (v_tenant_id, p_sender)
  on conflict (tenant_id, wa_id) do update set wa_id = excluded.wa_id
  returning id into v_contact_id;

  insert into conversations (tenant_id, contact_id, last_message_at)
  values (v_tenant_id, v_contact_id, p_occurred_at)
  on conflict (tenant_id, contact_id) do update set last_message_at = greatest(conversations.last_message_at, excluded.last_message_at)
  returning id into v_conversation_id;

  insert into messages (
    tenant_id, conversation_id, whatsapp_message_id, direction, message_type, body, occurred_at
  ) values (
    v_tenant_id, v_conversation_id, p_whatsapp_message_id, 'inbound', p_message_type, p_body, p_occurred_at
  ) on conflict (whatsapp_message_id) do nothing;
end;
$$;

