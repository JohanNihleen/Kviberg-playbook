-- Profilbilder: privat bucket, egen mapp per användare, läsbar för lagkamrater och klubbadmin (can_see_user).
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('avatars','avatars',false,1048576,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "avatars read team" on storage.objects for select to authenticated
  using (bucket_id='avatars' and public.can_see_user((storage.foldername(name))[1]));
create policy "avatars insert own" on storage.objects for insert to authenticated
  with check (bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "avatars update own" on storage.objects for update to authenticated
  using (bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "avatars delete own" on storage.objects for delete to authenticated
  using (bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
