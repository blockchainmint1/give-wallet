import asyncio, re, json
from urllib.parse import unquote, urlparse
from pathlib import Path
from playwright.async_api import async_playwright, expect
FIXTURES=Path(__file__).parent
OUT=Path('/tmp/browser/usdc-click-regression')
OUT.mkdir(parents=True,exist_ok=True)
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  for width,height in [(390,844),(1280,1800)]:
   context=await browser.new_context(viewport={'width':width,'height':height})
   page=await context.new_page()
   errors=[]; usdc=[]; stripe=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   async def rpc(route):
    body=unquote(route.request.post_data or '') + unquote(route.request.url)
    if 'usdc-deposit-nonce' in body:
     usdc.append('nonce')
     owner=re.search(r'T[1-9A-HJ-NP-Za-km-z]{25,40}',body).group(0)
     await route.fulfill(status=200,headers={'x-tss-serialized':'true'},content_type='application/json',body=(FIXTURES/'usdc-click-deposit.json').read_text().replace('TEST_DESTINATION',owner))
    elif 'stripe-onramp-history' in body:
     await route.fulfill(status=200,headers={'x-tss-serialized':'true'},content_type='application/json',body=(FIXTURES/'usdc-click-history.json').read_text())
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
    await expect(dialog.get_by_role('button',name='Get USDC address',exact=True)).to_be_visible()
    await expect(dialog.get_by_role('button',name='Step-by-step guides',exact=True)).to_be_visible()
    await expect(page.get_by_test_id('usdc-deposit-address')).to_have_count(0)
    await expect(dialog.get_by_role('button',name='Buy USDC with Stripe',exact=True)).to_be_visible()
    await expect(dialog.get_by_role('button',name='Buy USDC with Stripe',exact=True)).to_be_in_viewport(ratio=1)
    assert usdc==[],usdc
    await page.screenshot(path=str(OUT/f'{width}_collapsed.png'))
    print(f'{width}: collapsed, no USDC calls')
    await dialog.get_by_role('button',name='Get USDC address',exact=True).click()
    await expect(page.get_by_test_id('usdc-deposit-address')).to_have_text('0x'+'a'*40)
    assert usdc==['nonce'],usdc
    print(f'{width}: tap displays verified fixture address (no registration)')
    await dialog.get_by_role('button',name='Close',exact=True).click()
    await page.get_by_role('button',name='Top up',exact=True).filter(visible=True).first.click()
    await expect(dialog.get_by_role('button',name='Get USDC address',exact=True)).to_be_visible()
    await expect(page.get_by_test_id('usdc-deposit-pending')).to_have_count(0)
    assert usdc==['nonce'],usdc
    print(f'{width}: reopen collapsed without another lookup')
    await dialog.get_by_role('button',name='Get USDC address',exact=True).click()
    await expect(page.get_by_test_id('usdc-deposit-address')).to_have_text('0x'+'a'*40)
    assert usdc==['nonce'],usdc
    print(f'{width}: saved address also waits for a tap, then reuses memory')
    assert errors==[],errors
   except Exception:
    print(await page.locator('body').aria_snapshot())
    await page.screenshot(path=str(OUT/'failure.png'))
    raise
   await page.unroute_all(behavior='wait')
   await context.close()
  await browser.close()
asyncio.run(main())
