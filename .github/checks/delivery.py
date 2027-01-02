"""Walk through both release decisions with synthetic data and no backend."""
from argparse import ArgumentParser

from playwright.sync_api import expect, sync_playwright
from portfolio import download, fits, serve


def retry_without_storage(browser, base):
    page = browser.new_page(viewport={"width": 320, "height": 568}, has_touch=True,
                            service_workers="block")
    page.add_init_script("Object.defineProperty(window, 'localStorage', {get(){throw Error('off')}})")
    # A failed import prevents the whole rehearsal from starting.
    page.route("**/work/delivery/model.mjs*", lambda route: route.abort(), times=1)
    url = base + "/work/delivery/?lang=en"
    page.goto(url)
    el = page.locator
    expect(el("#lab")).to_be_hidden()
    expect(el("#failure")).to_be_visible()
    expect(el("#retry")).to_have_accessible_name("Try again")
    offline = el("#failure").get_by_role("link", name="Check offline copy")
    expect(offline).to_have_js_property("href", base + "/?lang=en#offline")
    for link in [el("#retry"), offline]:
        expect(link).to_be_in_viewport(ratio=1)
        assert link.bounding_box()["height"] >= 44
    fits(page, 320)
    el("#retry").tap()
    expect(page).to_have_url(url)
    expect(el("#lab")).to_be_visible()
    expect(el("#failure")).to_be_hidden()
    expect(el("#step")).to_have_text("Which build will run?")
    page.close()
    print("PASS 320 en retry without storage", flush=True)


def run(browser, base, width, english, *, block_header=False):
    touch = width < 760
    context = browser.new_context(viewport={"width": width, "height": 800}, has_touch=touch,
                                  reduced_motion="reduce", service_workers="block")
    page = context.new_page()
    page.set_default_timeout(10000)
    issues = []
    page.on("pageerror", lambda error: issues.append(str(error)))
    page.on("request", lambda req: issues.append(req.url)
            if req.method != "GET" or not req.url.startswith((base + "/", "blob:", "data:")) else None)
    el = page.locator
    page.goto(base + ("/?lang=en#work" if english else "/#work"))
    if block_header:
        page.route("**/assets/kit.js*", lambda route: route.abort())
    el(".rehearsal").click()
    expect(el("#lab")).to_be_visible()
    if block_header:
        expect(el("#theme")).to_have_count(0)
        expect(el("#failure")).to_be_hidden()
        expect(el("html")).to_have_attribute("lang", "en" if english else "zh-CN")
        expect(el("h1")).to_have_text("Release rehearsal" if english else "交付演练")
        back = base + ("/?lang=en#work" if english else "/#work")
        expect(el(".meta a").first).to_have_js_property("href", back)
    expect(el("#advance")).to_be_disabled()
    expect(el("#verdict")).to_contain_text("amd64")
    fits(page, width)
    el('[name="pack"][value="1"]').check()
    expect(el("#verdict")).to_contain_text("driver" if english else "驱动")
    expect(el("#advance")).to_be_disabled()
    page.keyboard.press("ArrowDown")
    expect(el("#advance")).to_be_enabled()
    el("#advance").click()
    expect(el("#step")).to_be_focused()
    expect(el("#verdict")).to_contain_text("E-02")
    el('[name="key"][value="1"]').check()
    expect(el("#verdict")).to_contain_text("E-03")
    expect(el("#advance")).to_be_disabled()
    el('[name="key"][value="2"]').check()
    expect(el("#verdict")).to_contain_text("4 / 4")
    expect(el("tr.lost")).to_have_count(0)
    fits(page, width)
    el("#advance").click()
    expect(el("#promote")).to_be_disabled()
    expect(el("tr.lost")).to_contain_text("E-06")
    # Three receipts for three probes, but only two unique IDs.
    el("#duplicate").check()
    expect(el("#promote")).to_be_disabled()
    expect(el("tr.lost")).to_have_count(2)
    expect(el("tr.lost").first).to_contain_text("Received twice" if english else "收到 2 次")
    expect(el("#verdict")).to_contain_text("E-05")
    expect(el("#verdict")).to_contain_text("E-06")
    expect(el("#verdict")).to_contain_text("3 receipts" if english else "3 条回执")
    el("#fault").uncheck()
    expect(el("tr.lost")).to_contain_text("E-05")
    expect(el("#promote")).to_be_disabled()
    el("#fault").check()
    el("#rollback").click()
    expect(el("tr.lost")).to_have_count(0)
    report = download(page, "#download").decode("utf-8-sig")
    assert "E-05 · P2 · 2.1 DUP · 2.0 OK" in report
    assert "E-06 · P0 · 2.1 MISS · 2.0 OK" in report
    assert "2.1-arm64" in report and "3 / 3" in report
    assert ("deduplication on retry" if english else "重试时的去重逻辑") in report
    fits(page, width)
    el("#alternate").click()
    expect(el("#fault")).not_to_be_checked()
    expect(el("#duplicate")).not_to_be_checked()
    el("#promote").click()
    report = download(page, "#download").decode("utf-8-sig")
    assert "MISS" not in report and "DUP" not in report and "2.1 OK" in report
    el("#previous").click()
    expect(el("#promote")).to_be_enabled()
    el("#fault").check()
    expect(el("#promote")).to_be_disabled()
    el("#restart").click()
    expect(el('[name="pack"][value="0"]')).to_be_checked()
    expect(el("#advance")).to_be_disabled()
    assert not issues, issues
    print("PASS", width, "en" if english else "zh", "without header" if block_header else "standard", flush=True)
    context.close()


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--base")
    parser.add_argument("--browser", choices=["chromium", "firefox", "webkit"], default="chromium")
    parser.add_argument("--executable")
    args = parser.parse_args()
    with serve(args.base) as origin, sync_playwright() as pw:
        app = getattr(pw, args.browser).launch(executable_path=args.executable)
        retry_without_storage(app, origin)
        run(app, origin, 390, False)
        run(app, origin, 390, True, block_header=True)
        run(app, origin, 1440, True)
        app.close()
