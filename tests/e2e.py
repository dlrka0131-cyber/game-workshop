# 기획서 제출 > 보완 > 승인 > 게임 등록 > 수정 요청 > v2 를 실제 화면에서 끝까지 시험합니다.
# 먼저 서버(8796)를 켜고: python tests/e2e.py [emu]
import sys, os, re, time
from playwright.sync_api import sync_playwright, expect
EMU = 'emu' in sys.argv; Q = '?emu=1' if EMU else ''
BASE = 'http://127.0.0.1:8796/'; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOT = os.environ.get('SHOTS', os.path.join(ROOT, 'tests', 'shots')); os.makedirs(SHOT, exist_ok=True)
class L(list):
    def append(self, x): super().append(x); print('  콘솔:', x[:300], flush=True)
errs = L()
def step(s): print('OK', s, flush=True)
with sync_playwright() as w:
    b = w.chromium.launch(); ctx = b.new_context(viewport={'width':1366,'height':900}, accept_downloads=True)
    T = ctx.new_page(); s = ctx.new_page()
    for n, p in (('선생님', T), ('학생', s)):
        p.on('pageerror', lambda e, n=n: errs.append(f'{n}: {e}')); p.on('console', lambda m, n=n: m.type == 'error' and errs.append(f'{n}: {m.text}'))
    n = [0]
    def shot(p, name): n[0] += 1; p.wait_for_timeout(350); p.screenshot(path=f'{SHOT}/{n[0]:02d}-{name}.png', full_page=True)
    T.goto(BASE + 'teacher.html' + Q); T.locator('.login .btn').click(); expect(T.locator('.top')).to_be_visible()
    if not EMU: T.click('#seed'); expect(T.locator('.qlist button')).to_have_count(2); shot(T, '선생님-검수대-처음')
    # 반과 계정
    T.click('text=학생 >> nth=0') if False else T.locator('.top nav a', has_text='학생').click()
    T.fill('#cn', '시험반'); T.click('#nc .btn'); expect(T.locator('h2', has_text='시험반')).to_be_visible()
    T.fill('#cnt', '2'); T.fill('#nk', '붕붕, 콩콩'); T.click('#ns .btn'); expect(T.locator('main table tr')).to_have_count(2)
    pins = T.locator('main table td:nth-child(3)').all_inner_texts(); shot(T, '선생님-비밀번호'); T.click('#ok'); expect(T.locator('main table tr')).to_have_count(2); step('반과 학생 2명 만들기')
    # 비밀번호 다시 만들기: 옛 것은 막히고 새 것은 된다
    T.click('[data-r="2"]'); T.locator('dialog .btn[value=y]').click(); expect(T.locator('main table td:nth-child(3)')).to_have_count(1); new = T.locator('main table td:nth-child(3)').inner_text(); T.click('#ok'); expect(T.locator('main table tr')).to_have_count(2)
    k = ctx.new_page(); k.goto(BASE + Q); k.select_option('#cls', label='시험반'); k.fill('#num', '2'); k.fill('#pin', pins[1]); k.click('.login .btn'); expect(k.locator('[role=alert]')).to_contain_text('맞지 않아요')
    k.fill('#pin', new); k.click('.login .btn'); expect(k.locator('.side')).to_contain_text('2번 콩콩'); k.close(); step('비밀번호 다시 만들기')
    # 반 공통 비밀번호: 새로 만들 때, 이미 있는 반을 통일할 때
    T.fill('#cn', '통일반'); T.click('#nc .btn'); expect(T.locator('h2', has_text='통일반')).to_be_visible(); k = ctx.new_page()
    def common(num, pin): k.goto(BASE + Q); k.select_option('#cls', label='통일반'); k.fill('#num', num); k.fill('#pin', pin); k.click('.login .btn')
    T.fill('#cnt', '3'); T.fill('#cp', '123456'); T.click('#ns .btn'); expect(T.locator('.toast')).to_contain_text('너무 쉬운'); T.fill('#cp', '482915'); T.click('#ns .btn'); expect(T.locator('main h2', has_text='482915')).to_be_visible(timeout=15000); expect(T.locator('main table tr')).to_have_count(3); shot(T, '선생님-공통비밀번호'); T.click('#ok')
    for i in '13': common(i, '482915'); expect(k.locator('.side')).to_contain_text(i + '번'); k.click('text=나가기')
    common('2', '482915'); k.click('text=기획서 쓰기 시작'); k.fill('#f-title', '남는 글'); k.wait_for_timeout(1500); k.click('text=나가기')
    expect(T.locator('#same')).to_be_visible(); T.fill('#sp', '739206'); T.click('#same .btn'); shot(T, '선생님-통일'); T.locator('dialog .btn[value=y]').click(); expect(T.locator('main h2', has_text='739206')).to_be_visible(timeout=15000); T.click('#ok'); expect(T.locator('main table tr')).to_have_count(3)
    common('2', '482915'); expect(k.locator('[role=alert]')).to_contain_text('맞지 않아요'); k.fill('#pin', '739206'); k.click('.login .btn'); expect(k.locator('#f-title')).to_have_value('남는 글'); k.close(); T.locator('[data-c]', has_text='시험반').click(); step('반 공통 비밀번호, 통일 뒤에도 글은 그대로')
    # 학생 로그인
    s.goto(BASE + Q); s.select_option('#cls', label='시험반'); s.fill('#num', '1'); s.fill('#pin', '000000'); s.click('.login .btn'); expect(s.locator('[role=alert]')).to_contain_text('맞지 않아요')
    s.fill('#pin', pins[0]); shot(s, '학생-로그인'); s.click('.login .btn'); s.click('text=기획서 쓰기 시작'); expect(s.locator('#f-intro')).to_be_visible(); step('틀린 비밀번호 막고 로그인')
    # 막연한 말 막기
    nx = s.locator('[data-go="1"]'); s.fill('#f-title', '총게임'); s.fill('#f-intro', '총게임 만들어 주세요'); expect(nx).to_be_disabled(); expect(s.locator('.chk .no').first).to_be_visible(); shot(s, '학생-막연한말'); step('총게임 만들어 주세요 막음')
    s.fill('#f-title', '붕어빵 뒤집기')
    A = dict(intro='겨울 포장마차에서 붕어빵이 타기 전에 뒤집는 게임', win='40초 안에 노릇한 붕어빵 12개를 굽는다', lose='붕어빵 3개를 태우면 바로 끝난다', control='붕어빵을 마우스로 한 번 누르면 뒤집힌다')
    for k, v in A.items(): s.fill('#f-' + k, v); expect(nx).to_be_enabled(); nx.click()
    for k, v in dict(time=40, goal=12, lives=3, xname='타는 시간', x=4).items(): s.fill(f'[data-n={k}]', str(v))
    shot(s, '학생-숫자'); nx.click(); expect(nx).to_be_disabled()
    c = s.locator('canvas').bounding_box()
    def line(x1, y1, x2, y2): s.mouse.move(c['x']+x1, c['y']+y1); s.mouse.down(); s.mouse.move(c['x']+x2, c['y']+y2, steps=6); s.mouse.up()
    s.locator('canvas').scroll_into_view_if_needed(); c = s.locator('canvas').bounding_box()
    line(80, 60, 700, 60); line(700, 60, 700, 330); line(700, 330, 80, 330); line(80, 330, 80, 60); s.click('[aria-label=주황]'); s.click('text=굵게')
    for i in range(3): line(170+i*180, 180, 260+i*180, 180); line(170+i*180, 260, 260+i*180, 260)
    expect(nx).to_be_enabled(); shot(s, '학생-그림'); nx.click()
    s.fill('#f-harder', '시간이 갈수록 점점 빨리 타서 어려워진다'); expect(nx).to_be_disabled()
    s.fill('#f-harder', '20초가 지나면 붕어빵이 더 빨리 탄다'); nx.click(); s.fill('#f-scene', '다 구우면 손님이 좋아하는 모습이 나온다'); nx.click()
    # 새로고침해도 남는지
    s.wait_for_timeout(1300); s.reload(); s.wait_for_timeout(1500); shot(s, '새로고침'); expect(s.locator('.row')).to_have_count(8); shot(s, '학생-모아보기'); s.locator('[data-go="1"]').click(); s.locator('dialog .btn[value=y]').click()
    expect(s.locator('h2', has_text='선생님이 보고 있어요')).to_be_visible(); shot(s, '학생-검토중'); step('기획서 제출')
    # 선생님 검토 1
    T.locator('.top nav a', has_text='검수대').click(); T.locator('.qlist button', has_text='붕어빵').click(); expect(T.locator('#doc h1')).to_have_text('붕어빵 뒤집기')
    for i in range(6): expect(T.locator('#doc h3')).to_contain_text(f'{i+1}.'); T.keyboard.press('1')
    for i, why in ((7, '4초에서 몇 초로 빨라지는지 숫자로 적어 주세요.'), (8, '손님이 어떻게 움직이는지 보이게 적어 주세요.')):
        expect(T.locator('#doc h3')).to_contain_text(f'{i}.'); T.keyboard.press('2'); expect(T.locator('#why')).to_have_value(''); T.click('#fixok'); expect(T.locator('.toast')).to_be_visible(); T.fill('#why', why)
        if i == 7: shot(T, '선생님-보완이유')
        T.click('#fixok'); expect(T.locator('#why')).to_be_hidden() if i == 7 else expect(T.locator('#back')).to_be_visible()
    assert T.locator('#yes').count() == 0; expect(T.locator('#act')).to_contain_text('승인할 수 없어요'); shot(T, '선생님-도장완료')
    assert s.locator('.stamp.fix').count() == 0  # 돌려보내기 전에는 학생에게 안 보임
    T.click('#back'); step('보완 2개 돌려보내기, 승인 단추 없음')
    # 학생 보완
    expect(s.locator('.stamp.fix')).to_have_count(2); assert s.locator('main textarea').count() == 2; again = s.locator('#again'); expect(again).to_be_disabled(); shot(s, '학생-보완')
    s.fill('#f-harder', '20초가 지나면 4초가 아니라 3초 만에 타기 시작한다'); s.fill('#f-scene', '손님이 멋지게 좋아하는 모습이 나온다'); expect(again).to_be_disabled(); shot(s, '학생-보완-막힘')
    s.fill('#f-scene', '손님이 두 번 뛰면서 “하나 더 주세요!”라고 말한다'); again.click(); expect(s.locator('h2', has_text='보고 있어요')).to_be_visible(); step('같은 답과 막연한 말 막고 다시 제출')
    # 검토 2, 승인
    T.locator('.qlist button', has_text='붕어빵').click(); expect(T.locator('#doc')).to_contain_text('지난번 답'); expect(T.locator('#doc h3')).to_contain_text('7.'); shot(T, '선생님-두번째검토')
    T.keyboard.press('1'); expect(T.locator('#doc h3')).to_contain_text('8.'); T.keyboard.press('1'); T.click('#yes'); expect(s.locator('h2', has_text='승인됐어요')).to_be_visible(); step('모두 통과 후 승인')
    # 제작 v1
    def make(v, f):
        T.locator('.top nav a', has_text='제작').click(); T.locator('.row', has_text='붕어빵').locator('[data-s]').click(); expect(T.locator('.go')).to_be_visible()
        txt = T.locator('pre').text_content(); T.set_input_files('.file', os.path.join(ROOT, 'samples', f)); T.click('.try'); expect(T.frame_locator('.gframe').locator('#go')).to_be_visible()
        expect(T.locator('.go')).to_be_disabled(); [x.check() for x in T.locator('.ck').all()]; shot(T, f'선생님-제작-v{v}'); T.click('.go'); expect(T.locator('.go')).to_have_count(0); return txt
    s.locator('.side nav a', has_text='대기열').click(); expect(s.locator('#ql')).to_contain_text('붕어빵'); shot(s, '학생-대기열')
    t = make(1, '붕어빵-v1.html'); assert '40초 안에' in t and 'game-workshop:end' in t; step('v1 제작과 공개')
    # 플레이
    s.locator('.side nav a', has_text='게임 하기').click(); s.locator('.cards a', has_text='붕어빵').click(); g = s.frame_locator('.gframe'); g.locator('#go').click(); assert s.locator('text=수정 요청 쓰기').count() == 0
    s.wait_for_timeout(1500); shot(s, '학생-게임')
    t0 = time.time()
    while time.time() - t0 < 55 and s.locator('.dots .on').count() == 0:   # 져도 다시 하며 게임이 보내는 신호로 한 판을 센다
        if g.locator('#cover').is_visible(): g.locator('#go').click()
        s.wait_for_timeout(500)
    expect(s.locator('.dots .on')).to_have_count(1); step('게임 신호로 1판 기록')
    s.evaluate("location.hash='#/request/'+location.hash.split('/')[2]"); s.wait_for_timeout(500); assert '/game/' in s.url; step('3판 전에는 요청서를 열 수 없음')
    for i in (2, 3): expect(s.locator('#one')).to_be_enabled(timeout=40000); s.click('#one'); expect(s.locator('.toast')).to_contain_text(f'{i}판째')
    s.click('text=수정 요청 쓰기'); nx = s.locator('[data-go="1"]')
    s.fill('#f-what', '타는 시간을 바꾸고 싶다 그리고 배경도 바꾸고 싶다'); expect(nx).to_be_disabled(); shot(s, '학생-요청-한가지만')
    for k, v in dict(what='붕어빵이 타는 시간을 바꾸고 싶다', how='지금은 4초 만에 타는데 5초 만에 타게 한다', why='3판을 했는데 뒤집으러 가는 동안 모두 타 버렸다', side='쉬워져서 재료가 남을 것 같다', check='새 버전을 3판 해서 1판이나 2판만 이기면 알맞다').items(): s.fill('#f-' + k, v); nx.click()
    s.locator('[data-go="1"]').click(); s.locator('dialog .btn[value=y]').click(); expect(s.locator('#mine')).to_contain_text('보고 있어요'); assert s.locator('text=수정 요청 쓰기').count() == 0; shot(s, '학생-요청냄'); step('수정 요청 제출, 두 번째 요청 단추 없음')
    # 요청 검토
    T.locator('.top nav a', has_text='검수대').click(); T.locator('.qlist button[data-k=requests]').click()
    for k in '111': T.keyboard.press(k); T.wait_for_timeout(250)
    T.keyboard.press('2'); T.fill('#why', '재료가 남으면 게임이 어떻게 되는지 적어 주세요.'); T.click('#fixok'); expect(T.locator('#doc h3')).to_contain_text('5.'); shot(T, '선생님-요청검토'); T.keyboard.press('1'); T.click('#back')
    s.click('#mine >> text=고치기'); s.fill('#f-side', '너무 쉬워져서 12개를 20초 만에 구울 수도 있다'); shot(s, '학생-요청보완'); s.click('#again'); expect(s.locator('#mine')).to_contain_text('보고 있어요')
    T.locator('.qlist button[data-k=requests]').click(); expect(T.locator('#doc h3')).to_contain_text('4.'); T.keyboard.press('1'); T.click('#yes'); expect(s.locator('#mine')).to_contain_text('승인됐어요'); step('수정 요청 보완 후 승인')
    t = make(2, '붕어빵-v2.html'); assert '5초 만에 타게' in t and '나빠질 수 있는 점' in t
    expect(s.locator('#newer')).to_contain_text('v2 나왔어요'); s.click('#newer'); expect(s.locator('#newer')).to_be_hidden(); expect(s.locator('.ph').first).to_contain_text('v2'); step('켜 둔 화면에 새 버전 알림')
    s.locator('.side nav a', has_text='게임 하기').click(); expect(s.locator('.cards')).to_contain_text('v2'); s.locator('.cards a', has_text='붕어빵').click(); expect(s.locator('#mine')).to_contain_text('v2에 반영'); expect(s.locator('#mine')).to_contain_text('3판 더'); expect(s.frame_locator('.gframe').locator('#m')).to_contain_text('5초'); shot(s, '학생-v2'); step('v2 공개, 판 수 새로 시작')
    # 일주일 한도: 2개 썼으니 1개로 줄이면 시작 불가
    s.locator('.side nav a', has_text='내 기획서').click(); shot(s, '학생-다음기획')
    T.locator('.top nav a', has_text='설정').click(); T.fill('#weeklyLimit', '2'); shot(T, '선생님-설정'); T.click('form .btn'); T.wait_for_timeout(300)
    if not EMU:
        T.locator('.top nav a', has_text='검수대').click(); expect(T.locator('#doc')).to_contain_text('우주 쓰레기')
        for i in range(8): expect(T.locator('#doc h3')).to_contain_text(f'{i+1}.'); T.keyboard.press('1')
        T.click('#yes'); T.locator('.top nav a', has_text='제작').click(); expect(T.locator('[data-s]')).to_be_disabled(); shot(T, '선생님-한도'); step('일주일 제작 한도')
        T.locator('.top nav a', has_text='게임').click(); shot(T, '선생님-게임목록')
    # 학생 삭제
    s.close(); T.locator('.top nav a', has_text='학생').click(); T.locator('[data-c]', has_text='시험반').click(); expect(T.locator('main table tr')).to_have_count(2)
    k = ctx.new_page(); y = T.locator('dialog .btn[value=y]')
    def enter(num, pin): k.goto(BASE + Q); k.select_option('#cls', label='시험반'); k.fill('#num', num); k.fill('#pin', pin); k.click('.login .btn')
    def add(nick): T.fill('#cnt', '1'); T.fill('#nk', nick); T.click('#ns .btn'); c = T.locator('main table td'); expect(c).to_have_count(3); r = c.all_inner_texts(); T.click('#ok'); expect(T.locator('#ns')).to_be_visible(); return r[0], r[2]
    T.click('[data-d="2"]'); expect(T.locator('dialog')).to_contain_text('2번 콩콩'); expect(T.locator('dialog')).to_contain_text('게임 0개'); shot(T, '선생님-개별삭제'); T.locator('dialog .btn[value=n]').click(); expect(T.locator('main table tr')).to_have_count(2)
    T.click('[data-d="2"]'); y.click(); expect(T.locator('main table tr')).to_have_count(1); expect(T.locator('main table')).to_contain_text('1번 붕붕')
    enter('2', new); expect(k.locator('[role=alert]')).to_contain_text('없는 번호'); no, pin3 = add('새싹'); assert no == '3번', no; expect(T.locator('main table tr')).to_have_count(2); step('개별 삭제: 2번만 지워지고 새 학생은 3번')
    T.click('#clear'); expect(T.locator('dialog')).to_contain_text('학생 2명'); expect(T.locator('dialog')).to_contain_text('게임 1개'); expect(y).to_be_disabled(); T.fill('#word', '삭제'); shot(T, '선생님-전체삭제'); y.click()
    expect(T.locator('#clear')).to_have_count(0); expect(T.locator('[data-c][aria-pressed=true]')).to_have_text('시험반'); expect(T.locator('[data-c]', has_text='시험반')).to_have_count(1); shot(T, '선생님-전체삭제-뒤')
    enter('1', pins[0]); expect(k.locator('[role=alert]')).to_contain_text('없는 번호'); no, pin1 = add('도토리'); assert no == '1번', no
    enter('1', pin1); expect(k.locator('.side')).to_contain_text('1번 도토리'); expect(k.locator('text=기획서 쓰기 시작')).to_be_visible(); k.locator('.side nav a', has_text='게임 하기').click(); k.wait_for_timeout(600); assert k.locator('.cards a', has_text='붕어빵').count() == 0
    T.locator('.top nav a', has_text='게임').click(); T.wait_for_timeout(500); assert '붕어빵' not in T.locator('main').inner_text()
    if not EMU: T.locator('.top nav a', has_text='학생').click(); T.locator('[data-c]', has_text='연습').click(); expect(T.locator('[data-r]')).to_have_count(5)
    step('전체 삭제: 자료까지 지워지고 1번부터 새로 시작, 다른 반은 그대로')
    # 반 삭제: 학생과 글이 있는 반, 학생이 없는 반
    k.close(); k = ctx.new_page(); T.locator('.top nav a', has_text='학생').click(); T.locator('[data-c]', has_text='통일반').click(); T.click('#drop'); expect(T.locator('dialog')).to_contain_text('학생 3명, 기획서 1개'); T.fill('#word', '시험반'); expect(y).to_be_disabled(); T.fill('#word', '통일반'); shot(T, '선생님-반삭제'); y.click()
    expect(T.locator('[data-c]', has_text='통일반')).to_have_count(0); expect(T.locator('[data-c]', has_text='시험반')).to_have_count(1); expect(T.locator('[data-c][aria-pressed=true]')).to_have_count(1); T.locator('[data-c]', has_text='시험반').click(); expect(T.locator('main table')).to_contain_text('1번 도토리')
    T.wait_for_timeout(500); T.fill('#cn', '빈반'); T.click('#nc .btn'); expect(T.locator('h2', has_text='빈반')).to_be_visible(); expect(T.locator('#clear')).to_have_count(0); shot(T, '선생님-빈반'); T.click('#drop'); T.fill('#word', '빈반'); y.click(); expect(T.locator('[data-c]', has_text='빈반')).to_have_count(0)
    k.goto(BASE + Q); expect(k.locator('#cls option', has_text='시험반')).to_have_count(1); assert k.locator('#cls option', has_text='통일반').count() == 0; step('반 삭제: 고른 반만 사라지고 로그인 목록에서도 빠짐')
    b.close()
if errs: print('\n'.join(errs))
print('콘솔 오류:', errs or '없음')
