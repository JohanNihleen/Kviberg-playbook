-- 31: "Nytt" betyder högst 14 dagar gammalt, överallt i appen.
-- Pass (tr_json seen, tr_unseen), taggningar (mentions_list), olästa chattar (chat_list, chat_unread, notif_list)
-- och notiscentret (notif_list) räknar bara de senaste 14 dagarna. Media gjorde det redan (video_fresh).
-- Körs som patch av de befintliga funktionerna.
do $do$
declare d text; f text; o text;
begin
  d := pg_get_functiondef('public.tr_json'::regproc);
  o := $x$(s.created_by=auth.uid() or exists(select 1 from public.session_views v where v.session_id=s.id and v.user_id=auth.uid()))$x$;
  if position(o in d)>0 then execute replace(d,o,$x$(s.created_by=auth.uid() or s.updated_at<now()-interval '14 days' or exists(select 1 from public.session_views v where v.session_id=s.id and v.user_id=auth.uid()))$x$); end if;

  d := pg_get_functiondef('public.tr_unseen(uuid)'::regprocedure);
  o := $x$    and not exists(select 1 from public.session_views v where v.session_id=s.id and v.user_id=auth.uid())$x$;
  if position('14 days' in d)=0 then execute replace(d,o,o||E'\n    and s.updated_at>now()-interval ''14 days'''); end if;

  d := pg_get_functiondef('public.mentions_list(uuid)'::regprocedure);
  execute replace(d,$x$interval '30 days'$x$,$x$interval '14 days'$x$);

  foreach f in array array['public.chat_list(uuid)','public.chat_unread(uuid)','public.notif_list(uuid)'] loop
    d := pg_get_functiondef(f::regprocedure);
    if position($x$now()-interval '7 days'),now()-interval '14 days')$x$ in d)=0 then
      d := replace(d,$x$coalesce((select rd.read_at$x$,$x$greatest(coalesce((select rd.read_at$x$);
      d := replace(d,$x$),now()-interval '7 days')$x$,$x$),now()-interval '7 days'),now()-interval '14 days')$x$);
    end if;
    d := replace(d,$x$now()-interval '30 days'$x$,$x$now()-interval '14 days'$x$);
    execute d;
  end loop;
end $do$;
