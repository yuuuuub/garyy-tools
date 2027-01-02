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
            # Cloudflare Pages redirects HTML files to extensionless URLs.
            # Reproduce it so offline navigation catches redirected responses.
            if self.path == "/offline.html":
                self.send_response(308)
                self.send_header("Location", "/offline")
                self.end_headers()
                return
            if self.path == "/offline":
                self.path = "/offline.html"
            if self.path in ("/work/moon/?test=503", "/work/moon/?test=404"):
                self.send_error(int(self.path[-3:]))
                return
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


def live_preview(page, slug, width):
    """Project edits must survive a change in width and closing the preview."""
    preview = page.locator("#previewWindow")
    entry = page.locator("a.showcase")
    expect(preview.locator("iframe")).to_have_count(0)
    entry.click()
    frame = preview.locator("iframe.ready")
    expect(frame).to_be_visible(timeout=20000)
    el = page.frame_locator("#previewWindow iframe").locator
    if slug == "moon":
        expect(el("#light")).to_have_text("82.6%")
        el("#later").click()
    elif slug == "photo-palette":
        expect(el(".chip")).to_have_count(6)
        el("#pick").click()
        el("#pick").press("ArrowRight")
        el("#pin").click()
    elif slug == "invoice-organizer":
        expect(el("#zip")).to_be_enabled(timeout=25000)
        el('.entry input[type="number"]').first.fill("96.55")
    elif slug == "zhouyi":
        expect(el("#fullName")).to_contain_text("水雷屯")
        el("#next").click()
        expect(el("#fullName")).to_contain_text("山水蒙")
        el("#script").click()

    def check():
        if slug == "moon":
            expect(el("#date")).to_have_value("2026-06-26")
        elif slug == "photo-palette":
            expect(el(".remove")).to_have_count(1)
        elif slug == "invoice-organizer":
            expect(el("#summary")).to_contain_text(re.compile(r"1,?600\.55"))
        elif slug == "zhouyi":
            expect(el("#fullName")).to_contain_text("山水蒙")
            expect(el("#script")).to_have_text("简体")
        else:
            raise AssertionError(slug)

    check()
    if slug == "moon":
        # Back returns to the case study, Forward resumes the edited demo.
        note = page.url.split("#")[0]
        expect(page).to_have_url(note + "#preview")
        page.go_back()
        expect(page).to_have_url(note)
        expect(preview).to_be_hidden()
        expect(entry).to_be_focused()
        page.go_forward()
        expect(preview).to_be_visible()
        check()
    if width > 760:
        preview.locator('[data-size="mobile"]').click()
        expect(frame).to_have_css("width", "390px")
        check()
        preview.locator('[data-size="desktop"]').click()
        expect(frame).not_to_have_css("width", "390px")
        check()
    else:
        expect(preview.locator(".sizes")).to_be_hidden()
    el("body").press("Escape")
    expect(preview).to_be_hidden()
    expect(entry).to_be_focused()
    expect(page).not_to_have_url(re.compile(r"#preview$"))
    entry.click()
    expect(frame).to_be_visible()
    check()
    preview.locator("#exitPreview").click()
    expect(preview).to_be_hidden()
    expect(page).not_to_have_url(re.compile(r"#preview$"))
    if slug == "invoice-organizer":
        # No metadata or edits from the live demo belong in a shared link.
        assert not page.evaluate("Boolean(window.qrcode)")
        page.evaluate('''() => Object.defineProperty(navigator, "clipboard", {
          configurable: true, value: {writeText: async value => {window.sharedExample = value}}
        })''')
        page.locator("#shareNote").click()
        expect(page.locator("#noteQR svg")).to_be_visible()
        page.locator("#copyNote").click()
        assert page.evaluate("window.sharedExample") == "https://garyy.top/work/invoice-organizer/#preview"
        page.locator("#copyNote").press("Escape")
        expect(page.locator("#noteShare")).to_be_hidden()
        expect(page.locator("#shareNote")).to_be_focused()
        fits(page, width)
    # Do not open a system printer. Check that the print action prepares
    # a QR link to the public example even if the preview has been edited.
    page.evaluate("window.print = () => window.printRequested = true")
    page.locator("#printNote").click()
    page.wait_for_function("window.printRequested === true")
    address = page.locator(".print-address")
    expect(address).to_have_attribute("href", "https://garyy.top/work/" + slug + "/#preview")
    expect(address.locator("svg")).to_have_count(1)


def portfolio(page, base, width):
    el = navigate(page, base, "/")
    expect(page).to_have_title(re.compile("交付研发工程师"))
    expect(el(".bio")).to_contain_text("交付研发工程师")
    if page.context.browser.browser_type.name == "chromium" and page.evaluate("devicePixelRatio") == 1:
        assert el("#computer img").evaluate("image => image.currentSrc").endswith("/hello-sm.webp")
    expect(el(".product")).to_have_count(4)
    expect(el(".tour-link")).to_have_attribute("href", "/tour/")
    expect(el("#about").get_by_role("link", name="体验发票查重")).to_have_attribute("href", "/tour/#invoice-organizer")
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
    expect(page).to_have_title(re.compile("Forward Deployed Engineer"))
    expect(el(".bio")).to_contain_text("Forward Deployed Engineer")
    expect(el("html")).to_have_attribute("data-theme", "dark")
    expect(el(".bio a[download]")).to_have_attribute("href", "/Gary-Portfolio-EN.pdf")
    fits(page, width)
    expect(el("#casebook")).to_have_attribute("href", "/Gary-Projects-EN.pdf")
    if width > 760:
        assert download(page, ".bio a[download]").startswith(b"%PDF")
        assert download(page, "#casebook") == Path("Gary-Projects-EN.pdf").read_bytes()
    el("#lang").click()
    expect(el("html")).to_have_attribute("lang", "zh-CN")
    expect(el("#lang")).to_have_text("EN")
    el("#theme").click()
    expect(el("#casebook")).to_have_attribute("href", "/Gary-Projects.pdf")
    if width <= 760:
        assert download(page, ".bio a[download]").startswith(b"%PDF")
        assert download(page, "#casebook") == Path("Gary-Projects.pdf").read_bytes()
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
        live_preview(story, slug, width)
        if slug == "moon":
            # Closing a direct link must not take readers away from the note.
            story.goto(base + path + "#preview")
            link("#exitPreview").click()
            expect(story).to_have_url(base + path)
            expect(link("a.showcase")).to_be_focused()
        story.close()
    page.goto(base+"/?lang=en")
    expect(el("#lang")).to_have_text("中")
    assert el(".summary a").first.get_attribute("href").endswith("?lang=en")
    assert el(".tour-link").get_attribute("href").endswith("/tour/?lang=en")
    el("#about").get_by_role("link", name="Try the duplicate invoice check").click()
    expect(page).to_have_url(base + "/tour/?lang=en#invoice-organizer")
    expect(el("#duplicate")).to_have_text("Try a duplicate", timeout=25000)
    el("#duplicate").click()
    expect(el('#demo input[aria-invalid="true"]')).to_have_count(2)
    expect(el("#csv")).to_be_disabled()
    el("#duplicate").click()
    expect(el("#csv")).to_be_enabled()
    page.go_back()
    expect(page).to_have_url(base + "/?lang=en")
    el("#lang").click()
    expect(el("#lang")).to_have_text("EN")
    # A recipient may have saved English. Preserve an explicit switch to Chinese.
    page.evaluate("Object.defineProperty(navigator, 'clipboard', {value: undefined})")
    el("#copyLink").click()
    expect(el("#shareUrl")).to_have_value("https://garyy.top/?lang=zh-CN")
    portfolio_without_mast(page, base, width)


def portfolio_without_mast(page, base, width):
    """Shared English links must still offer English demos and PDFs if kit.js fails."""
    script = "**/assets/kit.js*"
    page.route(script, lambda route: route.abort())
    try:
        el = navigate(page, base, "/?lang=en&source=test")
        expect(el("#theme")).to_have_count(0)
        expect(el("html")).to_have_attribute("lang", "en")
        expect(el(".bio")).to_contain_text("Forward Deployed Engineer")
        expect(el(".rehearsal")).to_have_js_property("href", base + "/work/delivery/?lang=en")
        expect(el("#about .more")).to_have_js_property("href", base + "/tour/?lang=en#invoice-organizer")
        for selector, filename in ((".bio a[download]", "Gary-Portfolio-EN.pdf"), ("#casebook", "Gary-Projects-EN.pdf")):
            expect(el(selector)).to_have_attribute("href", "/" + filename)
            assert download(page, selector) == Path(filename).read_bytes()
        page.evaluate("Object.defineProperty(navigator, 'clipboard', {value: undefined})")
        el("#copyLink").click()
        expect(el("#shareUrl")).to_have_value("https://garyy.top/?lang=en")
        expect(el("#shareUrl")).to_be_focused()
        expect(el("#openPack")).to_be_hidden()
        fits(page, width)
    finally:
        page.unroute(script)


def search_privacy(page, base):
    """An old external choice cannot send a later search outside the site."""
    el = navigate(page, base, "/tools/")
    page.evaluate("localStorage.setItem('garyy_search_engine','google')")
    page.reload()
    expect(el("#engine")).to_have_value("site")
    # Capture calls at the browser boundary, without contacting a search provider.
    page.evaluate("() => { window.attempts=[]; window.open=(...args)=>window.attempts.push(args) }")
    query = el("#query")
    query.fill("private & test")
    query.press("Enter")
    assert page.evaluate("window.attempts") == []
    el("#engine").select_option("baidu")
    expect(el("#tagline")).to_contain_text("百度")
    assert page.evaluate("window.attempts") == []
    query.press("Enter")
    assert page.evaluate("window.attempts") == [
        ["https://www.baidu.com/s?wd=private%20%26%20test", "_blank", "noopener,noreferrer"]
    ]
    query.press("Escape")
    expect(el("#engine")).to_have_value("site")
    expect(query).to_have_value("")
    assert page.evaluate("localStorage.getItem('garyy_search_engine')") == "google"
    page.evaluate("localStorage.removeItem('garyy_search_engine')")


def library(page, base, width):
    search_privacy(page, base)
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
    expect(el("#sample")).to_be_enabled(timeout=15000)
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


def expect_lunar_texture(page, selector):
    # At a bright phase the textured disk has craters at the equator.
    # An enabled button alone could mask a permanently missing projection.
    page.wait_for_function("""selector => {
        const c = document.querySelector(selector);
        const line = c.getContext('2d').getImageData(c.width/4, c.height/2, c.width/3, 1).data;
        const reds = new Set();
        for (let n = 0; n < line.length; n += 4) reds.add(line[n]);
        return reds.size > 34;
    }""", arg=selector, polling=120, timeout=18000)


def moon(page, base, width):
    el = navigate(page, base, "/tools/moon/#2026-06-25")
    expect(el("#date")).to_have_value("2026-06-25")
    expect(el("#light")).to_have_text("82.6%")
    expect(el("#grid button")).to_have_count(30)
    expect(el("#save")).to_be_enabled(timeout=20000)
    expect_lunar_texture(page, "#night canvas")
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
    original = re.findall(r"#[0-9A-F]{6}", el("#swatches").text_content())
    el("#format").select_option("HSL")
    expect(el("#sample")).to_contain_text("hsl(")
    fits(page, width)
    css = download(page, "#export").decode()
    assert "--palette-1: hsl(" in css and "--palette-7:" in css
    # Render the exported CSS in the browser, independently of the palette converter.
    rendered = page.evaluate("""colors => {
        const ctx = document.createElement('canvas').getContext('2d', {willReadFrequently:true});
        return colors.map(color => {
            if (!CSS.supports('color', color)) throw Error(color);
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, 1, 1);
            const bytes = ctx.getImageData(0, 0, 1, 1).data.slice(0, 3);
            return '#' + Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('').toUpperCase();
        });
    }""", re.findall(r"hsl\([^)]+\)", css))
    assert len(original) == 7 and rendered == original, (original, rendered)
    assert png_size(download(page, "#saveCard"))[0] == 1200
    el(".remove").click()
    el("#lake").click()
    expect(el("#lake")).to_have_attribute("aria-pressed", "true")
    el("#format").select_option("HEX")
    # Four flat colors. The one-pixel stripe falls between sample columns,
    # and the white area is usually excluded by photo quantization.
    raw = page.evaluate("""() => {
      const c=document.createElement('canvas');
      c.width=c.height=40;
      const ctx=c.getContext('2d');
      ctx.fillStyle='#0923bf';
      ctx.fillRect(0,0,40,40);
      ctx.fillStyle='#fff';
      ctx.fillRect(30,0,10,40);
      ctx.fillStyle='#efaa16';
      ctx.fillRect(0,0,5,40);
      ctx.fillStyle='#d71a76';
      ctx.fillRect(9,0,1,40);
      return c.toDataURL().split(',')[1];
    }""")
    # A screenshot follows the upload path, without reading the system clipboard.
    handled = page.evaluate("""raw => {
        const data=new DataTransfer();
        data.setData("text/plain", "ordinary text");
        const paste=()=>{
            // Firefox ignores clipboardData passed to the event constructor.
            const event=new ClipboardEvent("paste",{bubbles:true,cancelable:true});
            Object.defineProperty(event,"clipboardData",{value:data});
            return document.body.dispatchEvent(event);
        };
        const textIgnored=paste();
        const png=Uint8Array.from(atob(raw),c=>c.charCodeAt(0));
        data.items.add(new File([png],"screenshot.png",{type:"image/png"}));
        return textIgnored && !paste();
    }""", raw)
    assert handled
    expect(el("#sample")).to_contain_text("#0923BF")
    expect(el("#status")).to_have_text("粘贴的图片")
    expect(el("#lake")).to_have_attribute("aria-pressed", "false")
    expect(el("#count option:checked")).to_have_text("最多 6 色")
    expected = ["#0923BF", "#FFFFFF", "#EFAA16", "#D71A76"]
    expect(el(".chip")).to_have_count(len(expected))
    assert re.findall(r"#[0-9A-F]{6}", download(page, "#export").decode()) == expected
    el("#photo").set_input_files({"name": "blue.png", "mimeType": "image/png", "buffer": b64decode(raw)})
    expect(el("#status")).to_have_text("blue.png")
    expect(el("#sample")).to_contain_text("#0923BF")
    el("#count").select_option("8")
    expect(el(".chip")).to_have_count(len(expected))
    page.once("dialog", lambda dialog: dialog.dismiss())
    el("#lang").click()
    expect(el("#sample")).to_contain_text("#0923BF")


def palette_fallback(browser, base, width):
    """Keep sampling and exports available when only the quantizer fails to load."""
    page = browser.new_page(viewport={"width": width, "height": 844}, has_touch=width <= 760,
                            service_workers="block")
    page.route("**/assets/vendor/color-thief-*.js", lambda route: route.abort())
    try:
        el = navigate(page, base, "/tools/photo-palette/")
        expect(el("#status")).to_contain_text("网格取色")
        expect(el(".chip")).to_have_count(6)
        grid = re.findall(r"#[0-9A-F]{6}", el("#swatches").text_content())
        el("#count").select_option("4")
        expect(el(".chip")).to_have_count(4)
        el("#pick").press("ArrowRight")
        sample = el("#sample span").text_content()
        el("#pin").click()
        expect(el(".remove")).to_have_count(1)
        assert "--palette-1: " + sample + ";" in download(page, "#export").decode()
        assert png_size(download(page, "#saveCard"))[0] == 1200
        fits(page, width)

        # The guided example must work with the same six samples as the full tool.
        el = navigate(page, base, "/tour/#photo-palette")
        expect(el("#method")).to_contain_text("网格取色")
        expect(el("#failure")).to_be_hidden()
        expect(el("#chips button")).to_have_count(6)
        assert [chip.get_attribute("title")[-7:] for chip in el("#chips button").all()] == grid
        el("#sampler").click(position={"x": 13, "y": 14})
        expect(el("#hex")).to_have_text(re.compile(r"^#[0-9A-F]{6}$"))
        fits(page, width)
    finally:
        page.close()


def invoices(page, base, width):
    el = navigate(page, base, "/tools/invoice-organizer/#demo")
    expect(el("#zip")).to_be_enabled(timeout=20000)
    expect(el(".entry")).to_have_count(3)
    expect(el("#summary")).to_contain_text(re.compile(r"1,?600\.50"))
    amounts = [
        ("Subtotal: 100.00\nTax: 13.00\nTotal: 113.00", "113.00"),
        ("Sub-total 875.00\nGrand total: CNY 900.00", "900.00"),
        ("Sub total: 680.00\nTax total: 18.25", ""),
        ("Total: 150.00\nTotal: 500.00", ""),
        ("Total: 9.999", ""),
        ("Total: 9.99 USD", ""),
        ("Total: 9.99 CNY", "9.99"),
        ("Total amount: 1,280.00\nTotal: 1280.00", "1280.00"),
        ("价税合计（小写）￥-1,234.56", "-1234.56"),
        ("价 税 合 计：\n￥ 0.00", "0.00"),
    ]
    parsed = page.evaluate("texts => texts.map(text => InvoiceCore.parseText(text).amount)",
                           [text for text, _ in amounts])
    assert parsed == [amount for _, amount in amounts], parsed
    dates = [
        ("Due Date: 2026-05-09\nInvoice Date: 2026-04-09", "2026-04-09"),
        ("服务日期：2025-03-01\n开 票 日 期：2025 年 3 月 7 日", "2025-03-07"),
        ("发票号码：00001001\n开票日期：2026-06-1\n2 × 300", "2026-06-01"),
        ("开票时间：\n２０２４年２月２９日 10:01", "2024-02-29"),
        ("Issue Date:\n2024/2/29\n开具日期：2024.02.29", "2024-02-29"),
        ("Invoice Date: 2026-05-01\nIssue Date: 2026-05-02", ""),
        ("Due Date: 2026-03-07", ""),
        ("Date 2026-01-07\nService Date: 2026-01-04", "2026-01-07"),
        ("Invoice Date: 2026-02-29\nDate: 2026-02-28", ""),
        ("Date: 2026-06-121", ""),
        ("2026-07-08", "2026-07-08"),
        ("2026-07-08\n2026-07-09", ""),
    ]
    parsed = page.evaluate("texts => texts.map(text => InvoiceCore.parseText(text).date)",
                           [text for text, _ in dates])
    assert parsed == [date for _, date in dates], parsed
    invoice_ids = [
        ("Invoice No. 00001001\n2 x 25.00", "00001001"),
        ("Invoice\nNumber:\r\n00001001\r\n5 x 10.00", "00001001"),
        ("发票号码：\n００００１００２\n票据号码：00001002", "00001002"),
        ("发票号: 00001003 2026-06-12", "00001003"),
        ("发票号码：00112233445566778899", "00112233445566778899"),
        ("Invoice #: 001122334455667788990", ""),
        ("发票号码：1234567\n2", ""),
        ("Invoice No. 00001005\n发票号码：00001006", ""),
    ]
    parsed = page.evaluate("texts => texts.map(text => InvoiceCore.parseText(text).number)",
                           [text for text, _ in invoice_ids])
    assert parsed == [number for _, number in invoice_ids], parsed
    numbers = el('.entry input[type="text"]')
    assert [a.input_value() for a in numbers.all()] == ["00001001", "00001002", "00001003"]
    for same_number in ("00001002", "００００１００２", "0000 1002", "００００　1002"):
        numbers.first.fill(same_number)
        expect(numbers.first).to_have_value(same_number)
        expect(el('.entry input[type="text"][aria-invalid="true"]')).to_have_count(2)
        expect(el("#zip")).to_be_disabled()
        expect(el("#csv")).to_be_disabled()
    expect(el("#review")).to_contain_text("重复")
    el("#review").press("Enter")
    expect(numbers.first).to_be_focused()
    expect(numbers.first).to_have_attribute("aria-invalid", "true")
    page.once("dialog", lambda dialog: dialog.dismiss())
    el("#lang").click()
    expect(el("#review")).to_contain_text("重复")
    numbers.first.fill("００００ １００１")
    numbers.first.blur()
    expect(numbers.first).to_have_value("00001001")
    numbers.last.fill("００１１２２３３４４　５５６６７７８８９９")
    numbers.last.blur()
    expect(numbers.last).to_have_value("00112233445566778899")
    amount = el('.entry input[type="number"]').first
    amount.fill("")
    expect(el("#csv")).to_be_disabled()
    el("#firstIssue").click()
    expect(amount).to_be_focused()
    expect(amount).to_be_in_viewport()
    amount.fill("96.55")
    expect(el("#firstIssue")).to_be_disabled()
    expect(el("#review")).to_be_hidden()
    expect(amount).to_have_attribute("aria-invalid", "false")
    expect(el("#summary")).to_contain_text(re.compile(r"1,?600\.55"))
    fits(page, width)
    data = download(page, "#csv")
    assert "00001001" in data.decode("utf-8-sig") and b"96.55" in data
    assert b'"=""00112233445566778899"""' in data
    with ZipFile(BytesIO(download(page, "#zip"))) as archive:
        assert archive.testzip() is None
        assert archive.read("发票台账.csv") == data
        assert any("_00112233445566778899_" in p for p in archive.namelist())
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



def tour_startup(browser, base, width):
    """An unavailable entry module or import must not leave a permanent spinner."""
    touch = width <= 760
    page = browser.new_page(viewport={"width": width, "height": 568 if touch else 900},
                            has_touch=touch, service_workers="block")
    page.add_init_script("Object.defineProperty(window, 'localStorage', {get(){throw Error('off')}})")
    path = "/tour/?lang=en#invoice-organizer"
    # A missing shared header script must not prevent the examples from starting.
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/assets/kit.js*", lambda route: route.abort())
    el = navigate(page, base, path)
    expect(el("#csv")).to_be_enabled(timeout=25000)
    expect(el("#title")).to_have_text("Invoice Organizer")
    expect(el("#project")).to_have_attribute("href", base + "/tools/invoice-organizer/?lang=en#demo")
    expect(el("#prev svg")).to_be_visible()
    el("#prev").click()
    expect(el("#chips button")).to_have_count(6)
    expect(el("#title")).to_have_text("Photo Palette")
    fits(page, width)
    assert not errors, errors
    page.unroute("**/assets/kit.js*")
    page.goto("about:blank")  # A hash change alone would reuse the loaded modules.

    blocked = "**/tour/samples.js*" if touch else "**/tour/tour.js*"
    page.route(blocked, lambda route: route.abort())
    el = navigate(page, base, path)
    expect(el("#loading")).to_be_hidden()
    expect(el("#next")).to_be_hidden()
    expect(el("#reloadTour")).to_have_accessible_name("Retry tour")
    expect(el("#reloadTour")).to_be_in_viewport(ratio=1)
    targets = [a.evaluate("a => a.href") for a in el("#reel a").all()]
    assert targets == [base + "/tools/" + url for url in (
        "moon/?lang=en#2026-06-25", "photo-palette/?lang=en",
        "invoice-organizer/?lang=en#demo", "zhouyi/?lang=en#gua-3")]
    fits(page, width)
    page.unroute(blocked)
    if touch:
        el("#reloadTour").tap()
    else:
        el("#reloadTour").press("Enter")
    expect(el("#csv")).to_be_enabled(timeout=25000)
    expect(el("#title")).to_have_text("Invoice Organizer")
    expect(el("#unavailable")).to_be_hidden()
    expect(page).to_have_url(base + path)
    page.close()


def tour(page, base, width):
    """The guided examples share logic with the tools and keep state between slides."""
    el = navigate(page, base, "/tour/#moon")

    def scene(name):
        expect(el(".scene." + name)).to_be_visible(timeout=25000)
        expect(el(".scene:visible")).to_have_count(1)
        expect(el("#reel [aria-current]")).to_have_count(1)
        path = el("#source").get_attribute("href")
        assert Path(path.split("/blob/main/")[1]).is_file()
        assert el("#demo").evaluate("e => e.scrollHeight <= e.clientHeight+1")
        fits(page, width)

    scene("night")
    expect(el("#fraction")).to_have_text("82.6%")
    assert not page.evaluate(r"""performance.getEntriesByType('resource')
        .some(r => /lroc\.webp|projection\.js|pdf\.min|book\.js|color-thief/.test(r.name))""")
    el("#day").press("ArrowRight")
    expect(el("#project")).to_have_attribute("href", base + "/tools/moon/#2026-06-26")
    expect_lunar_texture(page, ".orbit canvas")
    el("#next").click()
    scene("palette")
    expect(el("#chips button")).to_have_count(6)
    before = el("#hex").text_content()
    el("#sampler").click(position={"x": 13, "y": 14})
    expect(el("#hex")).not_to_have_text(before)
    expect(el("#hex")).to_have_text(re.compile(r"^#[0-9A-F]{6}$"))
    el("#sampler").press("ArrowRight")
    assert page.url.endswith("#photo-palette")
    assert float(el("#ratio").text_content().split(":")[0]) >= 4.5
    sample = el("#hex").text_content()
    if width == 390:
        # A landscape crop must keep the exact source pixel under the picker.
        original = page.viewport_size
        for size in ({"width": 844, "height": 390}, original):
            page.set_viewport_size(size)
            page.evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
            expect(el("#hex")).to_have_text(sample)
            assert el("#spot").evaluate("""spot => {
                const {left, right, top, bottom} = spot.parentElement.getBoundingClientRect();
                const {x, y, width, height} = spot.getBoundingClientRect();
                return x+width/2>=left && x+width/2<=right && y+height/2>=top && y+height/2<=bottom;
            }""")
    el('#reel a[href="#photo-palette"]').press("ArrowRight")
    scene("ledger")
    expect(el("#sum")).to_have_text(re.compile(r"¥1,?600\.50"))
    numbers = el("#demo tbody input")
    first = numbers.first
    first.fill("00112233")
    numbers.last.fill("00001007")
    # A long paste must never become a different, exportable eight-digit ID.
    first.select_text()
    page.keyboard.insert_text("00998877665544332211")
    expect(first).to_have_value("00998877665544332211")
    expect(first).to_have_attribute("aria-invalid", "true")
    expect(el("#verdict")).to_contain_text("8 位")
    expect(el("#csv")).to_be_disabled()
    el("#duplicate").click()
    expect(first).to_have_value("00112233")
    expect(el("#csv")).to_be_enabled()
    el("#duplicate").click()
    expect(el('#demo input[aria-invalid="true"]')).to_have_count(2)
    expect(el("#csv")).to_be_disabled()
    el("#duplicate").click()
    expect(first).to_have_value("00112233")
    expect(numbers.last).to_have_value("00001007")
    first.fill("123")
    expect(el("#csv")).to_be_disabled()
    first.fill("01234567")
    expect(el("#csv")).to_be_enabled()
    el("#duplicate").click()
    expect(el("#csv")).to_be_disabled()
    el("#duplicate").click()
    expect(first).to_have_value("01234567")
    data = download(page, "#csv").decode("utf-8-sig")
    assert len(data.splitlines()) == 4 and "01234567" in data and "00001007" in data and "1280.00" in data
    el("#next").click()
    scene("classic")
    expect(el("#character")).to_have_text("屯")
    el('#lines button[data-index="0"]').click()
    expect(el("#project")).to_have_attribute("href", base + "/tools/zhouyi/#gua-8")
    expect(el("#character")).to_have_text("比")
    el("#prev").click()
    expect(first).to_have_value("01234567")
    if width <= 760:
        page.evaluate("scrollTo(0, document.documentElement.scrollHeight)")
    el('#reel a[href="#photo-palette"]').click()
    expect(el("#hex")).to_be_visible()
    expect(el("#hex")).to_have_text(sample)
    if width <= 760:
        page.wait_for_function("document.querySelector('.headline').getBoundingClientRect().top >= -1")
    el('#reel a[href="#moon"]').click()
    expect(el("#day")).to_be_visible()
    expect(el("#day")).to_have_value("26")
    el("#prev").click()
    expect(el("#character")).to_be_visible()
    expect(el("#character")).to_have_text("比")
    el("#reset").click()
    expect(el("#character")).to_have_text("屯")
    navigate(page, base, "/tour/?lang=en&ref=test#photo-palette")
    scene("palette")
    expect(el("#title")).to_have_text("Photo Palette")
    expect(el("#note")).to_have_attribute("href", base + "/work/photo-palette/?lang=en")
    el("#lang").click()
    expect(el("#title")).to_have_text("照片取色")
    # Share only the selected language and project, never other query parameters.
    page.evaluate("Object.defineProperty(navigator, 'clipboard', {value: undefined})")
    el("#share").click()
    expect(el("#transfer")).to_have_value("https://garyy.top/tour/?lang=zh-CN#photo-palette")
    page.keyboard.press("Escape")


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
        expect(el(".tool-card")).to_have_count(12)
        el("#showMore").click()
        expect(el(".tool-card")).to_have_count(24)
        expect(el(".btn-visit").nth(12)).to_be_focused()
        expect(el(".btn-visit").nth(12)).to_be_in_viewport()
        favorites = el("#btnFavorites")
        favorites.click()
        favorites.click()
        expect(el(".tool-card")).to_have_count(24)
        # The fixed return button can line up with any row while scrolling.
        # Leave room for the entire tap target and its 6px focus outline.
        el("#more").scroll_into_view_if_needed()
        top = el("#backTop")
        expect(top).to_be_visible()
        edge = el(".btn-fav-card, .badge, #showMore, #showAll").evaluate_all(
            "items => Math.max(...items.map(item => item.getBoundingClientRect().right))"
        )
        assert top.bounding_box()["x"] - edge >= 6, (page.viewport_size, edge)
        top.click()
        expect(el("#searchInput")).to_be_focused()
        expect(top).to_be_hidden()
        el("#showAll").click()
        expect(el(".btn-visit").nth(24)).to_be_focused()
        expect(el(".btn-visit").nth(24)).to_be_in_viewport()
        urls = el(".btn-visit").evaluate_all("links => links.map(link => link.href)")
        assert len(urls) == len(set(urls)) == 90
        assert all(link.startswith("https://") for link in urls)
        el("#searchInput").fill("ChatGPT")
        expect(el(".tool-card:visible").first).to_contain_text("ChatGPT")
        el(".btn-fav-card").first.click()
        # A different catalog search should not hide saved tools. Changes
        # inside Favorites must not replace the view we return to.
        el("#searchInput").fill("Cursor")
        coding = el(".category-tab").nth(2)
        coding.click()
        el('[data-sort="name"]').click()
        favorites.press("Enter")
        expect(el("#searchInput")).to_have_value("")
        expect(el(".btn-visit")).to_have_text(["ChatGPT"])
        el("#searchInput").fill("GPT")
        el('[data-sort="free"]').click()
        coding.click()
        expect(el("#emptyState h2")).to_have_text("没有匹配的收藏")
        expect(el("#resetFilters")).to_have_text("查看全部收藏")
        el("#resetFilters").press("Enter")
        expect(favorites).to_have_attribute("aria-pressed", "true")
        expect(el("#searchInput")).to_have_value("")
        expect(el(".btn-visit")).to_have_text(["ChatGPT"])
        expect(el(".btn-visit")).to_be_focused()
        expect(el(".btn-visit")).to_be_in_viewport()
        favorites.press("Enter")
        expect(favorites).to_be_focused()
        expect(el("#searchInput")).to_have_value("Cursor")
        expect(coding).to_have_attribute("aria-pressed", "true")
        expect(el('[data-sort="name"]')).to_have_attribute("aria-pressed", "true")
        expect(el(".btn-visit")).to_have_text(["Cursor"])
        favorites.click()
        expect(el(".tool-card")).to_have_count(1)
        el(".btn-fav-card").press("Enter")
        expect(el("#btnFavorites")).to_be_focused()
        expect(el("#btnFavorites")).to_be_in_viewport()
        expect(el("#emptyState")).to_be_visible()
        expect(el("#resetFilters")).to_have_text("查看全部工具")
        el("#resetFilters").click()
        expect(el(".tool-card")).to_have_count(12)
        ai_favorites_focus(page)
        ai_without_mast(page)
        ai_directory_recovery(page, urls)


def ai_directory_recovery(page, urls):
    """The embedded catalog stays navigable if the directory script fails."""
    el = page.locator
    saved = el("#favCount").inner_text()
    script = "**/ai-tool-nav/directory.js*"
    page.route(script, lambda route: route.abort())
    try:
        page.goto(page.url)
        expect(el("#searchInput")).to_be_hidden()
        expect(el("#btnFavorites")).to_be_hidden()
        expect(el("#basic summary")).to_have_count(9)
        links = el("#basic a")
        assert sorted(links.evaluate_all("links => links.map(a => a.href)")) == sorted(urls)
        expect(el('#basic a[target="_blank"][rel~="noopener"][rel~="noreferrer"]')).to_have_count(len(urls))
        el("#basic summary").first.press("Enter")
        expect(links.first).to_be_visible()
        fits(page, page.viewport_size["width"])
    finally:
        page.unroute(script)
    el("#retryDirectory").press("Enter")
    expect(el(".tool-card")).to_have_count(12)
    expect(el("#basic")).to_be_hidden()
    expect(el("#basic a")).to_have_count(0)
    expect(el("#favCount")).to_have_text(saved)


def ai_without_mast(page):
    """A failed header script must not prevent the directory from rendering."""
    script = "**/assets/kit.js*"
    page.route(script, lambda route: route.abort())
    try:
        page.goto(page.url)
        el = page.locator
        expect(el("#theme")).to_have_count(0)
        expect(el(".tool-back a")).to_have_attribute("href", "/tools/")
        expect(el(".tool-card")).to_have_count(12)
        el("#showMore").press("Enter")
        expect(el(".btn-visit").nth(12)).to_be_focused()
        el("#searchInput").fill("Cursor")
        expect(el(".btn-visit")).to_have_text(["Cursor"])
        heart = el(".btn-fav-card")
        expect(heart.locator("svg")).to_be_visible()
        heart.press("Enter")
        expect(heart).to_have_attribute("aria-pressed", "true")
    finally:
        page.unroute(script)


def ai_favorites_focus(page):
    """A background tab can remove an earlier favorite or the focused one."""
    el = page.locator
    el('[data-sort="heat"]').click()
    other = page.context.new_page()
    try:
        other.goto(page.url)
        hearts = other.locator(".btn-fav-card")
        for i in range(9):
            hearts.nth(i).click()
        expect(el("#favCount")).to_have_text("9")
        page.bring_to_front()
        el("#btnFavorites").click()
        links = el(".btn-visit")
        links.nth(4).focus()
        links.nth(4).evaluate("link => link.scrollIntoView({block: 'start'})")
        # The same link moves up one slot, then its neighbor takes its place.
        # Enter must still visit a website, never remove another favorite.
        for removed, remaining in [(0, 8), (4, 7)]:
            hearts.nth(removed).click()
            expect(links).to_have_count(remaining)
            expect(links.nth(3)).to_be_focused()
            expect(links.nth(3)).to_be_in_viewport(ratio=1)
        el(".btn-fav-card").last.press("Enter")
        expect(el(".btn-fav-card").last).to_be_focused()

        # A background update can also hide a focused results control.
        other.locator("#showAll").click()
        ids = other.locator(".tool-card").evaluate_all("cards => cards.map(c => +c.dataset.id)")

        def sync(count):
            other.evaluate("ids => localStorage.setItem('ai_tool_nav_favs', JSON.stringify(ids))", ids[:count])
            expect(el("#favCount")).to_have_text(str(count))

        page.bring_to_front()
        sync(25)
        el("#showAll").focus()
        sync(24)
        expect(el("#showMore")).to_be_focused()
        sync(12)
        expect(el(".tool-name").last).to_be_focused()
        expect(el(".tool-name").last).to_be_in_viewport(ratio=1)
        page.keyboard.press("Tab")
        expect(links.last).to_be_focused()
        sync(0)
        el("#resetFilters").focus()
        sync(1)
        expect(el(".tool-name").first).to_be_focused()
        page.keyboard.press("Tab")
        expect(links.first).to_be_focused()
    finally:
        other.close()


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
    for test in (portfolio, library, moon, palette, invoices, book, tour):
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



def offline(browser, base, width, *, local=False):
    """Install on a fresh origin. Only the homepage is visited before saving."""
    context = browser.new_context(
        viewport={"width": width, "height": 844}, service_workers="allow",
        reduced_motion="reduce", locale="zh-CN", has_touch=width < 761)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("requestfailed", lambda req: errors.append((req.failure, req.url)))
    page.set_default_timeout(15000)
    el = navigate(page, base, "/#offline")
    status = el("#packStatus")
    expect(status).to_have_attribute("data-state", "empty", timeout=18000)
    fits(page, width)
    # A direct link can close in place. A footer visit gets its own Back
    # step, even when the page is already at a section of the portfolio.
    dialog, trigger = el("#offlinePack"), el("#openPack")
    el("#closePack").click()
    expect(page).to_have_url(base + "/")
    el(".bio .filled").click()
    expect(page).to_have_url(base + "/#work")
    trigger.click()
    expect(dialog).to_be_visible()
    expect(page).to_have_url(base + "/#offline")
    page.go_back()
    expect(dialog).to_be_hidden()
    expect(page).to_have_url(base + "/#work")
    expect(trigger).to_be_focused()
    expect(trigger).to_be_in_viewport()
    page.go_forward()
    expect(dialog).to_be_visible()
    page.keyboard.press("Escape")
    expect(dialog).to_be_hidden()
    expect(page).to_have_url(base + "/#work")
    trigger.click()
    expect(status).to_have_attribute("data-state", "empty", timeout=18000)
    assert not page.evaluate("caches.has('garyy-offline-showcase')")
    # Simulate a previous visit before screenshot paste was available. The
    # old document must not hide the updated tool in the new offline pack.
    page.evaluate("""async () => {
        const name = (await caches.keys()).find(key => key.startsWith('garyy-tools-'));
        if (!name) throw new Error('Missing runtime cache');
        const cache = await caches.open(name);
        await cache.put('/tools/photo-palette/', new Response('<p>Old palette</p>', {
            headers: {'Content-Type': 'text/html', Date: new Date(0).toUTCString()}
        }));
    }""")
    el("#savePack").click()
    expect(status).to_have_attribute("data-state", "ready", timeout=100000)
    expect(el("#startTour")).to_be_visible()
    files = page.evaluate("""async () => {
        const cache = await caches.open('garyy-offline-showcase');
        return (await cache.keys()).map(r => r.url);
    }""")
    assert all(url.startswith(base + "/") and "/api/" not in url for url in files)
    print("Saved", len(files), "public files", flush=True)
    # Close the first tab and discard the network, including before the first
    # visit to each project. No online visit can warm an accidental dependency.
    el("#closePack").click()

    # A newly started worker can miss the browser's emulated offline flag.
    # Also reject every outbound network request, including the worker's own
    # fetches. Responses served directly from Cache Storage stay available.
    def disconnect(route):
        route.abort("internetdisconnected")

    context.route("**/*", disconnect)
    context.set_offline(True)
    fresh = context.new_page()
    fresh.on("pageerror", lambda error: errors.append(str(error)))
    fresh.on("requestfailed", lambda req: errors.append((req.failure, req.url)))
    page.close()
    page = fresh
    page.set_default_timeout(14000)
    for name, path in [("Gary-Portfolio.pdf", "/"), ("Gary-Portfolio-EN.pdf", "/?lang=en")]:
        navigate(page, base, path)
        expect(page.locator("#casebook")).to_be_hidden()
        assert download(page, ".bio a[download]") == Path(name).read_bytes()
    for lang, title in [("en", "Release rehearsal"), ("zh-CN", "交付演练")]:
        el = navigate(page, base, f"/?lang={lang}#offline")
        expect(el("#packStatus")).to_have_attribute("data-state", "ready")
        expect(el("#savePack")).to_be_disabled()
        if width < 761:
            page.set_viewport_size({"width": 320, "height": 568})
            expect(el("#savePack")).to_be_in_viewport(ratio=0.99)
            page.set_viewport_size({"width": width, "height": 844})
        assert el("#offlinePack").evaluate("d => d.scrollWidth <= d.clientWidth")
        entry = el("#offlinePack .demo-links a").first
        expect(entry).to_be_in_viewport()
        expect(entry.locator("b")).to_have_text(title)
        if width < 761:
            entry.tap()
        else:
            entry.press("Enter")
        expect(page).to_have_url(base + f"/work/delivery/?lang={lang}")
        expect(el("h1")).to_have_text(title)
        expect(el("#lab")).to_be_visible()
    page.locator('input[name="pack"][value="2"]').check()
    page.locator("#advance").click()
    page.locator('input[name="key"][value="2"]').check()
    page.locator("#advance").click()
    expect(page.locator("#promote")).to_be_disabled()
    page.locator("#rollback").click()
    expect(page.locator("#download")).to_be_visible()
    assert not errors, errors
    for path in ["moon", "invoice-organizer", "photo-palette", "zhouyi"]:
        study = navigate(page, base, "/work/" + path + "/")
        study(".showcase img").evaluate("i => i.decode()")
        fits(page, width)
        live_preview(page, path, width)
    for test in (tour, moon, palette, invoices, book):
        print("Offline", width, test.__name__, flush=True)
        test(page, base, width)
        assert not errors, errors
    el = navigate(page, base, "/tools/mansions/")
    expect(el("h1")).to_have_text("暂时离线")
    context.unroute("**/*", disconnect)
    context.set_offline(False)
    el("#retry").click()
    expect(el("h1")).to_have_text("二十八宿")
    if local:
        # The saved copy can bridge a transient service failure. A real
        # removal should still lead to the server's 404.
        response = page.goto(base + "/work/moon/?test=503")
        assert response.ok and response.from_service_worker
        expect(el(".pitch h1")).to_have_text("月相历")
        assert page.goto(base + "/work/moon/?test=404").status == 404
    el = navigate(page, base, "/#offline")
    expect(el("#packStatus")).to_have_attribute("data-state", "ready")
    el("#removePack").click()
    expect(el("#packStatus")).to_have_attribute("data-state", "empty")
    assert not page.evaluate("caches.has('garyy-offline-showcase')")
    assert not errors, errors
    context.close()


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--browser", default="chromium", choices=["chromium", "firefox", "webkit"])
    parser.add_argument("--widths", default="390,1440")
    parser.add_argument("--base", help="Run against a deployment instead of starting a local server")
    parser.add_argument("--executable", help="Optional path to a local browser binary")
    parser.add_argument("--sweep", action="store_true", help="Also exercise each of the other 19 tools")
    parser.add_argument("--offline", action="store_true", help="Test saving, using and removing the offline demos")
    args = parser.parse_args()
    with serve(args.base) as origin, sync_playwright() as engine:
        app = getattr(engine, args.browser).launch(executable_path=args.executable)
        try:
            for w in args.widths.split(","):
                if args.offline:
                    offline(app, origin, int(w), local=not args.base)
                else:
                    tour_startup(app, origin, int(w))
                    palette_fallback(app, origin, int(w))
                    run(app, origin, int(w), args.sweep)
            print("PASS", args.browser, app.version, args.widths)
        finally:
            app.close()
