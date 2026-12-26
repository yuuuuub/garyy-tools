"""Browser checks for the public portfolio. Run from the repository root."""
from argparse import ArgumentParser
from base64 import b64decode
from contextlib import contextmanager
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
import re
import struct
from threading import Thread
from zipfile import ZipFile

from playwright.sync_api import expect, sync_playwright


@contextmanager
def serve(base):
    if base:
        yield base.rstrip("/")
        return

    class StaticSite(SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            # The local static server has no Cloudflare Functions.
            if self.path == "/api/deepseek":
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(b'{"available":false}')
            else:
                super().do_GET()

    with ThreadingHTTPServer(("127.0.0.1", 0), StaticSite) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            yield "http://127.0.0.1:" + str(server.server_port)
        finally:
            server.shutdown()


def download(page, selector):
    with page.expect_download(timeout=20000) as event:
        page.locator(selector).click()
    file = event.value
    assert not file.failure(), file.failure()
    return file.path().read_bytes()


def png_size(data):
    assert data[:8] == b"\x89PNG\r\n\x1a\n"
    return struct.unpack(">II", data[16:24])


def fits(page, width):
    page.evaluate("document.fonts.ready")
    size = page.evaluate("document.documentElement.scrollWidth")
    assert size <= width + 1, (page.url, width, size)


def navigate(page, base, path):
    response = page.goto(base + path)
    if response:
        assert response.ok, (response.status, page.url)
    return page.locator


def portfolio(page, base, width):
    el = navigate(page, base, "/")
    expect(el(".product")).to_have_count(4)
    assert el("#copyLink").is_visible()
    for img in el(".product img").all():
        img.evaluate("i => { i.loading='eager'; return i.decode() }")
    expect(el(".summary a")).to_have_count(4)
    for link in el(".product").all():
        slug = link.get_attribute("href").split("/")[2]
        expect(el('.summary a[href="/work/' + slug + '/"]')).to_have_count(1)
    fits(page, width)
    if width <= 760:
        # Click the icon itself: the menu updates its SVG during the event.
        el("#menu svg").click(position={"x": 6, "y": 6})
        expect(el("#site-nav")).to_be_visible()
        page.keyboard.press("Escape")
        expect(el("#site-nav")).to_be_hidden()
        expect(el("#menu")).to_be_focused()
    el("#computer").press("Enter")
    expect(el("#reply")).to_have_text("Hello, World!")
    el(".bio .filled").click()
    expect(el('[data-page-link="work"]')).to_have_attribute("aria-current", "page")
    el("#theme").click()
    expect(el("html")).to_have_attribute("data-theme", "dark")
    el("#lang").click()
    expect(el("html")).to_have_attribute("lang", "en")
    expect(el("html")).to_have_attribute("data-theme", "dark")
    expect(el(".bio a[download]")).to_have_attribute("href", "/Gary-Portfolio-EN.pdf")
    fits(page, width)
    if width > 760:
        assert download(page, "a[download]").startswith(b"%PDF")
    el("#lang").click()
    expect(el("html")).to_have_attribute("lang", "zh-CN")
    expect(el("#lang")).to_have_text("EN")
    el("#theme").click()
    if width <= 760:
        assert download(page, "a[download]").startswith(b"%PDF")
    for a in el(".summary a").all():
        path = a.get_attribute("href")
        story = page.context.new_page()
        link = navigate(story, base, path)
        slug = path.split("/")[2]
        target = link("a.open").get_attribute("href")
        assert target.startswith("/tools/" + slug + "/")
        expect(link("a.showcase")).to_have_attribute("href", target)
        source = link("a.code").get_attribute("href")
        assert source.startswith("https://github.com/yuuuuub/garyy-tools/blob/main/tools/" + slug + "/")
        assert Path(source.split("/blob/main/")[1]).is_file()
        link("a.showcase img").evaluate("(i) => i.decode()")
        fits(story, width)
        story.close()
    page.goto(base+"/?lang=en")
    expect(el("#lang")).to_have_text("中")
    assert el(".summary a").first.get_attribute("href").endswith("?lang=en")
    el("#lang").click()
    expect(el("#lang")).to_have_text("EN")


def library(page, base, width):
    el = navigate(page, base, "/tools/")
    cards = el("#cards article")
    expect(cards).to_have_count(23)
    urls = el("#cards a").evaluate_all("links => links.map(a => a.pathname)")
    assert len(set(urls)) == 23
    for button, count in zip(el("#topics button").all(), [23, 4, 6, 5, 8]):
        button.click()
        expect(cards).to_have_count(count)
    page.keyboard.press("/")
    expect(el("#query")).to_be_focused()
    for keyword, destination in [
        ("八字", "bazi-calendar/"), ("生辰八字", "bazi-calendar/"),
        ("星盘", "sky-wheel/"), ("今日一张", "tarot/"),
        ("今日宜忌", "almanac/"), ("三伏天", "hou/#cycles"),
        ("塔罗牌义", "tarot/#library"), ("认卦练习", "zhouyi/#study"),
        ("moon", "moon/"), ("CSS", "photo-palette/"),
    ]:
        el("#query").fill(keyword)
        expect(el("#cards a").first).to_have_attribute("href", "/tools/" + destination)
    el(".card button").first.click()
    el('[data-tab="1"]').click()
    expect(cards).to_have_count(1)
    el('[data-mode="list"]').click()
    expect(el("#cards")).to_have_class("list")
    el("#cards a").click()
    expect(el("#sample")).to_be_enabled()
    el(".tool-back a").click()
    el('[data-tab="2"]').click()
    expect(el("#cards a").first).to_have_attribute("href", "/tools/photo-palette/")
    el('[data-tab="1"]').click()
    el(".card button").click()
    expect(el("#empty")).to_be_visible()
    el("#empty button").click()
    el('[data-mode="grid"]').click()
    el("#privacy").click()
    expect(el("dialog")).to_be_visible()
    el("dialog button").click()
    fits(page, width)
    page.goto(base + "/?q=三伏天")
    expect(page).to_have_url(re.compile("/tools/\\?q="))
    expect(el("#query")).to_have_value("三伏天")
    el("#query").press("Enter")
    expect(el("#cycles")).to_have_attribute("open", "")
    return urls


def moon(page, base, width):
    el = navigate(page, base, "/tools/moon/#2026-06-25")
    expect(el("#date")).to_have_value("2026-06-25")
    expect(el("#light")).to_have_text("82.6%")
    expect(el("#grid button")).to_have_count(30)
    expect(el("#save")).to_be_enabled()
    el("#later").click()
    expect(el("#date")).to_have_value("2026-06-26")
    el("#grid [aria-pressed=true]").press("ArrowDown")
    expect(el("#date")).to_have_value("2026-07-03")
    el("#prev").click()
    el("#scrub").press("End")
    expect(el("#date")).to_have_value("2026-06-30")
    el("#events button").first.click()
    expect(el("#events button").first).to_have_attribute("aria-pressed", "true")
    assert png_size(download(page, "#save")) == (1080, 1350)
    for date, action in [("1900-01-01", "earlier"), ("2100-12-31", "later")]:
        el("#date").fill(date)
        el("#date").dispatch_event("change")
        expect(el("#" + action)).to_be_disabled()
    el("#date").fill("2024-01-31")
    el("#date").dispatch_event("change")
    el("#next").click()
    expect(el("#date")).to_have_value("2024-02-29")
    fits(page, width)


def palette(page, base, width):
    el = navigate(page, base, "/tools/photo-palette/")
    expect(el(".chip")).to_have_count(6)
    el("#pick").click()
    el("#pick").press("ArrowRight")
    el("#pin").click()
    expect(el(".remove")).to_have_count(1)
    el("#format").select_option("HSL")
    expect(el("#sample")).to_contain_text("hsl(")
    fits(page, width)
    css = download(page, "#export").decode()
    assert "--palette-1: hsl(" in css and "--palette-7:" in css
    assert png_size(download(page, "#saveCard"))[0] == 1200
    el(".remove").click()
    el("#lake").click()
    expect(el("#lake")).to_have_attribute("aria-pressed", "true")
    el("#format").select_option("HEX")
    # A local image with a known color, generated with no disk input.
    raw = page.evaluate("""() => {
      const c=document.createElement('canvas');
      c.width=c.height=40;
      const ctx=c.getContext('2d');
      ctx.fillStyle='#0923bf';
      ctx.fillRect(0,0,40,40);
      return c.toDataURL().split(',')[1];
    }""")
    el("#photo").set_input_files({"name": "blue.png", "mimeType": "image/png", "buffer": b64decode(raw)})
    expect(el("#sample")).to_contain_text("#0923BF")
    page.once("dialog", lambda dialog: dialog.dismiss())
    el("#lang").click()
    expect(el("#sample")).to_contain_text("#0923BF")


def invoices(page, base, width):
    el = navigate(page, base, "/tools/invoice-organizer/#demo")
    expect(el("#zip")).to_be_enabled(timeout=20000)
    expect(el(".entry")).to_have_count(3)
    expect(el("#summary")).to_contain_text(re.compile(r"1,?600\.50"))
    numbers = el('.entry input[type="text"]')
    assert [a.input_value() for a in numbers.all()] == ["00001001", "00001002", "00001003"]
    numbers.first.fill("00001002")
    expect(el("#zip")).to_be_disabled()
    expect(el("#csv")).to_be_disabled()
    expect(el("#review")).to_contain_text("重复")
    page.once("dialog", lambda dialog: dialog.dismiss())
    el("#lang").click()
    expect(el("#review")).to_contain_text("重复")
    numbers.first.fill("00001001")
    amount = el('.entry input[type="number"]').first
    amount.fill("")
    expect(el("#csv")).to_be_disabled()
    amount.fill("96.55")
    expect(el("#summary")).to_contain_text(re.compile(r"1,?600\.55"))
    fits(page, width)
    data = download(page, "#csv")
    assert "00001001" in data.decode("utf-8-sig") and b"96.55" in data
    with ZipFile(BytesIO(download(page, "#zip"))) as archive:
        assert archive.testzip() is None
        assert archive.read("发票台账.csv") == data
        assert len([p for p in archive.namelist() if p.endswith(".pdf")]) == 3
    el("#clear").click()
    expect(el("#ledger")).to_be_hidden()
    el("#files").set_input_files("tools/invoice-organizer/demo/sample-01.pdf")
    expect(el("#summary")).to_contain_text("96.50")
    expect(el(".entry")).to_have_count(1)


def book(page, base, width):
    el = navigate(page, base, "/tools/zhouyi/#gua-3")
    expect(el("#matches a")).to_have_count(64)
    expect(el("#fullName")).to_contain_text("水雷屯")
    el("#script").click()
    expect(el("#script")).to_have_text("简体")
    el("#script").click()
    el("#diagram button").last.click()
    expect(el("#fullName")).not_to_have_text("水雷屯")
    page.go_back()
    expect(el("#fullName")).to_contain_text("水雷屯")
    el("#q").fill("zhun")
    expect(el("#matches a").first).to_have_attribute("href", "#gua-3")
    el("#q").fill("潜龙勿用")
    expect(el("#fullName")).to_contain_text("乾")
    el("#q").fill("doesnotexist")
    expect(el("#matches a")).to_have_count(0)
    el("#restart").click()
    expect(el("#matches a")).to_have_count(64)
    el("#sketch summary").click()
    el("#linePicker button").nth(1).click()
    expect(el("#matches a")).to_have_count(32)
    fits(page, width)



def exercise(page, slug):
    """One user action and an observable result per remaining directory tool."""
    el = page.locator
    if slug == "tarot":
        el("#triple").click()
        expect(el("#spread button")).to_have_count(3)
        for card in el("#spread button").all():
            card.click()
        expect(el("#capture")).to_be_visible()
        el("#capture").click()
        expect(el("#draft")).not_to_have_value("")
    elif slug == "sky-wheel":
        before = el("#date").input_value()
        el("#after").click()
        expect(el("#date")).not_to_have_value(before)
    elif slug == "bazi-calendar":
        el("#sample").click()
        expect(el("#reading")).to_be_visible()
    elif slug == "six-coins":
        el("#finish").click()
        expect(el("#reading")).to_be_visible()
    elif slug == "hou":
        el("#cycles summary").click()
        expect(el("#cycles")).to_contain_text("初伏")
        expect(el("#cycles")).to_contain_text("一九")
    elif slug == "qr-studio":
        el("#content").fill("Gary · 作品集")
        el("#level").select_option("H")
        assert b"<svg" in download(page, "#svg")
    elif slug == "almanac":
        before = el("#month").input_value()
        el("#next").click()
        expect(el("#month")).not_to_have_value(before)
        el("#hours summary").click()
        expect(el("#hourDetail")).not_to_be_empty()
    elif slug == "eclipses":
        before = el("#year").input_value()
        el("#next").click()
        expect(el("#year")).to_have_value(str(int(before) + 1))
    elif slug == "plum-oracle":
        el('[name="upper"]').fill("3")
        el('[name="lower"]').fill("8")
        el("#third").fill("12")
        el("form .primary").click()
        expect(el("#reading")).to_contain_text("晋")
    elif slug == "ziwei":
        el("#example").click()
        expect(el("#board")).to_be_visible()
        expect(el("#board")).to_contain_text("命宫")
    elif slug == "qimen":
        before = el("#time").input_value()
        el("#next").click()
        expect(el("#time")).not_to_have_value(before)
        expect(el("#grid")).not_to_be_empty()
    elif slug == "solar-time":
        el("#lon").fill("120")
        el(".primary").click()
        expect(el("#longitude")).to_contain_text("0")
        expect(el("#solarTime")).not_to_be_empty()
    elif slug == "mansions":
        expect(el("#catalog button")).to_have_count(28)
        el("#answers button").first.click()
        expect(el("#again")).to_be_visible()
    elif slug == "xiaoliuren":
        el("#numbers").click()
        for i, field in enumerate(el("#counts input").all()):
            field.fill(str(i + 1))
        el(".primary").click()
        expect(el("#steps button")).to_have_count(3)
    elif slug == "nine-stars":
        old = el("#rotate").inner_text()
        el("#rotate").click()
        expect(el("#rotate")).not_to_have_text(old)
        expect(el("#grid")).not_to_be_empty()
    elif slug == "xunwu":
        el("#date").fill("2024-02-10")
        el("#time").select_option("3")
        el("#searchBtn").click()
        expect(el("#step1")).to_contain_text("甲辰")
    elif slug == "astrological":
        el("#search-toggle").click()
        el("#search-input").fill("金牛座")
        el(".search-result").first.click()
        expect(el("#search-modal")).to_be_hidden()
    elif slug == "lifepath-kline":
        el("#root input").first.fill("示例")
        el("textarea").first.fill("庚辰 戊寅 戊午 壬子")
        el("#root button").first.click()
        expect(el(".pairs strong")).to_have_text(["庚辰", "戊寅", "戊午", "壬子"])
    elif slug == "ai-tool-nav":
        el("#searchInput").fill("ChatGPT")
        expect(el(".tool-card:visible").first).to_contain_text("ChatGPT")


def run(browser, base, width, sweep):
    mobile = width <= 760
    context = browser.new_context(
        viewport={"width": width, "height": 844 if mobile else 900},
        locale="zh-CN", has_touch=mobile, reduced_motion="reduce", service_workers="block",
        **({"is_mobile": mobile} if browser.browser_type.name != "firefox" else {}),
    )
    errors = []
    context.on("page", lambda tab: tab.on("pageerror", lambda e: errors.append(str(e))))
    context.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    context.on("request", lambda r: errors.append(r.method + " " + r.url)
               if r.method != "GET" or (r.url.startswith("http") and not r.url.startswith(base + "/")) else None)
    page = context.new_page()
    page.set_default_timeout(9000)
    for test in (portfolio, library, moon, palette, invoices, book):
        print(browser.browser_type.name, width, test.__name__, flush=True)
        result = test(page, base, width)
        if test == library:
            urls = result
        assert not errors, errors
    if sweep:
        for url in urls:
            navigate(page, base, url)
            expect(page.locator(".tool-back a")).to_have_attribute("href", "/tools/")
            exercise(page, url.split("/")[2])
            fits(page, width)
            assert not errors, (url, errors)
        print("Verified", len(urls), "tools at", width)
    context.close()


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--browser", default="chromium", choices=["chromium", "firefox", "webkit"])
    parser.add_argument("--widths", default="390,1440")
    parser.add_argument("--base", help="Run against a deployment instead of starting a local server")
    parser.add_argument("--executable", help="Optional path to a local browser binary")
    parser.add_argument("--sweep", action="store_true", help="Also exercise each of the other 19 tools")
    args = parser.parse_args()
    with serve(args.base) as origin, sync_playwright() as engine:
        app = getattr(engine, args.browser).launch(executable_path=args.executable)
        try:
            for w in args.widths.split(","):
                run(app, origin, int(w), args.sweep)
            print("PASS", args.browser, app.version, args.widths)
        finally:
            app.close()
