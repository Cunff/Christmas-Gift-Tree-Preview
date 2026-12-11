-- Chạy một lần trong SQL Editor. Không thay đổi gift_v4.
create extension if not exists pgcrypto with schema extensions;
create table public.gift_v71 (
 id uuid primary key default gen_random_uuid(), data text not null check(length(data)<=12000000), iv text not null check(length(iv)=16),
 password_hash text, receipt_hash text not null, unlock_at timestamptz not null, created_at timestamptz not null default now(), opened_at timestamptz
);
alter table public.gift_v71 enable row level security;
revoke all on public.gift_v71 from public, anon, authenticated;
create function public.gift71_save(p_data text,p_iv text,p_password text,p_unlock timestamptz,p_receipt text) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if p_password is null or octet_length(p_password)>72 or (p_password<>'' and length(p_password)<8) or p_receipt is null or p_receipt !~ '^[a-f0-9]{64}$' or p_unlock is null or p_unlock>now()+interval '30 days' then raise exception 'Invalid input'; end if;
 insert into public.gift_v71(data,iv,password_hash,receipt_hash,unlock_at) values(p_data,p_iv,case when p_password='' then null else extensions.crypt(p_password,extensions.gen_salt('bf',10)) end,encode(extensions.digest(p_receipt,'sha256'),'hex'),p_unlock) returning id into result;
 return result;
end $$;
create function public.gift71_read(p_id uuid,p_password text) returns jsonb language plpgsql security definer set search_path='' as $$
declare g public.gift_v71%rowtype;
begin
 select * into g from public.gift_v71 where id=p_id and created_at>now()-interval '30 days';
 if not found then return jsonb_build_object('status','missing'); end if;
 if now()<g.unlock_at then return jsonb_build_object('status','locked','seconds',ceil(extract(epoch from g.unlock_at-now()))); end if;
 if g.password_hash is not null and (p_password is null or octet_length(p_password)>72 or extensions.crypt(p_password,g.password_hash) is distinct from g.password_hash) then return jsonb_build_object('status','password'); end if;
 return jsonb_build_object('status','ok','data',g.data,'iv',g.iv);
end $$;
create function public.gift71_ack(p_id uuid,p_proof text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 -- Proof is the ciphertext IV, available only after successful read (or to sender).
 update public.gift_v71 set opened_at=coalesce(opened_at,now()) where id=p_id and iv=p_proof and unlock_at<=now() and created_at>now()-interval '30 days';
 return found;
end $$;
create function public.gift71_status(p_id uuid,p_receipt text) returns jsonb language sql security definer set search_path='' as $$
 select jsonb_build_object('opened_at',opened_at) from public.gift_v71 where id=p_id and receipt_hash=encode(extensions.digest(p_receipt,'sha256'),'hex') and created_at>now()-interval '30 days';
$$;
revoke all on function public.gift71_save(text,text,text,timestamptz,text),public.gift71_read(uuid,text),public.gift71_ack(uuid,text),public.gift71_status(uuid,text) from public;
grant execute on function public.gift71_save(text,text,text,timestamptz,text),public.gift71_read(uuid,text),public.gift71_ack(uuid,text),public.gift71_status(uuid,text) to anon,authenticated;
