# Run from a clean checkout with Python Playwright and Perl.
import os, subprocess, atexit, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
mode = os.getenv('SERVER','perl')
port = {'perl':'15180','pwsh':'15181','file':'15182'}[mode]
if mode != 'file':
    cmd = ['perl','study-site/serve.pl'] if mode == 'perl' else ['pwsh','-NoProfile','-File','study-site/serve.ps1']
    srv = subprocess.Popen(cmd, cwd=root,env={**os.environ,'STUDY_SYNC_TEST_PORT':port,'STUDY_SYNC_LAUNCH':'0'}, stdout=subprocess.PIPE)
    atexit.register(srv.terminate)
    assert b'running' in srv.stdout.readline()
pw = sync_playwright().start()
b = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--no-proxy-server'])
shots = tempfile.TemporaryDirectory()
p=b.new_page(viewport={'width':1360,'height':900})
p.set_default_timeout(6500)
errors=[]
p.on("pageerror",lambda e:errors.append(str(e)))
p.route('https://**', lambda r:r.abort())
p.goto((root/'Study Sync Portable.html').as_uri() if mode=='file' else 'http://localhost:'+port)
def shot(name):
 p.wait_for_timeout(200)
 p.screenshot(path=os.getenv('SHOTS',shots.name)+'/'+name+'.png')
shot('start')
p.click('#lookAround')
p.click("#tourEnd")
shot('dash')
p.click('.rhShortcut')
assert p.locator('.rhOptions button').count()==4
p.keyboard.press('Escape')
def click(text):
 p.get_by_role('button',name=text,exact=True).first.click()
def viewport(w):
 p.set_viewport_size({'width':w,'height':840})
def checkwidth():
 p.wait_for_timeout(60)
 delta=p.evaluate("document.documentElement.scrollWidth-innerWidth")
 if delta>1:print("OVERFLOW",p.evaluate("[page,innerWidth]"),delta)
 assert delta<=1
viewport(375)
p.evaluate("data.items.s1.repeat=7")
p.evaluate("show('home')")

shot('phone')
click('Plan my time')
p.fill('#blockModal input','10')
assert 'partial' in p.inner_text('#blockModal')
shot('plan')
click('Start')
shot('work')
p.click('#blockToggle')
assert p.inner_text('#blockToggle')=='Resume'
p.reload()
p.wait_for_selector('#blockToggle')
assert p.inner_text('#blockToggle')=='Resume'
p.click('#blockToggle')
click('Finish')
click('Keep working later')
assert p.is_hidden('#blockStrip')
p.evaluate("data.items.s1.repeat=7; show('home')")
p.locator('.spotlight button').last.click()
assert p.evaluate('!!data.items.s1.nextId')
p.click('#toast button')
assert p.evaluate('!data.items.s1.done && !data.items.s1.nextId')
p.evaluate("openStudy('cards','item:s1')")
p.click('#bulkDeck summary')
p.fill('#deckLines','bad')
p.click('#pasteDeck')
assert 'line 1' in p.inner_text('#deckNote')
p.fill('#deckLines','Hello:World\nFirst\tSecond\nHello:World')
p.click('#pasteDeck')
p.wait_for_selector('#result .card')
assert p.evaluate('data.saved[0].data.cards.length===2 && data.saved[0].itemId==="s1"')
p.fill('.recallLine','Earth')
p.press('.recallLine','Enter')
assert 'Earth' in p.inner_text('#result')
p.locator('.rates button').nth(2).click()
assert 'First' in p.inner_text('#result')
p.evaluate("data.courses.b.grades=[{weight:40,score:88},{weight:40,score:92}];show('progress')")
assert '90.00%' in p.inner_text('#trialSummary')
p.fill('#trialScore','100')
assert '92.00%' in p.inner_text('#trialSummary')
p.locator('#gradeRowsBox input').nth(1).fill('70')
assert p.is_hidden('#gradePreview')
for w in [360,390,768,1024,1440]:
 viewport(w)
 for pg in ['home','calendar','todo','library','study','progress','plan','classes','settings']:
  p.evaluate("pg=>{picked=null;atTools=true;show(pg)}",pg)
  checkwidth()
  if w==360 and pg=='study':shot('study')
p.evaluate("data.look={...data.look,mode:'dark'};show('home');document.documentElement.dataset.mode='dark'")
shot('dark')
p.evaluate("openSettings('data')")
with p.expect_download() as dl:p.click('#calendarCopy')
ics=dl.value.path().read_bytes()
assert ics.count(b'BEGIN:VEVENT')==2 and b'Due: Chapter' in ics and ics.endswith(b'END:VCALENDAR\r\n')
assert p.evaluate(r"""() => calendarText([{...data.items.s1,title:'é'.repeat(100)+';a,b'}]).split('\r\n').every(l=>new TextEncoder().encode(l).length<=75)""")
p.evaluate("show('home')")
click('Plan my time')
click('Start')
p.evaluate("data.block.end=Date.now()-1")
p.wait_for_function("document.querySelector('#blockClock').textContent.includes('up')")
click('Finish')
click('Task complete')
assert p.evaluate("data.blocks.at(-1).minutes > 0")
p.click('#navHome')
click('My week')
assert p.is_visible('.rhChart')
shot('week')
assert p.locator('.rhForecast button').count()==7
p.click('#reviewHub .rhHeader button')
p.click('#navStudy')
p.locator('#tools').get_by_text('Hello',exact=True).first.click()
click('Share deck')
with p.expect_download() as share:click('Download deck')
import json
deck = json.loads(share.value.path().read_text())
assert set(deck)=={'format','name','cards'} and set(deck['cards'][0])=={'front','back'}
p.click('#navStudy')
p.set_input_files('#packFile',dict(name='test.json',mimeType='application/json',buffer=b'{}'))
p.wait_for_selector('#reviewHub[open]')
assert 'Could not' in p.inner_text('#reviewHub')
p.press('body','Escape')
p.set_input_files('#packFile',dict(name='test.json',mimeType='application/json',buffer=json.dumps(deck).encode()))
click('Save a copy')
assert p.evaluate('data.saved[0].data.cards[0].next===0')
p.locator('#result .rhDeck .main').click()
shot('quiz')
for k in range(2):
 prompt=p.locator('#reviewHub h2').last.inner_text()
 back=next(c['back'] for c in deck['cards'] if c['front']==prompt)
 for x in p.locator('.rhOptions button').all():
  if (x.inner_text()==back)==bool(k):
   x.click()
   break
 click('See results' if k else 'Next question')
assert '1 of 2 correct' in p.inner_text('#reviewHub')
click('Retry missed')
assert '1 of 1' in p.text_content('#reviewHub')
assert not errors,errors
print("All checks passed")
b.close();pw.stop()
