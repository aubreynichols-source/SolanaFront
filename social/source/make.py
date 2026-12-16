"""Makes the X images. Run from the project folder: python social/source/make.py
Change NAME, INITIALS or DOMAIN here and run it again. An empty DOMAIN is left off the images."""
import pathlib
from playwright.sync_api import sync_playwright
NAME, INITIALS, DOMAIN = 'Solana Front', 'SF', 'solanafront.live'
HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent / 'x'; OUT.mkdir(exist_ok=True)
LIME, INK = '#b9f55c', '#07110d'
CSS = f"""@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@800;900&family=DM+Sans:wght@500;700&display=block');
*{{margin:0;box-sizing:border-box}}body{{overflow:hidden;position:relative;background:#080d18;color:#fff}}
.map{{position:absolute;inset:0;background-repeat:no-repeat}}
.t{{position:absolute;display:flex;flex-direction:column;gap:26px}}
h1{{font:900 150px/.88 'Barlow Condensed';letter-spacing:-.01em}}
p{{font:700 34px/1.3 'DM Sans'}}
.ink{{color:{INK}}}
.b{{position:absolute;display:flex;align-items:center;gap:16px;font:800 44px/1 'Barlow Condensed';background:{INK};color:#fff;padding:14px 22px 14px 16px}}
.b i{{font:900 36px/52px 'Barlow Condensed';width:58px;text-align:center;background:{LIME};color:{INK};transform:skewX(-8deg)}}"""
def brand(pos):
    return f'<div class="b" style="{pos}"><i>{INITIALS}</i>{NAME}' + (f'<span style="font:500 28px DM Sans;margin-left:10px">{DOMAIN}</span>' if DOMAIN else '') + '</div>'
def post(m, zoom, at, box, cls, h, p, b, size=150):
    """m: map file, zoom: 1 = whole map, at: which part stays in view, box: where the text sits"""
    return (1600, 900, f'<div class="map" style="background-image:url(maps/{m}.jpg);background-size:{zoom*100}%;background-position:{at}"></div>'
            f'<div class="t {cls}" style="{box}"><h1 style="font-size:{size}px">{h}</h1><p>{p}</p></div>{brand(b)}')
R, L = 'right:40px;bottom:40px', 'left:40px;bottom:40px'
IMAGES = {
 'profile': (800, 800, f'<div style="position:absolute;inset:0;background:{LIME};display:grid;place-items:center"><span style="font:900 520px/1 Barlow Condensed;color:{INK};transform:skewX(-8deg);letter-spacing:-.03em">{INITIALS}</span></div>'),
 'header': (1500, 500, f'<div class="map" style="background-image:url(maps/1_230_plain.jpg);background-size:100%;background-position:0 6%"></div><div class="t ink" style="left:850px;top:92px;gap:12px"><h1 style="font-size:114px">{NAME}</h1><p style="font-size:30px">Conquer the map. Take everything.{"<br>"+DOMAIN if DOMAIN else ""}</p></div>'),
 'post-1-launch': post('0_230_plain', 1.35, '0 50%', 'left:50px;top:528px;width:800px', 'ink', 'Launching on<br>pump.fun', 'A game of land, armies and missiles,<br>played in your browser.', R, 122),
 'post-2-live': post('1_45_plain', 1.75, '0 24%', 'left:60px;top:190px;width:900px', '', 'Launching live, face on camera', 'Come and ask me anything.', R, 122),
 'post-3-dev-buy': post('2_230_plain', 1.8, '74% 72%', 'left:265px;top:235px;width:800px', 'ink', 'One small<br>dev buy', 'It’s on-chain, so anyone can check it.', R),
 'post-4-game': post('3_90', 1, '0 0', 'left:60px;top:530px;width:900px', '', 'One map.<br>One winner.', 'Hold 80% to win.', R, 122),
 'post-5-pot': post('3_230_plain', 1.6, '100% 12%', 'left:880px;top:130px;width:680px', 'ink', 'Winner takes<br>the pot', 'Planned for paid matches. Every match<br>today is free, and no SOL changes hands.', L, 128),
}
if __name__ == '__main__':
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome')
        for name, (w, h, body) in IMAGES.items():
            pg = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=2 if name == 'header' else 1)
            f = HERE / '_page.html'
            f.write_text(f'<!doctype html><meta charset="utf-8"><style>{CSS}body{{width:{w}px;height:{h}px}}</style>{body}', encoding='utf-8')
            pg.goto(f.as_uri(), wait_until='networkidle'); pg.evaluate('document.fonts.ready')
            print(name, 'fonts ok' if pg.evaluate("document.fonts.check('900 40px \"Barlow Condensed\"')") else 'FONT MISSING')
            pg.screenshot(path=str(OUT / f'{name}.png')); pg.close(); f.unlink()
        b.close()
