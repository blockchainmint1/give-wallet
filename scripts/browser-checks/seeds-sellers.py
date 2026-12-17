import asyncio, re, json
from urllib.parse import unquote, urlparse, parse_qs
from pathlib import Path
from playwright.async_api import async_playwright, expect
FIXTURES=Path(__file__).parent
OUT=Path('/tmp/browser/seeds-sellers')
OUT.mkdir(parents=True,exist_ok=True)
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  for width,height,down in [(390,844,False),(1280,1800,False),(390,844,True)]:
   context=await browser.new_context(viewport={'width':width,'height':height})
   page=await context.new_page()
   errors=[]; usdc=[]; stripe=[]; block=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   async def rpc(route):
    body=unquote(route.request.post_data or '') + unquote(route.request.url)
    if 'usdc-deposit-nonce' in body:
     usdc.append('nonce')
     owner=re.search(r'T[1-9A-HJ-NP-Za-km-z]{25,40}',body).group(0)
     await route.fulfill(status=200,headers={'x-tss-serialized':'true'},content_type='application/json',body=(FIXTURES/'usdc-click-deposit.json').read_text().replace('TEST_DESTINATION',owner))
    elif 'stripe-onramp-history' in body:
     await route.fulfill(status=200,headers={'x-tss-serialized':'true'},content_type='application/json',body=(FIXTURES/'usdc-click-history.json').read_text())
    elif block and '_serverFn' in route.request.url and route.request.method=='GET': await route.abort()
    else: await route.continue_()
   await page.route('**/*',rpc)
   try:
    await page.goto('http://localhost:8080/wallet',wait_until='domcontentloaded')
    await expect(page.get_by_role('button',name='Create a new seed phrase Start fresh with 12 recovery words. We’ll help you back them up.',exact=True)).to_be_visible()
    await page.get_by_role('button',name='Create a new seed phrase Start fresh with 12 recovery words. We’ll help you back them up.',exact=True).click()
    await expect(page.get_by_role('heading',name='Write these down',exact=True)).to_be_visible()
    words={}
    for line in (await page.locator('body').inner_text()).splitlines():
     m=re.match(r'^(\d{1,2})([a-z]{3,})$',line.strip())
     if m: words[int(m.group(1))]=m.group(2)
    await page.get_by_role('button',name='I wrote it down',exact=True).click()
    await expect(page.get_by_role('heading',name='Quick check',exact=True)).to_be_visible()
    text=await page.locator('body').inner_text()
    n=int(re.search(r'word #(\d+)',text).group(1))
    await page.get_by_placeholder(f'Word #{n}',exact=True).fill(words[n])
    await page.get_by_role('button',name='Continue',exact=True).click()
    await page.get_by_placeholder('Password (12+ characters)',exact=True).fill('NectarGIVE-Test-2026!')
    await page.get_by_placeholder('Confirm password',exact=True).fill('NectarGIVE-Test-2026!')
    await page.get_by_role('button',name='Create wallet',exact=True).click()
    await expect(page.get_by_role('button',name='Not now',exact=True)).to_be_visible()
    await page.get_by_role('button',name='Not now',exact=True).click()
    cause=page.get_by_role('dialog',name='Who do you want to support?',exact=True)
    topup=page.get_by_role('button',name='Top up',exact=True).filter(visible=True).first
    await expect(cause.or_(topup)).to_be_visible()
    if await cause.is_visible():
     await cause.get_by_role('button',name='Not now',exact=True).click()
    await expect(topup).to_be_visible()
    await page.get_by_role('button',name='Top up',exact=True).filter(visible=True).first.click()
    dialog=page.get_by_role('dialog')
    opener=dialog.get_by_role('button',name='Buy TSD from a person',exact=True)
    await expect(opener).to_be_visible()
    await expect(dialog.get_by_role('button',name='Get TSD with Stripe',exact=True)).to_be_in_viewport(ratio=1)
    await expect(opener).to_be_in_viewport(ratio=1)
    await expect(page.get_by_test_id('seeds-receive-address')).to_have_count(0)
    await expect(dialog.get_by_role('link',name='Buy on Seeds')).to_have_count(0)
    print(f'{width}: collapsed, no address or sellers shown')
    if down: block.append(1)
    await opener.click()
    shown=page.get_by_test_id('seeds-receive-address')
    await expect(shown).to_have_text(re.compile(r'^T[1-9A-HJ-NP-Za-km-z]{25,40}$'))
    addr=await shown.inner_text()
    if down:
     fallback=dialog.get_by_role('link',name='See TSD sellers on Seeds')
     await expect(fallback).to_be_visible()
     assert parse_qs(urlparse(await fallback.get_attribute('href')).query)['to']==[addr]
     await expect(dialog.get_by_text("can’t be shown")).to_have_count(0)
     await expect(dialog.get_by_role('link',name='Buy on Seeds')).to_have_count(0)
     await expect(dialog.get_by_role('alert')).to_have_count(0)
     await page.screenshot(path=str(OUT/f'{width}_down.png'))
     print(f'{width}: list unreachable -> no error text, one button to Seeds with the address')
     await page.unroute_all(behavior='wait'); await context.close(); continue
    buy=dialog.get_by_role('link',name='Buy on Seeds').first
    await expect(buy).to_be_visible()
    hrefs=[await l.get_attribute('href') for l in await dialog.get_by_role('link',name='Buy on Seeds').all()]
    for h in hrefs:
     u=urlparse(h); q=parse_qs(u.query)
     assert (u.scheme,u.netloc,u.path)==('https','seeds.honest.money','/p2p'),h
     assert q['asset']==['TSD'] and q['to']==[addr] and q['app']==['np-give'] and len(q['offer'])==1,h
    market=await dialog.get_by_role('link',name='Open the Seeds marketplace').get_attribute('href')
    assert parse_qs(urlparse(market).query)['to']==[addr],market
    for l in await dialog.get_by_role('link').all():
     h=await l.get_attribute('href')
     if h.startswith('http'): assert h.startswith('https://seeds.honest.money/'),h
    over=await page.evaluate('document.documentElement.scrollWidth-document.documentElement.clientWidth')
    assert over<=0,over
    await page.screenshot(path=str(OUT/f'{width}_open.png'))
    print(f'{width}: {len(hrefs)} live seller(s); every Buy link carries {addr[:6]}… and np-give')
    await dialog.get_by_role('button',name='Close',exact=True).click()
    await page.get_by_role('button',name='Top up',exact=True).filter(visible=True).first.click()
    await expect(opener).to_be_visible()
    await expect(page.get_by_test_id('seeds-receive-address')).to_have_count(0)
    print(f'{width}: reopen starts collapsed')
    assert [e for e in errors if 'Failed to fetch' not in e]==[],errors
   except Exception:
    print(await page.locator('body').aria_snapshot())
    await page.screenshot(path=str(OUT/'failure.png'))
    raise
   await page.unroute_all(behavior='wait')
   await context.close()
  await browser.close()
asyncio.run(main())
