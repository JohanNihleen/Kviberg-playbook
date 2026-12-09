-- Kort AI-beskrivning av pass/mallar (visas på kortet när passet saknar egen anteckning).
-- ai_src = hash av innehållet beskrivningen skrevs från, så att den bara skrivs om när passet ändrats.
alter table public.sessions add column if not exists ai_desc text not null default '' check (length(ai_desc)<=400);
alter table public.sessions add column if not exists ai_src text not null default '' check (length(ai_src)<=100);

create or replace function public.tr_json(s public.sessions) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',s.id,'template',s.template,'published',s.published,'day',s.day,
    'start',to_char(s.start_time,'HH24:MI'),'place',s.place,'title',s.title,'note',s.note,'blocks',s.blocks,
    'ai_desc',s.ai_desc,
    'src_team_name',(select name from public.teams where id=s.src_team),
    'by',(select trim(first_name||' '||last_name) from public.profiles where id=s.created_by),
    'can_edit',public.tr_can_edit(s),
    'seen',auth.uid() is not null and (s.created_by=auth.uid() or exists(select 1 from public.session_views v where v.session_id=s.id and v.user_id=auth.uid())),
    'updated_at',s.updated_at)
$$;

-- Underlag till pass-ai (bara den som får redigera passet). Övningsblock får övningens beskrivning med.
create or replace function public.tr_ai_get(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare s public.sessions;
begin
  select * into s from public.sessions where id=p_id;
  if not found or not public.tr_can_edit(s) then raise exception 'forbidden'; end if;
  return jsonb_build_object('title',s.title,'note',s.note,'template',s.template,'ai_src',s.ai_src,'ai_desc',s.ai_desc,
    'blocks',coalesce((select jsonb_agg(jsonb_build_object('k',b->>'k','name',coalesce(e.name,b->>'name',''),'min',b->'min','par',b->'par','rot',b->'rot',
        'note',left(coalesce(b->>'note',''),300),'desc',left(coalesce(e.data->>'desc',''),300)) order by o)
      from jsonb_array_elements(s.blocks) with ordinality q(b,o)
      left join public.exercises e on b->>'k'='ex' and e.id::text=b->>'ref'),'[]'::jsonb));
end $$;

create or replace function public.tr_ai_set(p_id uuid, p_desc text, p_src text) returns void
language plpgsql security definer set search_path='' as $$
declare s public.sessions;
begin
  select * into s from public.sessions where id=p_id;
  if not found or not public.tr_can_edit(s) then raise exception 'forbidden'; end if;
  update public.sessions set ai_desc=left(btrim(coalesce(p_desc,'')),400), ai_src=left(coalesce(p_src,''),100) where id=p_id;
end $$;

revoke all on function public.tr_ai_get(uuid), public.tr_ai_set(uuid,text,text) from public, anon;
grant execute on function public.tr_ai_get(uuid), public.tr_ai_set(uuid,text,text) to authenticated;
