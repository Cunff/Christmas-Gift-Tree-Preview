create table public.gift_v4 (
 id uuid primary key default gen_random_uuid(),
 data text not null check (length(data) <= 2700000),
 iv text not null check (length(iv) = 16),
 created_at timestamptz not null default now()
);
alter table public.gift_v4 enable row level security;
revoke all on public.gift_v4 from anon, authenticated;
create function public.gift_save(p_data text,p_iv text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare result uuid;
begin
 insert into public.gift_v4(data,iv) values(p_data,p_iv) returning id into result;
 return result;
end; $$;
create function public.gift_read(p_id uuid) returns jsonb
language sql security definer set search_path = '' as $$
 select jsonb_build_object('data',data,'iv',iv) from public.gift_v4 where id=p_id and created_at > now()-interval '30 days';
$$;
revoke all on function public.gift_save(text,text), public.gift_read(uuid) from public;
grant execute on function public.gift_save(text,text), public.gift_read(uuid) to anon, authenticated;
