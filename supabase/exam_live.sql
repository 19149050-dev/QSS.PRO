-- Thi trực tiếp (tab EXAM): cả lớp làm chung một câu, người quản lý bấm qua câu mới, trả lời càng nhanh điểm càng cao.
-- Chạy một lần trong Supabase > SQL Editor, sau file exam.sql. Chạy lại không mất dữ liệu.
-- Giờ và điểm đều do database tính; đáp án đúng chỉ gửi cho người thi khi câu đó đã hết giờ.

create table if not exists public.exam_live (
  exam_code text primary key references public.exams(code) on delete cascade,
  cur int not null default -1,          -- câu đang hiện, tính từ 0; -1 là đang chờ người vào
  seconds int not null default 20,
  q_start timestamptz,                  -- lúc mở câu, trễ 3 giây sau khi bấm để mọi máy hiện cùng lúc
  q_end timestamptz,
  finished boolean not null default false
);

create table if not exists public.exam_live_players (
  id uuid primary key default gen_random_uuid(),
  exam_code text not null references public.exam_live(exam_code) on delete cascade,
  name text not null,
  joined_at timestamptz not null default now()
);
create unique index if not exists exam_live_players_name on public.exam_live_players(exam_code, lower(name));

create table if not exists public.exam_live_answers (
  player_id uuid not null references public.exam_live_players(id) on delete cascade,
  cur int not null,
  choice int not null,
  ms int not null,                      -- trả lời sau bao nhiêu mili giây
  points int not null,
  primary key (player_id, cur)
);

-- Lịch sử: mỗi lượt thi một dòng, chép lại khi thi xong nên reset bài không mất. Xóa đề thì lịch sử của đề cũng mất.
alter table public.exam_live add column if not exists run uuid not null default gen_random_uuid();
alter table public.exam_live add column if not exists keep boolean not null default true; -- false: người quản lý đã xóa lượt này khỏi lịch sử, đừng chép lại
create table if not exists public.exam_live_runs (
  id uuid primary key,                  -- trùng exam_live.run
  exam_code text not null references public.exams(code) on delete cascade,
  title text not null,
  count int not null,                   -- số câu của đề
  asked int not null,                   -- số câu đã hỏi
  ended_at timestamptz not null default now(),
  board jsonb not null                  -- xếp hạng, kèm câu trả lời của từng đội
);
create index if not exists exam_live_runs_code on public.exam_live_runs(exam_code, ended_at desc);

alter table public.exam_live_runs enable row level security;
revoke all on public.exam_live_runs from public, anon, authenticated;
alter table public.exam_live enable row level security;
alter table public.exam_live_players enable row level security;
alter table public.exam_live_answers enable row level security;
revoke all on public.exam_live, public.exam_live_players, public.exam_live_answers from public, anon, authenticated;

create or replace function public.exam_live_phase(l public.exam_live) returns text
language sql stable set search_path = public as $$
  select case when l.finished then 'xong' when l.cur < 0 then 'cho' when now() < l.q_end then 'cau' else 'dapan' end;
$$;

-- Bảng xếp hạng. Câu đang mở chưa tính điểm, để không ai đoán được mình đúng hay sai trước khi hết giờ.
create or replace function public.exam_live_board(p_code text)
returns table(id uuid, name text, joined_at timestamptz, points bigint, correct bigint, ms bigint, hang bigint)
language sql stable set search_path = public as $$
  select t.*, rank() over (order by t.points desc) from (
    select p.id, p.name, p.joined_at, coalesce(sum(a.points), 0)::bigint as points,
           count(*) filter (where a.points > 0) as correct, coalesce(sum(a.ms) filter (where a.points > 0), 0)::bigint as ms
    from exam_live l join exam_live_players p on p.exam_code = l.exam_code
    left join exam_live_answers a on a.player_id = p.id and (a.cur < l.cur or exam_live_phase(l) <> 'cau')
    where l.exam_code = p_code group by p.id, p.name, p.joined_at) t;
$$;

-- Chép lượt đang có vào lịch sử. Còn ở phòng chờ hoặc không có đội nào thì bỏ qua; gọi lại thì cập nhật đúng lượt đó.
create or replace function public.exam_live_save(p_code text) returns void
language sql set search_path = public as $$
  insert into exam_live_runs(id, exam_code, title, count, asked, board)
  select l.run, l.exam_code, e.title, jsonb_array_length(e.questions), l.cur + 1, x.board
  from exam_live l join exams e on e.code = l.exam_code
  cross join lateral (select jsonb_agg(to_jsonb(b) || jsonb_build_object('answers', coalesce((
      select jsonb_agg(jsonb_build_object('cur', a.cur, 'choice', a.choice, 'ms', a.ms, 'points', a.points) order by a.cur)
      from exam_live_answers a where a.player_id = b.id), '[]'::jsonb)) order by b.hang, b.ms, b.joined_at) as board
    from exam_live_board(l.exam_code) b) x
  where l.exam_code = p_code and l.cur >= 0 and l.keep and x.board is not null
  on conflict (id) do update set board = excluded.board, asked = excluded.asked;
$$;

-- ===== Người thi =====
create or replace function public.exam_live_info(p_code text) returns jsonb
language sql security definer set search_path = public as $$
  select jsonb_build_object('title', e.title, 'count', jsonb_array_length(e.questions), 'seconds', coalesce(l.seconds, 20),
    'phase', case when l.exam_code is null then 'dong' else exam_live_phase(l) end)
  from exams e left join exam_live l on l.exam_code = e.code where e.code = upper(p_code);
$$;

create or replace function public.exam_live_state(p_id uuid) returns jsonb
language sql security definer set search_path = public as $$
  select jsonb_build_object(
    'now', now(), 'title', e.title, 'name', p.name, 'phase', x.phase, 'cur', l.cur, 'count', jsonb_array_length(e.questions),
    'seconds', l.seconds, 'q_start', l.q_start, 'q_end', l.q_end,
    -- Câu hỏi chỉ hiện trên màn chiếu của admin, máy người thi chỉ nhận các lựa chọn.
    'o', case when x.phase in ('cau', 'dapan') then e.questions->l.cur->'o' end,
    'a', case when x.phase = 'dapan' then e.questions->l.cur->'a' end,
    'choice', a.choice, 'gained', case when x.phase = 'dapan' then coalesce(a.points, 0) end,
    'points', b.points, 'correct', b.correct, 'rank', b.hang,
    'players', (select count(*) from exam_live_players k where k.exam_code = l.exam_code),
    'top', case when x.phase <> 'cau' then (select jsonb_agg(jsonb_build_object('name', t.name, 'points', t.points, 'rank', t.hang, 'me', t.id = p_id) order by t.hang, t.ms, t.joined_at)
             from (select * from exam_live_board(l.exam_code) z order by z.hang, z.ms, z.joined_at limit 100) t) end)
  from exam_live_players p
  join exam_live l on l.exam_code = p.exam_code
  join exams e on e.code = l.exam_code
  cross join lateral (select exam_live_phase(l) as phase) x
  join exam_live_board(p.exam_code) b on b.id = p.id
  left join exam_live_answers a on a.player_id = p.id and a.cur = l.cur
  where p.id = p_id;
$$;

-- "Nhóm 11", "nhóm11" và " NHÓM  11 " là cùng một tên; normalize để gõ dấu kiểu nào cũng nhận ra.
create or replace function public.exam_live_ten(p text) returns text
language sql immutable set search_path = public as $$
  select regexp_replace(lower(normalize(p, NFC)), '\s+', '', 'g');
$$;

create or replace function public.exam_live_join(p_code text, p_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v uuid; ten text := left(regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'), 40);
begin
  if length(ten) < 2 then raise exception 'Hãy nhập tên đội'; end if;
  -- Khóa phòng để hai đội vào cùng lúc không lấy được cùng một tên.
  perform 1 from exam_live where exam_code = upper(p_code) and not finished for update;
  if not found then raise exception 'Phòng thi chưa mở hoặc đã kết thúc'; end if;
  if exists (select 1 from exam_live_players where exam_code = upper(p_code) and exam_live_ten(name) = exam_live_ten(ten)) then
    raise exception 'Tên này đã có đội dùng, hãy đặt tên khác';
  end if;
  begin
    insert into exam_live_players(exam_code, name) values (upper(p_code), ten) returning id into v;
  exception when unique_violation then
    raise exception 'Tên này đã có đội dùng, hãy đặt tên khác';
  end;
  return jsonb_build_object('id', v);
end $$;

-- Mỗi câu chỉ nhận lựa chọn đầu tiên. Đúng ngay lập tức được 1000 điểm, giảm dần còn 500 khi hết giờ; sai được 0.
create or replace function public.exam_live_answer(p_id uuid, p_cur int, p_choice int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l exam_live; c jsonb; m int;
begin
  select x.* into l from exam_live x join exam_live_players p on p.exam_code = x.exam_code where p.id = p_id for update of x;
  if found and not l.finished and l.cur = p_cur and now() >= l.q_start and now() < l.q_end then
    select questions->l.cur into c from exams where code = l.exam_code;
    if p_choice between 0 and jsonb_array_length(c->'o') - 1 then
      m := floor(extract(epoch from now() - l.q_start) * 1000);
      insert into exam_live_answers(player_id, cur, choice, ms, points)
      values (p_id, p_cur, p_choice, m, case when p_choice = (c->>'a')::int then round(1000 - 500.0 * m / (l.seconds * 1000)) else 0 end)
      on conflict do nothing;
      -- Mọi người đã trả lời thì hiện đáp án luôn, không bắt chờ hết giờ.
      if not exists (select 1 from exam_live_players p where p.exam_code = l.exam_code
                     and not exists (select 1 from exam_live_answers a where a.player_id = p.id and a.cur = p_cur)) then
        update exam_live set q_end = now() where exam_code = l.exam_code;
      end if;
    end if;
  end if;
  return exam_live_state(p_id);
end $$;

-- ===== Người quản lý =====
create or replace function public.exam_live_admin(p_user text, p_pass text, p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform exam_check(p_user, p_pass);
  return (select jsonb_build_object(
      'now', now(), 'saves', true, 'title', e.title, 'phase', exam_live_phase(l), 'cur', l.cur, 'count', jsonb_array_length(e.questions),
      'seconds', l.seconds, 'q_start', l.q_start, 'q_end', l.q_end, 'question', e.questions->l.cur,
      'answered', coalesce((select jsonb_agg(a.player_id) from exam_live_answers a join exam_live_players p on p.id = a.player_id
                            where p.exam_code = l.exam_code and a.cur = l.cur), '[]'::jsonb),
      'picks', coalesce((select jsonb_agg(a.choice) from exam_live_answers a join exam_live_players p on p.id = a.player_id
                         where p.exam_code = l.exam_code and a.cur = l.cur), '[]'::jsonb),
      'board', coalesce((select jsonb_agg(to_jsonb(b) order by b.hang, b.ms, b.joined_at) from exam_live_board(l.exam_code) b), '[]'::jsonb))
    from exam_live l join exams e on e.code = l.exam_code where l.exam_code = p_code);
end $$;

-- p_act: open mở phòng, next qua câu mới, stop chốt câu đang mở, finish kết thúc, reset thi lại từ đầu.
-- p_from là câu đang thấy trên màn hình, để bấm đúp không nhảy hai câu.
create or replace function public.exam_live_act(p_user text, p_pass text, p_code text, p_act text, p_from int default -1) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l exam_live; n int;
begin
  perform exam_check(p_user, p_pass);
  select jsonb_array_length(questions) into n from exams where code = p_code;
  if n is null then raise exception 'Không tìm thấy đề này'; end if;
  if p_act = 'reset' then
    update exam_live set finished = true, q_end = least(q_end, now()) where exam_code = p_code; -- bỏ dở thì tính cả câu đang mở
    perform exam_live_save(p_code);
    delete from exam_live where exam_code = p_code;
  end if;
  if p_act in ('open', 'reset') then insert into exam_live(exam_code) values (p_code) on conflict do nothing; end if;
  select * into l from exam_live where exam_code = p_code for update;
  if found and not l.finished and l.cur = p_from then
    if p_act = 'next' and exam_live_phase(l) in ('cho', 'dapan') then
      if l.cur + 1 >= n then update exam_live set finished = true where exam_code = p_code;
      else update exam_live set cur = l.cur + 1, q_start = now() + interval '3 seconds', q_end = now() + make_interval(secs => 3 + l.seconds) where exam_code = p_code;
      end if;
    elsif p_act = 'stop' and exam_live_phase(l) = 'cau' then update exam_live set q_end = now() where exam_code = p_code;
    elsif p_act = 'finish' then update exam_live set finished = true, q_end = least(q_end, now()) where exam_code = p_code;
    end if;
    if exists (select 1 from exam_live where exam_code = p_code and finished) then perform exam_live_save(p_code); end if;
  end if;
  return exam_live_admin(p_user, p_pass, p_code);
end $$;

-- Các lượt đã thi của một đề, mới nhất trước.
create or replace function public.exam_live_history(p_user text, p_pass text, p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform exam_check(p_user, p_pass);
  return coalesce((select jsonb_agg(to_jsonb(r) order by r.ended_at desc) from exam_live_runs r where r.exam_code = p_code), '[]'::jsonb);
end $$;

create or replace function public.exam_live_history_delete(p_user text, p_pass text, p_code text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform exam_check(p_user, p_pass);
  update exam_live set keep = false where exam_code = p_code and run = p_id;
  delete from exam_live_runs where id = p_id and exam_code = p_code;
  return exam_live_history(p_user, p_pass, p_code);
end $$;

create or replace function public.exam_live_kick(p_user text, p_pass text, p_code text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform exam_check(p_user, p_pass);
  delete from exam_live_players where id = p_id and exam_code = p_code;
  return exam_live_admin(p_user, p_pass, p_code);
end $$;

revoke all on function public.exam_live_phase(public.exam_live), public.exam_live_board(text), public.exam_live_ten(text), public.exam_live_save(text) from public, anon, authenticated;
grant execute on function
  public.exam_live_info(text), public.exam_live_state(uuid), public.exam_live_join(text, text), public.exam_live_answer(uuid, int, int),
  public.exam_live_admin(text, text, text), public.exam_live_act(text, text, text, text, int), public.exam_live_kick(text, text, text, uuid),
  public.exam_live_history(text, text, text), public.exam_live_history_delete(text, text, text, uuid)
to anon, authenticated;
-- Lượt đã thi xong trước khi có lịch sử thì chép vào luôn.
do $$ begin perform public.exam_live_save(exam_code) from public.exam_live where finished; end $$;
notify pgrst, 'reload schema';
