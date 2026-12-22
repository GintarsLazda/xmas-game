import os; os.makedirs('test/screens', exist_ok=True)
import asyncio, re
from playwright.async_api import async_playwright
BASE='http://127.0.0.1:8080/index.html'
PS='ps=127.0.0.1:9000'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--no-proxy-server','--use-fake-ui-for-media-stream'])
        errs=[]
        def ctx_page():
            return b.new_context(locale='lv-LV', viewport={'width':1280,'height':720})
        hc=await ctx_page(); host=await hc.new_page()
        host.on('pageerror', lambda e: errs.append('HOST '+str(e)))
        # a phone opening the plain address sees only the "scan QR" page, no questions
        lc=await b.new_context(locale='lv-LV', viewport={'width':390,'height':800}); lp=await lc.new_page()
        await lp.goto(BASE+'?'+PS); await lp.wait_for_selector('text=noskenē QR kodu')
        txt=await lp.inner_text('body'); assert 'Bluķi' not in txt and 'Iestatījumi' not in txt, txt
        await lp.screenshot(path='test/screens/p_landing.png')
        # instruction page: linked from the landing page, all sections, no answers
        await lp.click('text=📖 Instrukcija'); await lp.wait_for_selector('h1:has-text("Instrukcija")')
        n = await lp.locator('.help section').count(); assert n == 12, n
        txt=await lp.inner_text('body'); assert 'Bluķi' not in txt, 'help must not show answers'
        await lp.screenshot(path='test/screens/p_help.png'); await lc.close()
        print('help page OK, sections', n)
        print('plain address on phone: landing page only')
        await host.goto(BASE+'?host&'+PS)
        await host.wait_for_selector('text=Gaida komandas', timeout=15000)
        pid = await host.evaluate("JSON.parse(localStorage.getItem('xmasHost_v1')).peerId")
        key = await host.evaluate("JSON.parse(localStorage.getItem('xmasHost_v1')).key")
        body = await host.inner_text('body')
        assert 'Nerādi šo kodu' not in body, 'remote QR should be hidden by default'
        assert 'Komandām: noskenējiet šo QR kodu' in body, 'team QR should be on the settings page'
        await host.wait_for_selector('text=Gaida komandas', timeout=20000)   # status refresh re-renders the team list
        assert 'null' not in await host.inner_text('#teamsPanel'), 'team list must not show "null"'
        # victory song: a local audio file (stays in the browser) and a start time
        song = os.environ.get('TEST_SONG')
        if song:
            await host.set_input_files('input[accept="audio/*"]', song)
            await host.wait_for_selector('#songStart', timeout=5000)
            await host.fill('#songStart', '0:02'); await host.keyboard.press('Tab')
            print('song set, start =', await host.evaluate("JSON.parse(localStorage.getItem('xmasHost_v1')).songStart"))
        # answer timer: short time for the test (default 10 s)
        await host.fill('label:has-text("Laiks atbildei") input', '2'); await host.keyboard.press('Tab')
        assert await host.evaluate("JSON.parse(localStorage.getItem('xmasHost_v1')).answerTime") == 2
        # secret double questions: checkbox shows the count field (default 1)
        await host.check('label:has-text("Slepenie dubultie") input')
        await host.wait_for_selector('label:has-text("Cik:") input', timeout=3000)
        await host.fill('label:has-text("Cik:") input', '99')
        await host.wait_for_selector('.err:has-text("Ne vairāk kā 3")', timeout=3000)
        await host.fill('label:has-text("Cik:") input', '1'); await host.keyboard.press('Tab')
        await host.screenshot(path='test/screens/s_setup.png', full_page=False)
        await host.click('text=▶ Uz spēli >> nth=0')
        await host.wait_for_selector('.joinbox')
        await host.screenshot(path='test/screens/s_join.png')
        players=[]
        for i in range(2):
            c=await b.new_context(locale='lv-LV', viewport={'width':390,'height':800}, is_mobile=True, has_touch=True)
            pg=await c.new_page(); pg.on('pageerror', lambda e,i=i: errs.append(f'P{i} '+str(e)))
            await pg.goto(f'{BASE}?join={pid}&{PS}')
            await pg.wait_for_selector('.joinform input', timeout=20000)
            if i == 1:  # duplicate name is rejected
                await pg.fill('.joinform input', 'rūķi')
                await pg.click('text=Gatavi!')
                await pg.wait_for_selector('text=Šāds nosaukums jau ir', timeout=10000)
                print('duplicate name rejected')
            await pg.fill('.joinform input', ['Rūķi', 'Brieži'][i])
            await pg.click('text=Gatavi!')
            await pg.wait_for_selector('text=Jūs esat pieteikušies', timeout=10000)
            await pg.screenshot(path=f'test/screens/p{i}_waiting.png')
            players.append(pg)
        rc=await b.new_context(locale='lv-LV', viewport={'width':390,'height':800}); rm=await rc.new_page()
        rm.on('pageerror', lambda e: errs.append('RM '+str(e)))
        await rm.goto(f'{BASE}?join={pid}&k={key}&{PS}')
        await rm.wait_for_selector('.rgrid', timeout=20000)
        await host.wait_for_function("document.body.innerText.includes('✅ Rūķi') && document.body.innerText.includes('✅ Brieži') && document.body.innerText.includes('gatavi, gaida')", timeout=10000)
        await host.screenshot(path='test/screens/s_join2.png')
        # button test before the game: phones show a button, each press lights 🔔 on the TV
        await host.click('text=🔔 Pārbaudīt pogas')
        for pg in players:
            await pg.wait_for_selector('text=nospiediet pogu', timeout=5000)
            await pg.dispatch_event('.buzz','pointerdown')
            await pg.wait_for_selector('text=Poga strādā', timeout=5000)
        await host.wait_for_selector('text=Nospiedušas: 2/2', timeout=5000)
        await host.screenshot(path='test/screens/s_btntest.png'); await players[0].screenshot(path='test/screens/p_btntest.png')
        print('button test OK')
        await host.click('text=Aiziet!')
        # random draw: countdown on TV and phones, then the winner picks first
        await host.wait_for_selector('.draw .count', timeout=5000)
        await players[0].wait_for_selector('.count', timeout=5000)
        await host.screenshot(path='test/screens/s_draw_count.png')
        await players[0].screenshot(path='test/screens/p_draw_count.png')
        await host.wait_for_selector('.drawwin', timeout=9000)
        winner = await host.inner_text('.drawwin .wname'); print('draw winner:', winner)
        for pg in players: await pg.wait_for_selector('.drawwin', timeout=5000)
        await asyncio.sleep(1)
        await host.screenshot(path='test/screens/s_draw_win.png')
        for i,pg in enumerate(players): await pg.screenshot(path=f'test/screens/p{i}_draw_win.png')
        hs = await host.evaluate("JSON.parse(localStorage.getItem('xmasHost_v1'))")
        assert hs['teams'][hs['chooser']]['name'] == winner and hs['drawn'], hs
        await host.keyboard.press('Enter')
        for pg in players: await pg.wait_for_selector('.buzz', timeout=10000)
        assert await host.query_selector('.draw') is None
        await host.screenshot(path='test/screens/s_board.png')
        await players[0].screenshot(path='test/screens/p_idle.png')
        # Q1: draw winner answers first without buzzing (draw prize); then Brieži always end up correct
        w = ['Rūķi','Brieži'].index(winner)
        await host.click('.cell >> nth=0')
        await players[w].wait_for_selector('.buzz.win', timeout=5000)
        assert 'Izlozes balva' in await players[w].inner_text('.msg') and await players[w].inner_text('.buzz') == '🎤'
        await players[w].dispatch_event('.buzz','pointerdown')       # pressing own locked button changes nothing
        await asyncio.sleep(0.3)
        assert await host.locator('.order span').count() == 0
        assert 'izlozes balva' in await players[1-w].inner_text('.msg')
        await players[1-w].dispatch_event('.buzz','pointerdown')   # ignored: only the winner answers
        await asyncio.sleep(0.3)
        assert await players[1-w].query_selector('.buzz.win') is None
        await players[w].screenshot(path='test/screens/p_bonus.png')
        await host.screenshot(path='test/screens/s_bonus.png')
        txt=await host.inner_text('.qstatus'); print('Q1 status:',txt)
        # answer timer counts down on the TV, the answering phone and the presenter; then "⏰ Laiks!" (no automatic ✗)
        await host.wait_for_selector('.atimer', timeout=3000)
        await players[w].wait_for_selector('.atimer', timeout=3000)
        await rm.wait_for_selector('.atimer', timeout=3000)
        await host.wait_for_selector('.atimer.up:has-text("Laiks!")', timeout=5000)
        await players[w].wait_for_selector('.atimer.up', timeout=3000)
        await host.screenshot(path='test/screens/s_timeup.png'); await players[w].screenshot(path='test/screens/p_timeup.png')
        assert await host.locator('.ctrls .ok:not([disabled])').count() == 1, 'still answering after time is up'
        print('answer timer OK')
        if w == 0:
            # wrong -> reopens for team 2
            await rm.click('text=✗ Nepareizi')
            await players[1].wait_for_selector('.buzz.go', timeout=5000)
            b0 = await players[0].inner_text('.buzz'); print('P1 after wrong:', b0)
            await players[1].dispatch_event('.buzz','pointerdown')
            await players[1].wait_for_selector('.buzz.win', timeout=5000)
        await rm.click('text=✓ Pareizi')
        # undo: a mistaken ✓ is taken back (points and draw prize restored, the team answers again), then ✓ again
        await host.wait_for_selector('text=Uz tabulu →')
        before = await host.evaluate("JSON.parse(localStorage.getItem('xmasHost_v1'))")
        await rm.click('text=↶ Atsaukt')
        await host.wait_for_selector('.ctrls .ok:not([disabled])', timeout=5000)
        after = await host.evaluate("JSON.parse(localStorage.getItem('xmasHost_v1'))")
        assert sum(after['scores']) < sum(before['scores']) and not after['used'], (before, after)
        assert after.get('firstAnswer') == (before.get('firstAnswer') or after.get('firstAnswer'))
        print('undo OK', before['scores'], '->', after['scores'])
        await rm.click('text=✓ Pareizi')
        hs = await host.evaluate("JSON.parse(localStorage.getItem('xmasHost_v1'))")
        assert not hs.get('firstAnswer'), hs
        await host.wait_for_selector('text=Uz tabulu →')
        await host.screenshot(path='test/screens/s_reveal.png')
        await host.click('text=Uz tabulu →')
        scores = await host.eval_on_selector_all('.team .s','e=>e.map(x=>x.textContent)')
        print('scores', scores)
        chooser = await host.inner_text('.team.chooser .n'); print('chooser', chooser)
        p1msg = await players[1].inner_text('.msg'); print('P2 msg:', p1msg)
        # Q2 from remote (normal buzzers again): team 2 presses early (penalty), team 1 wins; both wrong -> auto reveal
        await rm.click('.rgrid button >> nth=1')
        await asyncio.sleep(0.3)
        await players[1].dispatch_event('.buzz','pointerdown')  # early
        await players[1].screenshot(path='test/screens/p_early.png')
        await players[0].wait_for_selector('.buzz.go', timeout=6000)
        await players[0].screenshot(path='test/screens/p_go.png')
        await host.screenshot(path='test/screens/s_open.png')
        await players[1].dispatch_event('.buzz','pointerdown')  # within penalty -> ignored
        await asyncio.sleep(0.1)
        await players[0].dispatch_event('.buzz','pointerdown'); await players[0].wait_for_selector('.buzz.win')
        assert 'Atbild: Rūķi' in await host.inner_text('.qstatus')
        await players[0].screenshot(path='test/screens/p_win.png')
        await host.screenshot(path='test/screens/s_answering.png')
        await rm.screenshot(path='test/screens/r_answering.png')
        await rm.click('text=✗ Nepareizi')
        await players[1].wait_for_selector('.buzz.go')
        await players[1].dispatch_event('.buzz','pointerdown'); await players[1].wait_for_selector('.buzz.win')
        await rm.click('text=✗ Nepareizi')
        await host.wait_for_selector('.qanswer', timeout=5000)
        print('auto reveal:', await host.inner_text('.qanswer'))
        await rm.click('text=Uz tabulu →')
        await asyncio.sleep(0.5)
        scores = await host.eval_on_selector_all('.team .s','e=>e.map(x=>x.textContent)')
        print('scores2', scores, 'used cells', await host.eval_on_selector_all('.cell.used','e=>e.length'))
        # cancel after a wrong answer gives the points back and keeps the question playable
        used_before = await host.eval_on_selector_all('.cell.used','e=>e.length')
        await host.click('.cell:not(.used) >> nth=0')
        await host.keyboard.press('Space'); await players[0].wait_for_selector('.buzz.go')
        await players[0].dispatch_event('.buzz','pointerdown'); await players[0].wait_for_selector('.buzz.win')
        # buzz order: the first sees their time, the second the gap (+x,xx s) on the TV, host window and their phone
        await players[1].dispatch_event('.buzz','pointerdown')
        await host.wait_for_selector('.order span:has-text("2. Brieži +")', timeout=3000)
        import re
        order = await host.inner_text('.order'); print('buzz order:', order.replace('\n', ' | '))
        assert re.search(r'1\. Rūķi \d,\d\d s', order) and re.search(r'2\. Brieži \+\d,\d\d s', order), order
        await players[1].wait_for_selector('.msg:has-text("jūs: +")', timeout=3000)
        await rm.wait_for_selector('text=2. Brieži +', timeout=3000)
        await host.screenshot(path='test/screens/s_order.png'); await players[1].screenshot(path='test/screens/p_order.png'); await rm.screenshot(path='test/screens/r_order.png')
        print('buzz order OK')
        await rm.click('text=✗ Nepareizi'); await asyncio.sleep(0.4)
        assert await host.eval_on_selector_all('.team .s','e=>e.map(x=>x.textContent)') != scores, 'penalty applied'
        await rm.click('text=Atcelt jautājumu'); await asyncio.sleep(0.5)
        assert await host.eval_on_selector_all('.team .s','e=>e.map(x=>x.textContent)') == scores, 'cancel refunds'
        assert await host.eval_on_selector_all('.cell.used','e=>e.length') == used_before
        print('cancel refund OK')
        # secret double: only the host phone sees 💣 beforehand; TV shows the bomb splash (phones don't), then ×2 points
        hs = await host.evaluate("JSON.parse(localStorage.getItem('xmasHost_v1'))")
        assert len(hs['doubles']) == 1, hs['doubles']
        last = f"{len(hs['cats'])-1}-{len(hs['cats'][-1]['qs'])-1}"
        # put it on the last question (the flow above never opens it), then re-send the state
        await host.evaluate("k => import('./js/host/state.js').then(m => { m.H.doubles = [k]; return import('./js/host/network.js'); }).then(n => n.broadcast())", last)
        await rm.wait_for_selector('.rgrid button.dbl', timeout=5000)
        assert await rm.locator('.rgrid button.dbl').count() == 1
        assert '💣' not in await host.inner_text('.board'), 'TV must not show where the double is'
        await rm.click('.rgrid button.dbl')
        await host.wait_for_selector('.dsplash:has-text("DUBULTAIS JAUTĀJUMS")', timeout=3000)
        await host.screenshot(path='test/screens/s_double_splash.png')
        for pg in players: assert 'DUBULTAIS' not in await pg.inner_text('body'), 'phones do not show the splash'
        await players[1].wait_for_selector('.buzz.go', timeout=8000)
        assert '×2' in await host.inner_text('.qmeta')
        before = await host.evaluate("JSON.parse(localStorage.getItem('xmasHost_v1')).scores")
        await players[1].dispatch_event('.buzz','pointerdown'); await players[1].wait_for_selector('.buzz.win')
        await rm.click('text=✓ Pareizi'); await asyncio.sleep(0.4)
        after = await host.evaluate("JSON.parse(localStorage.getItem('xmasHost_v1')).scores")
        val = hs['cats'][-1]['qs'][-1][0]
        assert after[1] - before[1] == 2 * val, (before, after, val)
        await rm.click('text=Uz tabulu →'); await asyncio.sleep(0.4)
        assert '💣' in await host.inner_text('.board'), 'played double shows a bomb'
        assert await host.eval_on_selector('.cell.used.dbl', 'e => getComputedStyle(e).color') != 'rgba(0, 0, 0, 0)', 'bomb must be visible'
        print('double question OK', before, '->', after)
        # final results: from the host phone; reveal last -> first, then champion + song
        rm.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await rm.click('text=🏆 Rādīt rezultātus')
        await host.wait_for_selector('.fin', timeout=5000)
        # straight to the single drumroll, no places revealed before the champion
        assert await host.query_selector('.fin .drum') is not None, 'drumroll right away'
        assert await host.query_selector('.finrow') is None, 'no places before the champion'
        await host.screenshot(path='test/screens/s_fin_drum.png')
        await host.wait_for_selector('.fin .wname', timeout=6000)
        await players[0].wait_for_selector('text=2. vieta', timeout=5000)
        assert await host.locator('.finrow').count() == 1   # other places under the champion
        await players[0].screenshot(path='test/screens/p0_fin_place.png')
        champ = await host.inner_text('.fin .wname'); print('champion:', champ)
        assert champ == 'Brieži', champ
        await players[1].wait_for_selector('text=Jūs esat čempioni', timeout=5000)
        if song:
            await rm.wait_for_selector('text=⏸ Mūzika', timeout=8000); print('victory song playing')
        await asyncio.sleep(1.5)
        await host.screenshot(path='test/screens/s_fin_champ.png')
        await players[1].screenshot(path='test/screens/p1_fin_champ.png')
        await rm.screenshot(path='test/screens/r_fin.png')
        # awards: ~7 s after the champion, one by one with a one-sentence explanation; host window lists them; phones show their own
        await host.wait_for_selector('.award', timeout=12000)
        assert await host.locator('.award').count() == 1, 'awards appear one by one'
        await host.screenshot(path='test/screens/s_award1.png')
        await rm.wait_for_function("() => { const m = document.body.innerText.match(/Apbalvojumi (\\d+)\\/(\\d+)/); return m && m[1] === m[2]; }", timeout=40000)
        n_aw = await host.locator('.award').count(); print('awards:', [x.replace('\n', ' / ') for x in await host.eval_on_selector_all('.award', 'e=>e.map(x=>x.innerText)')])
        assert n_aw >= 2 and await host.locator('.award .adesc').count() == n_aw
        got = [await pg.locator('.myawards').count() for pg in players]
        assert any(got), 'a phone shows its awards'
        await host.screenshot(path='test/screens/s_awards.png'); await players[got.index(1)].screenshot(path='test/screens/p_awards.png'); await rm.screenshot(path='test/screens/r_awards.png')
        print('awards OK')
        await host.keyboard.press('Escape')
        await asyncio.sleep(0.5)
        assert await host.query_selector('.fin') is None
        print('final results OK')
        # reconnect test: reload host page, players should come back
        await host.reload()
        await host.wait_for_selector('text=Turpināt iepriekšējo spēli', timeout=10000)
        await host.screenshot(path='test/screens/s_resume.png')
        await host.click('text=Turpināt iepriekšējo spēli')
        await host.wait_for_selector('text=Komandas tiešsaistē: 2/2', timeout=40000)
        print('reconnect after host reload OK')
        # settings page re-draws the team list when phones join; must show real rows
        setup_txt = await host.inner_text('body')
        assert '[object' not in setup_txt, 'team list rendered as text'
        assert await host.eval_on_selector_all('#teamsPanel .teamrow input[maxlength]', 'e=>e.map(x=>x.value)') == ['Rūķi','Brieži']
        await host.screenshot(path='test/screens/s_setup_teams.png')
        print('settings team list OK')
        # look: 4 themes in Settings; the pick goes to the TV, phones and the host phone
        assert await host.eval_on_selector('html', 'e=>e.dataset.theme') == 'neon'
        # Christmas edition is offered only until 7 Jan 2027 (inclusive)
        import datetime
        xmas_on = datetime.date.today() <= datetime.date(2027, 1, 7)
        assert await host.locator('.theme-opt').count() == (4 if xmas_on else 3)
        pick = 'xmas' if xmas_on else 'studio'
        await host.click(f'.theme-opt[data-theme={pick}]')
        assert await host.eval_on_selector('html', 'e=>e.dataset.theme') == pick
        assert (await host.query_selector('#snow') is not None) == xmas_on
        await players[1].wait_for_function(f"document.documentElement.dataset.theme==='{pick}'", timeout=5000)
        await rm.wait_for_function(f"document.documentElement.dataset.theme==='{pick}'", timeout=5000)
        await host.screenshot(path='test/screens/s_theme_xmas_setup.png')
        print('themes OK')
        # languages: each device has its own (LV / EN / RU); questions are not translated
        await players[1].click('.langsw >> text=EN')
        await players[1].wait_for_selector('text=Change name', timeout=5000)
        assert await host.locator('text=Iestatījumi').count() + await host.locator('text=Noteikumi').count() > 0, 'host must stay Latvian'
        await host.click('.langsw >> text=RU')
        await host.wait_for_selector('text=Правила', timeout=5000)
        assert await players[1].locator('text=Change name').count() == 1, 'phone keeps its own language'
        await host.screenshot(path='test/screens/s_lang_ru.png'); await players[1].screenshot(path='test/screens/p1_lang_en.png')
        await host.click('.langsw >> text=LV'); await host.wait_for_selector('text=Noteikumi', timeout=5000)
        await players[1].click('.langsw >> text=LV'); await players[1].wait_for_selector('text=Mainīt nosaukumu', timeout=5000)
        print('languages OK')
        # max 5 questions per category: the 6th shows an error and is not added
        box = host.locator('.catbox').first
        assert await box.locator('.qrow').count() == 5
        await box.locator('text=+ Jautājums').click()
        await box.locator('.err:has-text("ne vairāk kā 5")').wait_for(timeout=3000)
        assert await box.locator('.qrow').count() == 5
        await box.screenshot(path='test/screens/s_max_questions.png')
        print('max questions OK')
        # phone reload: comes back as the same team without typing the name again
        await players[0].reload()
        await host.wait_for_selector('text=Komandas tiešsaistē: 2/2', timeout=40000)
        print('teams after phone reload:', await host.evaluate("JSON.parse(localStorage.getItem('xmasHost_v1')).teams.map(t=>t.name)"))
        await rm.screenshot(path='test/screens/r_board.png')
        # new game with the same teams: scores and questions reset, teams stay
        await host.click('text=↺ Jauna spēle')
        await host.click('text=tās pašas komandas')
        hs = await host.evaluate("JSON.parse(localStorage.getItem('xmasHost_v1'))")
        assert hs['scores'] == [0,0] and hs['used'] == {} and [x['name'] for x in hs['teams']] == ['Rūķi','Brieži'] and not hs['drawn'], hs
        # a fresh open has no "continue?" prompt
        await host.reload(); await host.wait_for_selector('#teamsPanel')
        assert await host.query_selector('text=Turpināt iepriekšējo spēli') is None
        print('new game reset OK')
        # tie for 1st place: tie-break question only for the tied teams; nobody right -> next question; right -> champion
        await host.wait_for_selector('text=Komandas tiešsaistē: 2/2', timeout=40000)
        for i in range(2):
            await host.fill(f'#teamsPanel .teamrow input[type=number] >> nth={i}', '500')
        # pre-start checks: a question without an answer -> dialog lists it; "← Labot" goes back to Settings
        ans = host.locator('.catbox .ans').first
        old = await ans.input_value()
        await ans.fill('')
        assert 'invalid' in (await ans.get_attribute('class')), 'missing answer must be red'
        await host.click('text=▶ Uz spēli >> nth=0')
        await host.wait_for_selector('.ask .checks li:has-text("nav atbildes")', timeout=3000)
        assert await host.locator('text=Sākt tik un tā →').count() == 1
        await host.screenshot(path='test/screens/s_preflight.png')
        await host.click('text=← Labot')
        await host.locator('.catbox .ans').first.fill(old)
        assert await host.locator('.ask .checks').count() == 0
        # questions were edited -> reminder to save them to a file (on the page and in the checks); start anyway
        assert await host.locator('#qDirty .warn').count() == 1
        await host.click('text=▶ Uz spēli >> nth=0')
        await host.wait_for_selector('.ask .checks li:has-text("nav saglabāti failā")', timeout=3000)
        await host.click('text=Sākt tik un tā →')
        print('preflight OK')
        await host.wait_for_selector('.drawwin', timeout=12000)
        await host.keyboard.press('Enter')
        await rm.wait_for_selector('text=🏆 Rādīt rezultātus', timeout=10000)
        await rm.click('text=🏆 Rādīt rezultātus')
        await host.wait_for_selector('text=⚔️ Neizšķirts!', timeout=5000)
        await players[0].wait_for_selector('text=Izšķirošais jautājums 1/3', timeout=5000)
        await host.screenshot(path='test/screens/s_tie_intro.png')
        await players[0].screenshot(path='test/screens/p_tie_intro.png')
        await host.keyboard.press('Enter')
        await host.wait_for_selector('text=Izšķirošais jautājums 1/3', timeout=5000)
        await players[1].wait_for_selector('.buzz.go', timeout=8000)
        await players[1].dispatch_event('.buzz','pointerdown'); await players[1].wait_for_selector('.buzz.win')
        await rm.click('text=✗ Nepareizi')
        await players[0].wait_for_selector('.buzz.go', timeout=5000)
        await players[0].dispatch_event('.buzz','pointerdown'); await players[0].wait_for_selector('.buzz.win')
        await rm.click('text=✗ Nepareizi')
        await rm.wait_for_selector('text=Tālāk →', timeout=5000)
        hs = await host.evaluate("JSON.parse(localStorage.getItem('xmasHost_v1'))")
        assert hs['scores'] == [500,500], hs['scores']   # tie-break does not change points
        await rm.click('text=Tālāk →')
        await host.wait_for_selector('text=Izšķirošais jautājums 2/3', timeout=5000)
        await rm.click('text=Sākt jautājumu →')
        await players[0].wait_for_selector('.buzz.go', timeout=8000)
        await players[0].dispatch_event('.buzz','pointerdown'); await players[0].wait_for_selector('.buzz.win')
        await rm.click('text=✓ Pareizi')
        await host.wait_for_selector('text=🏆 Rūķi uzvar!', timeout=5000)
        await host.screenshot(path='test/screens/s_tie_win.png')
        await rm.click('text=Tālāk →')
        await host.wait_for_selector('.fin .wname', timeout=8000)
        champ = await host.eval_on_selector_all('.fin .wname', 'e=>e.map(x=>x.textContent)'); print('tie-break champion:', champ)
        assert champ == ['Rūķi'], champ
        await players[1].wait_for_selector('text=2. vieta', timeout=5000)
        await host.screenshot(path='test/screens/s_tie_champ.png')
        print('tie-break OK')
        print('ERRORS', errs)
        await b.close()
asyncio.run(main())
