# Bygger integritet/index.html från native/store/integritetspolicy.md
import re,html,os
R=os.path.dirname(os.path.abspath(__file__))+'/../..'
md=open(R+'/native/store/integritetspolicy.md',encoding='utf-8').read().splitlines()
def inl(s):
  s=html.escape(s,quote=False)
  s=re.sub(r'\*\*(.+?)\*\*',r'<strong>\1</strong>',s)
  s=re.sub(r'([\w.+-]+@[\w-]+\.[\w.]+)',r'<a href="mailto:\1">\1</a>',s)
  s=re.sub(r'\b(imy\.se)\b',r'<a href="https://www.imy.se">\1</a>',s)
  return s
out=[];inl_list=False;title=''
for l in md:
  if l.startswith('- '):
    if not inl_list:out.append('<ul>');inl_list=True
    out.append('<li>'+inl(l[2:])+'</li>');continue
  if inl_list:out.append('</ul>');inl_list=False
  if not l.strip():continue
  m=re.match(r'^(#+) (.*?)(?: \{#([\w-]+)\})?$',l)
  if m:
    n=len(m.group(1));t=m.group(2)
    if n==1:title=t
    out.append(f'<h{n}'+(f' id="{m.group(3)}"' if m.group(3) else '')+'>'+inl(t)+f'</h{n}>')
  else:out.append('<p>'+inl(l)+'</p>')
if inl_list:out.append('</ul>')
page=f'''<!doctype html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)}</title><meta name="color-scheme" content="light dark"><link rel="icon" href="../logo.png">
<style>:root{{color-scheme:light dark;--bg:light-dark(#fff,#121212);--ink:light-dark(#141414,#f2f2f2);--muted:light-dark(#5c5c5c,#a8a8a8);--line:light-dark(#e2dfdc,#2d2d2d);--red:light-dark(#a50d26,#ff6b7d)}}
body{{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 -apple-system,BlinkMacSystemFont,Inter,"Segoe UI",sans-serif}}
header{{background:#c8102e;color:#fff;padding:14px 20px;display:flex;align-items:center;gap:12px}}header img{{height:34px}}header a{{color:#fff;font-weight:700;text-decoration:none;font-family:Caudex,Georgia,serif;font-size:20px}}
main{{max-width:720px;margin:0 auto;padding:24px 20px 60px}}h1,h2{{font-family:Caudex,Georgia,serif;line-height:1.15}}h1{{font-size:32px;margin:8px 0 4px}}h2{{font-size:22px;margin:32px 0 6px;padding-top:12px;border-top:1px solid var(--line)}}
a{{color:var(--red)}}li{{margin:4px 0}}main>p:first-of-type{{color:var(--muted)}}</style></head>
<body><header><img src="../logo.png" alt=""><a href="../">e-Playbook</a></header><main>
{chr(10).join(out)}
</main></body></html>
'''
os.makedirs(R+'/integritet',exist_ok=True);open(R+'/integritet/index.html','w',encoding='utf-8').write(page);print('ok',len(page))
