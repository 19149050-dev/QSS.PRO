-- Tạo bucket lưu file đính kèm: ghi chú công trình + chứng từ nhận vật tư
-- Chạy trong Supabase Dashboard > SQL Editor

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'project-notes',
  'project-notes',
  true,
  20971520, -- 20MB
  null
)
on conflict (id) do update set public = true, file_size_limit = 20971520;

-- App đăng nhập bằng tài khoản riêng (không qua Supabase Auth) nên request đi với role anon
drop policy if exists "project-notes read" on storage.objects;
create policy "project-notes read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'project-notes');

drop policy if exists "project-notes insert" on storage.objects;
create policy "project-notes insert" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'project-notes');

drop policy if exists "project-notes update" on storage.objects;
create policy "project-notes update" on storage.objects
  for update to anon, authenticated
  using (bucket_id = 'project-notes');

drop policy if exists "project-notes delete" on storage.objects;
create policy "project-notes delete" on storage.objects
  for delete to anon, authenticated
  using (bucket_id = 'project-notes');
