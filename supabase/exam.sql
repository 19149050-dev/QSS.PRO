-- Đề thi (tab EXAM). Chạy một lần trong Supabase > SQL Editor. Chạy lại không mất dữ liệu.
-- Hai bảng khóa hoàn toàn với bên ngoài; web chỉ đi qua các hàm bên dưới.
-- Đáp án không bao giờ được gửi cho người thi, điểm do database chấm.

create table if not exists public.exams (
  code text primary key,
  title text not null,
  minutes int not null check (minutes between 1 and 600),
  questions jsonb not null,            -- [{ "q": "...", "o": ["..."], "a": 0 }]
  is_open boolean not null default true,
  owner text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.exam_submissions (
  id uuid primary key default gen_random_uuid(),
  exam_code text not null references public.exams(code) on delete cascade,
  name text not null,
  answers jsonb,
  correct int,
  score numeric(4,2),
  started_at timestamptz not null default now(),
  submitted_at timestamptz
);
create index if not exists exam_submissions_code on public.exam_submissions(exam_code);

alter table public.exams enable row level security;
alter table public.exam_submissions enable row level security;
revoke all on public.exams, public.exam_submissions from public, anon, authenticated;

-- ===== Người quản lý: phải đúng tài khoản ADMIN của SW =====
create or replace function public.exam_check(p_user text, p_pass text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from users where username = p_user and password = p_pass
                 and role = 'ADMIN' and coalesce(status, '') <> 'Locked') then
    raise exception 'Tài khoản không có quyền quản lý đề thi';
  end if;
end $$;

create or replace function public.exam_create(p_user text, p_pass text, p_title text, p_minutes int, p_questions jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare c text; k text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; bad int;
begin
  perform exam_check(p_user, p_pass);
  if jsonb_typeof(p_questions) <> 'array' or jsonb_array_length(p_questions) not between 1 and 300 then
    raise exception 'Đề phải có từ 1 đến 300 câu';
  end if;
  select count(*) into bad from jsonb_array_elements(p_questions) e
   where coalesce(e->>'q', '') = '' or jsonb_typeof(e->'o') is distinct from 'array' or jsonb_typeof(e->'a') is distinct from 'number'
      or jsonb_array_length(e->'o') < 2 or (e->>'a')::int not between 0 and jsonb_array_length(e->'o') - 1;
  if bad > 0 then raise exception 'Có % câu thiếu nội dung hoặc đáp án', bad; end if;
  loop
    select string_agg(substr(k, 1 + floor(random() * length(k))::int, 1), '') into c from generate_series(1, 6);
    exit when not exists (select 1 from exams where code = c);
  end loop;
  insert into exams(code, title, minutes, questions, owner)
  values (c, left(trim(p_title), 200), p_minutes, p_questions, p_user);
  return c;
end $$;

create or replace function public.exam_list(p_user text, p_pass text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform exam_check(p_user, p_pass);
  return coalesce((select jsonb_agg(jsonb_build_object(
      'code', e.code, 'title', e.title, 'minutes', e.minutes, 'is_open', e.is_open, 'created_at', e.created_at,
      'count', jsonb_array_length(e.questions),
      'done', (select count(*) from exam_submissions s where s.exam_code = e.code and s.submitted_at is not null)
    ) order by e.created_at desc) from exams e), '[]'::jsonb);
end $$;

create or replace function public.exam_detail(p_user text, p_pass text, p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform exam_check(p_user, p_pass);
  return (select jsonb_build_object(
      'code', e.code, 'title', e.title, 'minutes', e.minutes, 'is_open', e.is_open, 'questions', e.questions, 'now', now(),
      'subs', coalesce((select jsonb_agg(jsonb_build_object(
          'id', s.id, 'name', s.name, 'correct', s.correct, 'score', s.score, 'answers', s.answers,
          'started_at', s.started_at, 'submitted_at', s.submitted_at,
          'late', s.submitted_at > s.started_at + make_interval(mins => e.minutes, secs => 60)
        ) order by s.started_at) from exam_submissions s where s.exam_code = e.code), '[]'::jsonb))
    from exams e where e.code = p_code);
end $$;

create or replace function public.exam_set_open(p_user text, p_pass text, p_code text, p_open boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform exam_check(p_user, p_pass);
  update exams set is_open = p_open where code = p_code;
end $$;

create or replace function public.exam_delete(p_user text, p_pass text, p_code text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform exam_check(p_user, p_pass);
  delete from exams where code = p_code;
end $$;

create or replace function public.exam_delete_sub(p_user text, p_pass text, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform exam_check(p_user, p_pass);
  delete from exam_submissions where id = p_id;
end $$;

-- ===== Người thi: chỉ cần mã đề =====
create or replace function public.exam_info(p_code text) returns jsonb
language sql security definer set search_path = public as $$
  select jsonb_build_object('code', code, 'title', title, 'minutes', minutes, 'is_open', is_open, 'count', jsonb_array_length(questions))
  from exams where code = upper(p_code);
$$;

-- Lấy lại bài đang làm (đề không kèm đáp án). Mã bài là uuid nên không đoán được bài người khác.
create or replace function public.exam_resume(p_id uuid) returns jsonb
language sql security definer set search_path = public as $$
  select jsonb_build_object(
    'id', s.id, 'name', s.name, 'code', e.code, 'title', e.title, 'now', now(),
    'deadline', s.started_at + make_interval(mins => e.minutes),
    'submitted', s.submitted_at is not null, 'correct', s.correct, 'score', s.score,
    'count', jsonb_array_length(e.questions),
    'questions', case when s.submitted_at is null then
      (select jsonb_agg(jsonb_build_object('q', x.q->'q', 'o', x.q->'o') order by x.i)
       from jsonb_array_elements(e.questions) with ordinality x(q, i)) end)
  from exam_submissions s join exams e on e.code = s.exam_code where s.id = p_id;
$$;

create or replace function public.exam_start(p_code text, p_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v uuid; ten text := left(regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'), 80);
begin
  if length(ten) < 2 then raise exception 'Hãy nhập họ tên'; end if;
  if not exists (select 1 from exams where code = upper(p_code) and is_open) then raise exception 'Đề thi đã đóng'; end if;
  insert into exam_submissions(exam_code, name) values (upper(p_code), ten) returning id into v;
  return exam_resume(v);
end $$;

create or replace function public.exam_submit(p_id uuid, p_answers jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare q jsonb; dung int; tong int;
begin
  select e.questions into q from exam_submissions s join exams e on e.code = s.exam_code
   where s.id = p_id and s.submitted_at is null for update of s;
  if q is not null then
    tong := jsonb_array_length(q);
    select count(*) into dung from jsonb_array_elements(q) with ordinality x(c, i) where p_answers->((x.i - 1)::int) = x.c->'a';
    update exam_submissions set answers = p_answers, correct = dung, score = round(dung * 10.0 / tong, 2), submitted_at = now() where id = p_id;
  end if;
  return exam_resume(p_id);
end $$;

revoke all on function public.exam_check(text, text) from public, anon, authenticated;
grant execute on function
  public.exam_create(text, text, text, int, jsonb), public.exam_list(text, text), public.exam_detail(text, text, text),
  public.exam_set_open(text, text, text, boolean), public.exam_delete(text, text, text), public.exam_delete_sub(text, text, uuid),
  public.exam_info(text), public.exam_resume(uuid), public.exam_start(text, text), public.exam_submit(uuid, jsonb)
to anon, authenticated;
notify pgrst, 'reload schema';
