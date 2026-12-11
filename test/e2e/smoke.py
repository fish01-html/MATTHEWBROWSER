import sys, time
from playwright.sync_api import sync_playwright
APP='http://localhost:8098/'; SITE='http://127.0.0.1:9100/'
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1366,'height':768}); pg=ctx.new_page()
    logs=[]; pg.on('console',lambda m: logs.append((m.type,m.text)) if m.type in('error','warning') else None); pg.on('pageerror',lambda e: logs.append(('pageerror',str(e))))
    pg.goto(APP); pg.wait_for_selector('#homeAddress')
    pg.fill('#homeAddress',SITE); pg.press('#homeAddress','Enter')
    t=time.time()
    try:
        pg.wait_for_function("document.querySelector('#status').textContent==='Ready' && document.querySelector('#address').value.includes('9100')",timeout=60000)
        print('loaded in',round(time.time()-t,1),'s')
    except Exception as e: print('NOT LOADED',e)
    print('status:',pg.inner_text('#status'),'| notice:',pg.is_visible('#notice') and pg.inner_text('#noticeText'))
    fr=pg.frame_locator('#frames iframe'); 
    try: print('frame h1:',fr.locator('h1').inner_text(timeout=5000))
    except Exception as e: print('frame read fail',str(e)[:100])
    print('tabs:',pg.locator('.tab-select').all_inner_texts())
    for l in logs[:10]: print(l)
    b.close()
