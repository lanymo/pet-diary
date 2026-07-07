-- ============================================================
-- 반려동물 관찰일지 · Supabase 스키마 v1
-- 실행: Supabase 대시보드 > SQL Editor에 전체 붙여넣기 후 Run
-- 구성: 테이블 5개 + 트리거 + RLS 정책 + 헬퍼 함수 + Storage
-- ============================================================

-- ------------------------------------------------------------
-- 1. profiles — 사용자 프로필 (auth.users와 1:1)
-- ------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  nickname    text not null default '반려인',
  friend_code text not null unique,
  created_at  timestamptz not null default now()
);

-- 친구 코드 생성: 혼동되는 문자(0/O, 1/I/L)를 제외한 8자리
create or replace function public.generate_friend_code()
returns text
language plpgsql
as $$
declare
  chars constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text;
begin
  loop
    code := '';
    for i in 1..8 loop
      code := code || substr(chars, floor(random() * length(chars) + 1)::int, 1);
    end loop;
    exit when not exists (select 1 from public.profiles where friend_code = code);
  end loop;
  return code;
end;
$$;

-- 가입 시 프로필 자동 생성 (소셜 로그인 포함)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, nickname, friend_code)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nickname', split_part(new.email, '@', 1)),
    public.generate_friend_code()
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------
-- 2. pets — 반려동물 (한 사람이 여러 마리 가능)
-- ------------------------------------------------------------
create table public.pets (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null references public.profiles(id) on delete cascade,
  name              text not null,
  species           text not null,          -- 예: 강아지, 고양이, 앵무새
  birth_date        date,
  profile_photo_url text,
  created_at        timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 3. entries — 관찰일지 (펫당 하루 1건)
-- ------------------------------------------------------------
create table public.entries (
  id         uuid primary key default gen_random_uuid(),
  pet_id     uuid not null references public.pets(id) on delete cascade,
  status     text not null check (status in ('신남','뻗음','뾰로통','혼란','식탐','평온')),
  content    varchar(100) not null,          -- 한 줄 일기
  photo_url  text,
  entry_date date not null default current_date,
  created_at timestamptz not null default now(),
  unique (pet_id, entry_date)                -- "펫당 하루 한 줄" DB 레벨 강제
);

create index entries_pet_date_idx on public.entries (pet_id, entry_date desc);

-- 펫의 현재 상태 = 가장 최근 일기의 status (파생, 저장 안 함)
-- security_invoker: 조회자의 RLS가 그대로 적용되도록 함
create or replace view public.pet_latest_status
with (security_invoker = true) as
  select distinct on (pet_id) pet_id, status, entry_date
  from public.entries
  order by pet_id, entry_date desc;

-- ------------------------------------------------------------
-- 4. photocards — 콜렉트북 (일기 사진을 포카로 승격)
-- ------------------------------------------------------------
create table public.photocards (
  id         uuid primary key default gen_random_uuid(),
  entry_id   uuid not null unique references public.entries(id) on delete cascade,
  pet_id     uuid not null references public.pets(id) on delete cascade,
  caption    text,                            -- 예: "산책 나가자고 했을 때"
  frame      text not null default 'basic',   -- 프레임 스타일 키
  position   int  not null,                   -- 콜렉트북 페이지 순서
  created_at timestamptz not null default now(),
  unique (pet_id, position)                   -- 펫별 바인더 내 순서 유일
);
-- 참고: pet_id는 entry에서 유도 가능하지만, 순서 제약과 RLS를
-- 단순하게 만들기 위해 의도적으로 중복 저장(비정규화)함

-- ------------------------------------------------------------
-- 5. friendships — 친구 관계 (코드 입력 즉시 양방향 확정)
-- ------------------------------------------------------------
create table public.friendships (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  friend_id  uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (user_id <> friend_id)
);

-- (A,B)와 (B,A)를 같은 관계로 취급해 중복 방지
create unique index friendships_pair_uniq
  on public.friendships (least(user_id, friend_id), greatest(user_id, friend_id));

-- ------------------------------------------------------------
-- 6. 헬퍼 함수 (RLS 정책에서 재사용)
-- ------------------------------------------------------------
-- security definer: RLS를 우회해 관계만 확인 (정책 재귀 방지)
create or replace function public.is_friend(a uuid, b uuid)
returns boolean
language sql stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.friendships
    where (user_id = a and friend_id = b)
       or (user_id = b and friend_id = a)
  );
$$;

create or replace function public.pet_owner(p uuid)
returns uuid
language sql stable
security definer set search_path = public
as $$
  select owner_id from public.pets where id = p;
$$;

-- 친구 코드로 친구 추가 (profiles 조회 권한이 없어도 동작하도록 definer)
create or replace function public.add_friend_by_code(code text)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  target uuid;
begin
  select id into target from public.profiles
  where friend_code = upper(trim(code));

  if target is null then
    raise exception '존재하지 않는 친구 코드입니다';
  end if;
  if target = auth.uid() then
    raise exception '자기 자신은 추가할 수 없습니다';
  end if;

  insert into public.friendships (user_id, friend_id)
  values (auth.uid(), target)
  on conflict do nothing;

  return target;
end;
$$;

-- ------------------------------------------------------------
-- 7. RLS 정책
-- 원칙: 쓰기는 본인만, 읽기는 본인 + 친구
-- ------------------------------------------------------------
alter table public.profiles    enable row level security;
alter table public.pets        enable row level security;
alter table public.entries     enable row level security;
alter table public.photocards  enable row level security;
alter table public.friendships enable row level security;

-- profiles: 본인과 친구만 조회, 수정은 본인만
create policy profiles_select on public.profiles for select
  using (id = auth.uid() or public.is_friend(id, auth.uid()));
create policy profiles_update on public.profiles for update
  using (id = auth.uid());

-- pets
create policy pets_select on public.pets for select
  using (owner_id = auth.uid() or public.is_friend(owner_id, auth.uid()));
create policy pets_insert on public.pets for insert
  with check (owner_id = auth.uid());
create policy pets_update on public.pets for update
  using (owner_id = auth.uid());
create policy pets_delete on public.pets for delete
  using (owner_id = auth.uid());

-- entries: pet의 주인이거나 주인의 친구면 조회 가능
create policy entries_select on public.entries for select
  using (
    public.pet_owner(pet_id) = auth.uid()
    or public.is_friend(public.pet_owner(pet_id), auth.uid())
  );
create policy entries_insert on public.entries for insert
  with check (public.pet_owner(pet_id) = auth.uid());
create policy entries_update on public.entries for update
  using (public.pet_owner(pet_id) = auth.uid());
create policy entries_delete on public.entries for delete
  using (public.pet_owner(pet_id) = auth.uid());

-- photocards: entries와 동일한 원칙
create policy photocards_select on public.photocards for select
  using (
    public.pet_owner(pet_id) = auth.uid()
    or public.is_friend(public.pet_owner(pet_id), auth.uid())
  );
create policy photocards_insert on public.photocards for insert
  with check (public.pet_owner(pet_id) = auth.uid());
create policy photocards_update on public.photocards for update
  using (public.pet_owner(pet_id) = auth.uid());
create policy photocards_delete on public.photocards for delete
  using (public.pet_owner(pet_id) = auth.uid());

-- friendships: 조회/삭제(친구 끊기)는 당사자만
-- insert 정책 없음 → 클라이언트 직접 insert 차단, add_friend_by_code()로만 추가
create policy friendships_select on public.friendships for select
  using (user_id = auth.uid() or friend_id = auth.uid());
create policy friendships_delete on public.friendships for delete
  using (user_id = auth.uid() or friend_id = auth.uid());

-- ------------------------------------------------------------
-- 8. Storage — 사진 버킷
-- 경로 규칙: photos/{user_id}/{uuid}.jpg
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('photos', 'photos', true)
on conflict (id) do nothing;

-- 업로드/삭제는 본인 폴더에만 가능
create policy photos_insert on storage.objects for insert
  with check (
    bucket_id = 'photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
create policy photos_delete on storage.objects for delete
  using (
    bucket_id = 'photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
-- 읽기는 public 버킷이라 URL로 접근 (경로에 uuid가 있어 추측 불가)
-- 더 엄격하게 가려면 public=false + createSignedUrl 방식으로 전환
