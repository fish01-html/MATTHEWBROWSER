"""Browser checks for Orbit. Needs Python Playwright + Chromium, and:  node test/e2e/launch.mjs
Run: python3 test/e2e/run.py [--long]   (--long adds the 55s timeout-recovery check)"""
import sys, time
from playwright.sync_api import sync_playwright
APP='http://localhost:8098/'; SITE='http://127.0.0.1:9100/'; LONG='--long' in sys.argv
results=[]
def check(name, ok, detail=''):
    results.append(ok); print(('PASS ' if ok else 'FAIL ')+name+(f'  [{detail}]' if detail else ''), flush=True)
def status(pg): return pg.inner_text('#status')
def addr(pg): return pg.input_value('#address')
def frame_text(pg, sel='h1', t=8000):
    try: return pg.frame_locator('#frames iframe:visible').locator(sel).first.inner_text(timeout=t)
    except Exception: return None
def wait_ready(pg, t=30000):
    pg.wait_for_function("document.querySelector('#status').textContent==='Ready'||document.querySelector('#status').textContent==='Needs attention'",timeout=t)

with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1366,'height':768}); ctx.grant_permissions([]); pg=ctx.new_page()
    errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.on('console',lambda m: errs.append(m.text) if m.type=='error' and 'favicon' not in m.text and 'Failed to load resource' not in m.text else None)

    # 1 Home
    pg.goto(APP); pg.wait_for_selector('#homeAddress')
    check('1 home renders with 8 shortcuts', pg.locator('#catalogGrid .service-card').count()==8)
    check('1 engine not started on Home', pg.evaluate("!window.$scramjet"))

    # 2 open a site, history API without URL keeps address
    pg.fill('#homeAddress',SITE+'history'); pg.press('#homeAddress','Enter'); wait_ready(pg)
    pg.wait_for_timeout(800)
    check('2 site loads in tab', frame_text(pg)=='Mock History', frame_text(pg))
    check('2 pushState() without URL keeps real address', 'undefined' not in addr(pg) and addr(pg).endswith('/history'), addr(pg))

    # 3 new tab + switching
    pg.click('#newtab'); check('3 new tab shows Home', pg.is_visible('#start') and pg.locator('.tab').count()==2)
    pg.locator('.tab-select').nth(0).click(); pg.wait_for_timeout(500)
    check('3 switch back shows site, not Home', not pg.is_visible('#start') and frame_text(pg)=='Mock History')

    # 4 restored website tab after reload, starting on blank Home tab
    pg.locator('.tab-select').nth(1).click()  # blank tab active
    pg.reload(); pg.wait_for_selector('#homeAddress'); pg.wait_for_timeout(1500)
    check('4 reload starts on blank tab with 2 tabs restored', pg.locator('.tab').count()==2 and pg.is_visible('#start'))
    pg.locator('.tab-select').nth(0).click()
    try: pg.wait_for_function("!!window.$scramjet",timeout=20000)
    except Exception: pass
    pg.wait_for_timeout(2000); wait_ready(pg)
    check('4 selecting restored tab starts engine and loads page', frame_text(pg,t=15000) in ('Mock History',), frame_text(pg))

    # 5 address draft preserved during background updates
    pg.click('#address'); pg.fill('#address','typing a dra')
    pg.frame_locator('#frames iframe:visible').locator('body').evaluate("()=>{document.title='Changed '+Date.now()}")
    pg.wait_for_timeout(1200)
    check('5 address draft survives background title update', addr(pg)=='typing a dra', addr(pg))
    pg.fill('#address',SITE+'two'); pg.press('#address','Enter'); wait_ready(pg); pg.wait_for_timeout(500)
    check('5 typed navigation works', frame_text(pg)=='Mock Two', frame_text(pg))

    # 6 stop a loading page; it must STAY stopped when switching tabs
    pg.fill('#address',SITE+'slow'); pg.press('#address','Enter'); pg.wait_for_timeout(800)
    check('6 slow page shows loading + stop control', pg.get_attribute('#reload','aria-label')=='Stop loading')
    pg.click('#reload'); pg.wait_for_timeout(300)
    check('6 stop ends loading', pg.get_attribute('#reload','aria-label')=='Reload page' and 'stopped' in pg.inner_text('#noticeText').lower())
    pg.click('#newtab'); pg.locator('.tab-select').nth(0).click(); pg.wait_for_timeout(600)
    check('6 switching back does NOT silently restart the stopped load', pg.get_attribute('#reload','aria-label')=='Reload page')
    pg.wait_for_timeout(13000)
    check('6 stopped page never resumes (past slow response time)', pg.get_attribute('#reload','aria-label')=='Reload page' and frame_text(pg,t=500) is None)

    # 7 retry failed page, then retry must not override a newer navigation
    pg.fill('#address',SITE+'fail'); pg.press('#address','Enter'); wait_ready(pg); pg.wait_for_timeout(500)
    check('7 HTTP 500 is reported', 'HTTP 500' in (pg.inner_text('#noticeText') if pg.is_visible('#notice') else ''), status(pg))
    pg.click('#retry'); wait_ready(pg); pg.wait_for_timeout(500)
    check('7 retry reloads the failed page', addr(pg).endswith('/fail'), addr(pg))
    pg.click('#retry'); pg.fill('#address',SITE+'two'); pg.press('#address','Enter'); wait_ready(pg); pg.wait_for_timeout(1500)
    check('8 retry cannot replace newer navigation', addr(pg).endswith('/two') and frame_text(pg)=='Mock Two', addr(pg))

    pg.fill('#address',SITE+'fail'); pg.press('#address','Enter'); wait_ready(pg); pg.wait_for_timeout(500)
    pg.click('#retry'); pg.fill('#address',SITE+'two'); pg.press('#address','Enter'); pg.wait_for_timeout(2500)
    check('8 typing right after Retry is not overwritten', addr(pg).endswith('/two'), addr(pg))

    # 9/10 settings + cloak
    pg.click('#settings'); check('9 settings has Launch cloak', pg.locator('#blankLaunch').inner_text()=='Launch cloak')
    check('9 cloak is not in main toolbar', pg.locator('header #blankLaunch, .tabbar #blankLaunch').count()==0)
    with ctx.expect_page() as info: pg.click('#blankLaunch')
    pop=info.value; pop.wait_for_timeout(1500)
    check('10 cloak tab URL is about:blank', pop.url=='about:blank', pop.url)
    check('10 cloak title is Orbit', pop.title()=='Orbit')
    inner=pop.frame_locator('iframe'); inner.locator('#newtab').wait_for(timeout=10000); inner.locator('#newtab').click(); inner.locator('#homeAddress').wait_for(timeout=10000)
    inner.locator('#homeAddress').fill(SITE); inner.locator('#homeAddress').press('Enter'); pop.wait_for_timeout(4000)
    try: txt=inner.frame_locator('#frames iframe:visible').locator('h1').first.inner_text(timeout=10000)
    except Exception as e: txt=None
    check('10 browsing works inside the cloak', txt=='Mock Home', txt)
    pop.close()
    pg.keyboard.press('Escape')

    pg.keyboard.press('Escape'); pg.click('#settings')
    check('10b settings has Launch blob cloak', pg.locator('#blobLaunch').inner_text()=='Launch blob cloak')
    with ctx.expect_page() as info: pg.click('#blobLaunch')
    bp=info.value; bp.wait_for_timeout(1500)
    check('10b blob cloak tab URL starts with blob:', bp.url.startswith('blob:'), bp.url[:40])
    check('10b blob cloak title is Orbit', bp.title()=='Orbit')
    binner=bp.frame_locator('iframe'); binner.locator('#newtab').wait_for(timeout=10000); binner.locator('#newtab').click()
    binner.locator('#homeAddress').fill(SITE); binner.locator('#homeAddress').press('Enter'); bp.wait_for_timeout(4000)
    try: btxt=binner.frame_locator('#frames iframe:visible').locator('h1').first.inner_text(timeout=10000)
    except Exception: btxt=None
    check('10b browsing works inside the blob cloak', btxt=='Mock Home', btxt)
    bp.close(); pg.keyboard.press('Escape')

    # 11 sections + filters
    pg.click('#newtab')
    for sec,name in [('watch','Movies & TV'),('play','Games'),('explore','Explore'),('saved','Saved pages')]:
        pg.click(f'[data-section={sec}]'); pg.wait_for_timeout(100)
        check(f'11 section {sec}', pg.inner_text('#libraryTitle')==name and (pg.locator('.service-card').count()>0 or sec=='saved'))
    pg.click('[data-section=play]'); pg.fill('#catalogFilter','chess')
    check('11 filter narrows games', pg.locator('.service-card').count()==2, str(pg.locator('.service-card').count()))
    pg.fill('#catalogFilter','zzzz'); check('11 empty filter message', pg.is_visible('#emptyCatalog'))

    # 12 layouts
    for w,h in [(1366,768),(1280,720),(1024,600),(768,1024),(390,800)]:
        pg.set_viewport_size({'width':w,'height':h}); pg.click('[data-section=discover]'); pg.wait_for_timeout(150)
        ov=pg.evaluate("document.documentElement.scrollWidth>document.documentElement.clientWidth")
        small=pg.evaluate("[...document.querySelectorAll('body *')].filter(e=>e.offsetParent&&e.childNodes.length&&[...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim())&&parseFloat(getComputedStyle(e).fontSize)<12).length")
        check(f'12 layout {w}x{h}: no horizontal overflow, no text under 12px', not ov and small==0, f'overflow={ov} small={small}')
        pg.screenshot(path=f'/tmp/shot_{w}x{h}.png')

    # bookmarks persist (storage keys unchanged)
    pg.set_viewport_size({'width':1366,'height':768})
    keys=pg.evaluate("Object.keys(localStorage)")
    check('storage keys keep mb: prefix', keys and all(k.startswith('mb:') for k in keys), str(keys))

    if LONG:
        pg.click('#newtab'); pg.fill('#homeAddress',SITE+'trickle'); pg.press('#homeAddress','Enter')
        pg.wait_for_timeout(57000)
        check('13 55s timeout error appears', pg.is_visible('#notice') and 'too long' in pg.inner_text('#noticeText'))
        pg.wait_for_timeout(6000)
        check('13 late successful load clears the stale timeout error', not pg.is_visible('#notice') and frame_text(pg)=='Mock Trickle', frame_text(pg))

    check('console/page errors in app: none', not errs, '; '.join(errs[:3]))
    b.close()
print(f'\n{sum(results)}/{len(results)} checks passed'); sys.exit(0 if all(results) else 1)
