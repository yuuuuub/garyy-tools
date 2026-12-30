"""Walk through both release decisions with synthetic data and no backend."""
from argparse import ArgumentParser

from playwright.sync_api import expect, sync_playwright
from portfolio import download, fits, serve


def run(browser, base, width, english):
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
    el(".rehearsal").click()
    expect(el("#lab")).to_be_visible()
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
    print("PASS", width, "en" if english else "zh", flush=True)
    context.close()


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--base")
    parser.add_argument("--browser", choices=["chromium", "firefox", "webkit"], default="chromium")
    parser.add_argument("--executable")
    args = parser.parse_args()
    with serve(args.base) as origin, sync_playwright() as pw:
        app = getattr(pw, args.browser).launch(executable_path=args.executable)
        run(app, origin, 390, False)
        run(app, origin, 1440, True)
        app.close()
