-- 14: städning av avbrutna/misslyckade uppladdningar (2026-12-08)
-- Läspolicyn på storage krävde status='ready', så klienten kunde inte se – och därmed inte ta bort –
-- tumnagel/videofil för en video som fortfarande hade status 'uploading'. Filerna blev kvar som skräp.
-- Nu får den som kan hantera videon (skaparen, tränare/klubbadmin i laget) även se filerna under uppladdning.
create or replace function public.video_obj_read(p_name text)
returns boolean language sql stable security definer set search_path to ''
as $function$
  select exists(select 1 from public.videos v
    join public.teams t on public.video_in_team(v.id,t.id)
    where v.id=public.video_obj(p_name) and public.team_role(t.id) is not null)
  or public.video_can_manage(public.video_obj(p_name))
$function$;
