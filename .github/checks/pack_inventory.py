"""Playwright regression for partial offline presentations. Use a clean context."""
from argparse import ArgumentParser

from playwright.sync_api import expect, sync_playwright
from portfolio import serve


def check(browser, base, width, english):
    context = browser.new_context(viewport={"width": width, "height": 800}, has_touch=True)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(base + ("/?lang=en" if english else "/") + "#offline")
    el = page.locator
    status = el("#packStatus")

    def state(value, timeout=15000):
        expect(status).to_have_attribute("data-state", value, timeout=timeout)

    def inventory(count):
        expect(status).to_contain_text(f"{count} of {total}" if english else f"{count} / {total}")

    state("empty")
    expect(el("#checkPack")).to_be_hidden()
    el("#savePack").click()
    state("ready", timeout=90000)
    total = page.evaluate("""async () => {
        const pack = await caches.open('garyy-offline-showcase')
        return (await pack.keys()).length
    }""")
    inventory(total)
    expect(el("#startTour")).to_be_visible()

    # A failed refresh may keep a complete copy, but not a damaged one.
    def outage(route):
        route.fulfill(status=503, body="Unavailable")

    context.route("**/tour/samples.js*", outage)
    el("#savePack").click()
    state("error", timeout=90000)
    inventory(total)
    expect(el("#startTour")).to_be_visible()

    # Keep the number of cached files unchanged. Only manifest entries count.
    page.evaluate("""async () => {
        const pack = await caches.open('garyy-offline-showcase')
        await pack.delete('/tour/')
        await pack.put('/obsolete/', new Response('old'))
    }""")
    context.set_offline(True)
    el("#checkPack").click()
    state("outdated")
    inventory(total - 1)
    expect(el("#checkPack")).to_be_focused()
    expect(el("#startTour")).to_be_hidden()
    expect(el("#savePack")).to_be_disabled()
    context.set_offline(False)
    el("#savePack").click()
    state("error", timeout=90000)
    inventory(total - 1)
    expect(status).to_contain_text("incomplete" if english else "不完整")
    expect(el("#startTour")).to_be_hidden()

    context.unroute("**/tour/samples.js*", outage)
    el("#savePack").click()
    state("ready", timeout=90000)
    inventory(total)
    expect(el("#startTour")).to_be_visible()
    el("#removePack").click()
    state("empty")
    expect(el("#checkPack")).to_be_hidden()
    assert not errors, errors
    context.close()
    print("PASS", width, "en" if english else "zh", total, "files", flush=True)


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--executable")
    parser.add_argument("--base")
    args = parser.parse_args()
    with serve(args.base) as origin, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.executable)
        check(browser, origin, 390, False)
        check(browser, origin, 1440, True)
        browser.close()
