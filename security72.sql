-- Migration additive; run as database owner, preferably in a separate test project.
begin;
create extension if not exists pgcrypto with schema extensions;
create table public.gift_v72 (
 id uuid primary key default gen_random_uuid(), data text not null check(length(data) between 22 and 12000000), iv text not null check(iv ~ '^[A-Za-z0-9_-]{16}$'),
 password_hash text, receipt_hash text not null, unlock_at timestamptz not null, expires_at timestamptz not null, created_at timestamptz not null default now(), opened_at timestamptz, revoked boolean not null default false, failures integer not null default 0, blocked_until timestamptz, proof_hash text
);
create table public.gift72_quota (bucket text primary key, slot bigint not null, hits integer not null);
alter table public.gift_v72 enable row level security;
alter table public.gift72_quota enable row level security;
revoke all on public.gift_v72,public.gift72_quota from public,anon,authenticated;
create function public.gift72_limit(p_bucket text,p_max integer) returns boolean language plpgsql security definer set search_path='' as $$
declare n integer; s bigint := floor(extract(epoch from clock_timestamp())/60);
begin
 insert into public.gift72_quota as q(bucket,slot,hits) values(p_bucket,s,1) on conflict(bucket) do update set hits=case when q.slot=excluded.slot then least(q.hits+1,p_max+1) else 1 end,slot=excluded.slot returning hits into n;
 return n<=p_max;
end $$;
create function public.gift72_save(p_data text,p_iv text,p_password text,p_unlock timestamptz,p_receipt text,p_days integer) returns jsonb language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if not public.gift72_limit('save',10) then return jsonb_build_object('status','rate'); end if;
 if p_data is null or length(p_data) not between 22 and 12000000 or p_data !~ '^[A-Za-z0-9_-]+$' or p_iv is null or p_iv !~ '^[A-Za-z0-9_-]{16}$' or p_password is null or octet_length(p_password)>72 or (p_password<>'' and length(p_password)<8) or p_receipt is null or p_receipt !~ '^[a-f0-9]{64}$' or p_days is null or p_days not between 1 and 30 or p_unlock is null or p_unlock>=now()+make_interval(days=>p_days) then return jsonb_build_object('status','invalid'); end if;
 insert into public.gift_v72(data,iv,password_hash,receipt_hash,unlock_at,expires_at) values(p_data,p_iv,case when p_password='' then null else extensions.crypt(p_password,extensions.gen_salt('bf',10)) end,encode(extensions.digest(p_receipt,'sha256'),'hex'),p_unlock,now()+make_interval(days=>p_days)) returning id into result;
 return jsonb_build_object('status','ok','id',result);
end $$;
create function public.gift72_read(p_id uuid,p_password text) returns jsonb language plpgsql security definer set search_path='' as $$
declare g public.gift_v72%rowtype; proof text;
begin
 if not public.gift72_limit('read',120) then return jsonb_build_object('status','rate'); end if;
 select * into g from public.gift_v72 where id=p_id and not revoked and expires_at>now() for update;
 if not found then return jsonb_build_object('status','missing'); end if;
 if now()<g.unlock_at then return jsonb_build_object('status','locked','seconds',ceil(extract(epoch from g.unlock_at-now()))); end if;
 if g.blocked_until>now() then return jsonb_build_object('status','rate'); end if;
 if g.password_hash is not null and (p_password is null or octet_length(p_password)>72 or extensions.crypt(p_password,g.password_hash) is distinct from g.password_hash) then
 update public.gift_v72 set failures=case when g.blocked_until is not null then 1 else g.failures+1 end,blocked_until=case when g.blocked_until is null and g.failures>=4 then now()+interval '15 minutes' else null end where id=p_id;
 return jsonb_build_object('status','password'); end if;
 proof:=encode(extensions.gen_random_bytes(32),'hex');
 update public.gift_v72 set failures=0,blocked_until=null,proof_hash=encode(extensions.digest(proof,'sha256'),'hex') where id=p_id;
 return jsonb_build_object('status','ok','data',g.data,'iv',g.iv,'proof',proof);
end $$;
create function public.gift72_ack(p_id uuid,p_proof text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not public.gift72_limit('ack',120) then return false; end if;
 update public.gift_v72 set opened_at=coalesce(opened_at,now()),proof_hash=null where id=p_id and not revoked and expires_at>now() and p_proof ~ '^[a-f0-9]{64}$' and proof_hash=encode(extensions.digest(p_proof,'sha256'),'hex'); return found;
end $$;
create function public.gift72_manage(p_id uuid,p_receipt text,p_action text) returns jsonb language plpgsql security definer set search_path='' as $$
declare g public.gift_v72%rowtype;
begin
 if not public.gift72_limit('manage',120) then return jsonb_build_object('status','rate'); end if;
 select * into g from public.gift_v72 where id=p_id and p_receipt ~ '^[a-f0-9]{64}$' and receipt_hash=encode(extensions.digest(p_receipt,'sha256'),'hex') for update;
 if not found then return jsonb_build_object('status','missing'); end if;
 if p_action='delete' then delete from public.gift_v72 where id=p_id; return jsonb_build_object('status','deleted');
 elsif p_action='revoke' then update public.gift_v72 set revoked=true,proof_hash=null where id=p_id; return jsonb_build_object('status','revoked');
 elsif p_action='status' then return jsonb_build_object('status','ok','opened_at',g.opened_at,'expires_at',g.expires_at,'revoked',g.revoked); end if;
 return jsonb_build_object('status','invalid');
end $$;
revoke all on function public.gift72_limit(text,integer),public.gift72_save(text,text,text,timestamptz,text,integer),public.gift72_read(uuid,text),public.gift72_ack(uuid,text),public.gift72_manage(uuid,text,text) from public,anon,authenticated;
grant execute on function public.gift72_save(text,text,text,timestamptz,text,integer),public.gift72_read(uuid,text),public.gift72_ack(uuid,text),public.gift72_manage(uuid,text,text) to anon,authenticated;
commit;
