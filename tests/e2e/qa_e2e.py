"""Testes ponta a ponta do sorteador (QA), contra o site publicado.

Uso: python tests/e2e/qa_e2e.py [pasta-de-saida] [config ...]
Configs: chromium-desktop chromium-android webkit-iphone13 webkit-desktop firefox-desktop
Sai com código 1 se algum caso falhar.
"""
import sys, json, os, time
from playwright.sync_api import sync_playwright

URL = os.environ.get('SORTEADOR_URL', 'https://thallesdaniell.github.io/sorteador/')
OUT = sys.argv[1] if len(sys.argv) > 1 else 'e2e-resultados'
os.makedirs(OUT, exist_ok=True)
CONFIGS = [
    ('chromium-desktop', 'chromium', None, {'viewport': {'width': 1280, 'height': 900}}),
    ('chromium-android', 'chromium', 'Pixel 7', {}),
    ('webkit-iphone13', 'webkit', 'iPhone 13', {}),
    ('webkit-desktop', 'webkit', None, {'viewport': {'width': 1280, 'height': 900}}),
    ('firefox-desktop', 'firefox', None, {'viewport': {'width': 1280, 'height': 900}}),
]
only = sys.argv[2:] or [c[0] for c in CONFIGS]
total_falhas = 0

def run(p, name, eng, dev, extra):
    res = []
    def rec(caso, ok, det=''):
        res.append({'caso': caso, 'ok': bool(ok), 'detalhe': det})
    ctx_args = dict(p.devices[dev]) if dev else {}
    ctx_args.update(extra); ctx_args['locale'] = 'pt-BR'
    b = getattr(p, eng).launch()
    ctx = b.new_context(**ctx_args)
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(URL, wait_until='networkidle')
    rec('navegador', True, b.version + ' ' + (dev or 'desktop'))
    pg.screenshot(path=f'{OUT}/{name}-inicial.png', full_page=True)

    res_txt = lambda: pg.locator('#resultado').text_content().strip()
    winners = lambda: pg.locator('#resultado .valor').all_text_contents()
    is_err = lambda: 'erro' in (pg.locator('#resultado').get_attribute('class') or '')
    tap = (lambda sel: pg.locator(sel).tap()) if ctx_args.get('has_touch') else (lambda sel: pg.locator(sel).click())
    def tab(w): tap('#aba-' + w)
    def fill(fid, v):
        el = pg.locator('#' + fid); el.fill('')
        if v != '': el.press_sequentially(v)
    def setlist(t): pg.locator('#lista').fill(t)
    def submit(pn): tap(f'#painel-{pn} .sortear'); pg.wait_for_timeout(30)

    sw = pg.evaluate('[document.documentElement.scrollWidth, document.documentElement.clientWidth]')
    rec('sem rolagem horizontal', sw[0] <= sw[1], str(sw))
    # placeholder
    ph = pg.locator('#lista').get_attribute('placeholder')
    fs = pg.evaluate("getComputedStyle(document.getElementById('lista'), '::placeholder').fontStyle")
    rec('placeholder "Ex.: Ana..." em itálico', ph.startswith('Ex.:') and fs == 'italic', f'{ph!r} fontStyle={fs}')
    rec('contagem inicial', True, pg.locator('#contagem-lista').text_content().strip())

    tab('lista')
    # Fluxo real do usuário sem instruções: digitar e sortear
    t0 = time.time()
    pg.locator('#lista').press_sequentially('Ana\nBruno\nCarla', delay=60)
    submit('lista')
    rec('fluxo digitar 3 nomes + Sortear mostra vencedor', len(winners()) == 1 and not is_err(), f'{winners()} em {time.time()-t0:.1f}s (com digitação simulada)')

    setlist(''); fill('qtd-lista', '1'); submit('lista')
    rec('lista vazia -> mensagem', is_err() and 'vazia' in res_txt(), res_txt())
    setlist('   \n\n  '); submit('lista')
    rec('lista só espaços -> mensagem', is_err() and 'vazia' in res_txt(), res_txt())
    setlist('Ana\nBruno\nCarla'); fill('qtd-lista', '5'); submit('lista')
    rec('5 vencedores com 3 itens -> mensagem', is_err() and 'só 3' in res_txt(), res_txt())
    for v in ['', '0', '6', '-1', '2.5', 'abc', '1e1']:
        fill('qtd-lista', v); submit('lista')
        rec(f'quantidade {v or "vazia"!s} -> mensagem', is_err(), f'campo={pg.locator("#qtd-lista").input_value()!r} | {res_txt()}')
    fill('qtd-lista', '3'); submit('lista')
    rec('3 de 3 sem repetir', sorted(winners()) == ['Ana', 'Bruno', 'Carla'], str(winners()))

    # --- correção 1: repetidos
    setlist('Ana\nAna\nBruno')
    av = pg.locator('#aviso-lista')
    cont = pg.locator('#contagem-lista').text_content().strip()
    rec('aviso ao digitar repetidos', av.is_visible() and 'repetida' in av.text_content(), f'contagem={cont!r} aviso={av.text_content()!r}')
    fill('qtd-lista', '2'); dup = 0
    for _ in range(60):
        submit('lista'); w = winners()
        if len({x.lower() for x in w}) != len(w): dup += 1
    rec('Ana,Ana,Bruno x2: nunca repete (60 rodadas)', dup == 0 and sorted(winners()) == ['Ana', 'Bruno'], f'repetições={dup} último={winners()}')
    rec('aviso junto do resultado', 'repetida' in res_txt(), res_txt())
    pg.wait_for_timeout(1500)
    pg.screenshot(path=f'{OUT}/{name}-repetidos.png', full_page=True)
    fill('qtd-lista', '3'); submit('lista')
    rec('Ana,Ana,Bruno com 3 vencedores -> mensagem usa total sem repetidos', is_err() and 'só 2' in res_txt(), res_txt())
    setlist('Ana\nana\n  ANA  \nBruno\nbruno\nCarla')
    cont = pg.locator('#contagem-lista').text_content().strip()
    rec('maiúsculas/espaços nas pontas contam como repetidos', '3 itens' in cont and '3 linhas repetidas' in av.text_content(), f'{cont!r} | {av.text_content()!r}')
    fill('qtd-lista', '3'); rep = 0
    for _ in range(30):
        submit('lista'); w = [x.lower() for x in winners()]
        if len(set(w)) != 3: rep += 1
    rec('variações de caixa nunca saem juntas (30 rodadas)', rep == 0, str(winners()))
    setlist('Ana\nBruno'); rec('aviso some sem repetidos', not av.is_visible(), pg.locator('#contagem-lista').text_content().strip())
    setlist('Ana Silva\nAna  Silva\nJosé\nJose')
    rec('[obs] espaço interno duplo e acento', True, f'{pg.locator("#contagem-lista").text_content().strip()!r} | aviso={av.text_content()!r}')

    big = '\n'.join(f'Pessoa {i}' for i in range(1, 501))
    setlist(big); fill('qtd-lista', '5'); bad = 0
    for _ in range(40):
        submit('lista'); w = winners()
        if len(w) != 5 or len(set(w)) != 5: bad += 1
    rec('500 itens x 5 vencedores, 40 rodadas sem repetir', bad == 0, f'problemas={bad}')
    setlist('<img src=x onerror="document.title=\'XSS\'">\n<b>Beto</b>'); fill('qtd-lista', '2'); submit('lista')
    rec('HTML na lista vira texto', pg.title() != 'XSS' and pg.locator('#resultado img').count() == 0, str(winners()))

    # --- números
    tab('numero')
    for lim, q, lab, expect_ok in [('', '1', 'limite vazio', False), ('0', '1', 'limite 0', False), ('1001', '1', 'limite 1001', False),
                                   ('-5', '1', 'limite -5', False), ('2.5', '1', 'limite 2.5', False), ('1.5', '1', 'limite 1.5', False),
                                   ('10.5', '1', 'limite 10.5', False), ('10,5', '1', 'limite 10,5', False), ('abc', '1', 'limite abc', False),
                                   ('1e3', '1', 'limite 1e3', False), ('1.001', '1', 'limite 1.001', False),
                                   ('3', '5', '5 números de 1 a 3', False), ('10', '0', 'qtd 0', False), ('10', '6', 'qtd 6', False), ('10', '', 'qtd vazia', False),
                                   ('1.000', '5', 'limite 1.000 aceito', True), ('1000', '5', 'limite 1000 aceito', True), (' 50 ', '1', 'limite " 50 "', True),
                                   ('0.500', '1', '[obs] limite 0.500', None)]:
        fill('limite', lim); fill('qtd-numero', q); submit('numero')
        if expect_ok is None:
            rec(lab, True, f'campo={pg.locator("#limite").input_value()!r} erro={is_err()} | {res_txt()}')
        else:
            ok = (not is_err()) if expect_ok else is_err()
            if expect_ok and lim.strip() in ('1.000', '1000'):
                ok = ok and all(1 <= int(x) <= 1000 for x in winners()) and len(set(winners())) == 5
            rec(f'{lab}', ok, f'campo={pg.locator("#limite").input_value()!r} | {res_txt()}')
    fill('limite', '1'); fill('qtd-numero', '1'); submit('numero')
    rec('limite 1, qtd 1 -> 1', winners() == ['1'], str(winners()))
    fill('limite', '5'); fill('qtd-numero', '5'); submit('numero')
    rec('5 de 1..5 sem repetir', sorted(winners(), key=int) == list('12345'), str(winners()))
    fill('limite', '1.000'); fill('qtd-numero', '5'); bad = 0; mn, mx = 10**9, 0
    for _ in range(60):
        submit('numero'); w = [int(x) for x in winners()]
        if len(set(w)) != 5: bad += 1
        mn, mx = min(mn, *w), max(mx, *w)
    rec('1..1.000 x 5, 60 rodadas sem repetir e no intervalo', bad == 0 and mn >= 1 and mx <= 1000, f'problemas={bad} min={mn} max={mx}')
    pg.wait_for_timeout(1500)
    vis = pg.evaluate('(() => {const r=document.getElementById("resultado").getBoundingClientRect();return [r.top,r.bottom,innerHeight]})()')
    rec('resultado visível após sortear', vis[0] < vis[2] and vis[1] > 0, str(vis))
    pg.screenshot(path=f'{OUT}/{name}-numeros.png')
    tab('lista')
    rec('trocar de aba limpa o resultado', 'aparece aqui' in res_txt(), res_txt())
    rec('sem erros de JS/console', not errs, '; '.join(errs)[:300])
    b.close()
    return res

with sync_playwright() as p:
    allres = {}
    for name, eng, dev, extra in CONFIGS:
        if name not in only: continue
        try:
            r = run(p, name, eng, dev, extra)
        except Exception as e:
            r = [{'caso': 'EXECUÇÃO', 'ok': False, 'detalhe': repr(e)[:500]}]
        allres[name] = r
        fails = [x for x in r if not x['ok']]
        total_falhas += len(fails)
        print(f'== {name}: {len(r)} casos, {len(fails)} falhas')
        for x in r:
            if True:
                print(('OK  ' if x['ok'] else 'FAIL'), x['caso'], '|', x['detalhe'][:220])
    json.dump(allres, open(f'{OUT}/resultados.json', 'w'), ensure_ascii=False, indent=1)
    print(f'TOTAL DE FALHAS: {total_falhas}')
    sys.exit(1 if total_falhas else 0)
