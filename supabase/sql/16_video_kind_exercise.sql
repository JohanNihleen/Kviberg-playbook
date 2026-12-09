-- Videotypen "Övning" (kind = 'exercise')
alter table public.videos drop constraint videos_kind_check;
alter table public.videos add constraint videos_kind_check check (kind in ('match','training','exercise','other'));

create or replace function public.video_meta_check(p jsonb)
 returns void language plpgsql immutable set search_path to ''
as $function$
begin
  if length(trim(coalesce(p->>'title','')))=0 then raise exception 'bad_name'; end if;
  if coalesce(p->>'kind','match') not in ('match','training','exercise','other') then raise exception 'bad_kind'; end if;
end $function$;
