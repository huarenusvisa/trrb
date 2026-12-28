-- Server-side cursor for the TRRB-only notifier. No article bodies or credentials.
create table public.trrb_indexnow_delivery (
  host text primary key check (host='trrb.net'),
  delivered jsonb not null default '{}'::jsonb,
  checked_at timestamptz,
  last_success timestamptz,
  response_status integer,
  submitted integer not null default 0,
  breakdown jsonb not null default '{}'::jsonb,
  outcome text not null default 'pending',
  lease_until timestamptz not null default '-infinity'::timestamptz
);
alter table public.trrb_indexnow_delivery enable row level security;
revoke all on public.trrb_indexnow_delivery from public, anon, authenticated;
grant select,update on public.trrb_indexnow_delivery to service_role;
insert into public.trrb_indexnow_delivery(host) values ('trrb.net');
