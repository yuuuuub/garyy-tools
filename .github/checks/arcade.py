"""Run from the repository root with Python and Playwright."""
from argparse import ArgumentParser

from playwright.sync_api import expect, sync_playwright
from portfolio import serve


def fly(page, points, won):
    page.bring_to_front()
    page.locator("#start").tap()
    expect(page.locator("#pause")).to_be_visible()
    # Place a ship at the finish or at its last collision. Let the real frame
    # loop settle the run and write the score, without a 45 second wait.
    page.evaluate("""([points, won]) => {
        score = points
        elapsed = won ? 44.99 : 12
        lives = 1
        objects = won ? [] : [{x, y: .85, bad: true}]
    }""", [points, won])
    expect(page.locator("#start")).to_be_focused()
    expect(page.locator("h2")).to_contain_text("穿越成功" if won else "飞行结束")


def tide(browser, base, width):
    context = browser.new_context(viewport={"width": width, "height": 680}, has_touch=True)
    errors = []
    context.on("page", lambda p: p.on("pageerror", lambda error: errors.append(str(error))))
    first, second = context.new_page(), context.new_page()
    for page in (first, second):
        page.goto(base + "/play/")
        expect(page.locator("#start")).to_be_enabled()
    fly(first, 340, True)
    fly(second, 70, False)
    assert first.evaluate("localStorage.getItem('star-tide.best')") == "340"
    expect(second.locator("#best")).to_contain_text("340")
    expect(second.locator("#result")).to_contain_text("270")
    expect(second.locator("#result")).to_contain_text("12 秒")
    fly(second, 370, True)
    expect(second.locator("#result")).to_contain_text("新纪录")
    expect(first.locator("#best")).to_contain_text("370")
    second.locator("#start").tap()
    second.keyboard.press("Escape")
    expect(second.locator("#result")).to_be_hidden()
    expect(second.locator("#start")).to_have_text("继续飞行")
    first.evaluate("localStorage.removeItem('star-tide.best')")
    expect(second.locator("#best")).to_have_text("最高分 0")
    # Refusing storage must not prevent play or lose this page's best.
    first.add_init_script("Object.defineProperty(window, 'localStorage', {get(){throw Error('off')}})")
    first.reload()
    fly(first, 80, False)
    fly(first, 30, False)
    expect(first.locator("#best")).to_contain_text("80")
    assert not errors, errors
    context.close()


def prism(browser, base, width):
    page = browser.new_page(viewport={"width": width, "height": 768}, has_touch=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda req: errors.append(req.url)
            if req.method != "GET" or not req.url.startswith(base + "/") else None)
    el = page.locator
    page.goto(base + "/tools/")
    el('a[href="#arcade"]').tap()
    expect(el("#arcade")).to_be_in_viewport()
    el('#arcade a[href="/play/prism/"]').tap()
    expect(el("#choose")).to_be_enabled()
    el("#guide").tap()
    expect(el("#info")).to_be_visible()
    page.keyboard.press("Escape")
    el(".mirror").last.tap()
    el("#undo").tap()
    expect(el("#moves")).to_have_text("0")
    el(".mirror").last.tap()
    el("#reset").tap()
    expect(el("#moves")).to_have_text("0")
    for index in range(1, 13):
        expect(el("#level")).to_contain_text(f"{index:02d} /")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        for step in range(int(el("#par").inner_text())):
            el("#hint").tap()
            expect(el(".cue")).to_be_focused()
            if step % 2 == 0:
                page.keyboard.press("Enter")
            else:
                el(".cue").tap()
            expect(el("#moves")).to_have_text(str(step + 1))
        expect(el("#next")).to_be_focused()
        el("#next").tap()
    expect(el("#list .cleared")).to_have_count(12)
    page.reload()
    el("#choose").tap()
    expect(el("#list .cleared")).to_have_count(12)
    assert not errors, errors
    page.close()


def arcade_search(browser, base, width):
    page = browser.new_page(viewport={"width": width, "height": 760}, has_touch=True)
    el = page.locator
    page.goto(base + "/tools/")
    query = el("#query")
    search = el("#arcade a:visible")
    expect(el("#count")).to_have_text("23")
    for term, url in [("折光", "/play/prism/"), ("Star Tide", "/play/"), ("ＰＲＩＳＭ", "/play/prism/")]:
        query.fill(term)
        expect(el("#empty")).to_be_hidden()
        expect(search).to_have_count(1)
        expect(search).to_have_attribute("href", url)
        expect(el("#count")).to_have_text("01")
    for term in ["网页游戏", "小游戏", "游戏厅", "game"]:
        query.fill(term)
        expect(search).to_have_count(2)
    query.fill("zhe guang")
    expect(search).to_have_count(1)
    assert page.url == base + "/tools/"
    query.press("Enter")
    expect(page).to_have_url(base + "/play/prism/")
    page.goto(base + "/tools/?q=arcade&lang=en")
    expect(search).to_have_count(2)
    expect(el("#count")).to_have_text("02")
    expect(el("#random")).to_be_enabled()
    el('[data-tab="1"]').click()
    query.fill("Prism")
    expect(el("#empty")).to_be_visible()
    expect(search).to_have_count(0)
    el('a[href="#arcade"]').tap()
    expect(search).to_have_count(2)
    expect(query).to_have_value("Prism")
    el('[data-tab="0"]').click()
    query.fill("zz-no-such-match")
    expect(el("#empty")).to_be_visible()
    expect(search).to_have_count(0)
    query.fill("星潮")
    query.press("Enter")
    expect(page).to_have_url(base + "/play/?lang=en")
    page.close()


def arcade_language(browser, base, width):
    page = browser.new_page(viewport={"width": width, "height": 736}, has_touch=True)
    el = page.locator
    page.add_init_script("Object.defineProperty(window, 'localStorage', {get(){throw Error('off')}})")
    page.goto(base + "/play/?lang=en")
    expect(el("html")).to_have_attribute("lang", "en")
    expect(el("#start")).to_have_text("Start flight")
    el("#start").tap()
    expect(el("#pause")).to_have_text("Pause")
    page.keyboard.press("Escape")
    expect(el("#start")).to_have_text("Resume")
    el("#start").tap()
    page.evaluate("lives=1; objects=[{x, y:.85, bad:true}]")
    expect(el("h2")).to_contain_text("Game over")
    expect(el("#start")).to_have_text("Play again")
    expect(el("#life")).to_have_attribute("aria-label", "Lives left: 0")
    expect(el("#best")).to_have_text("Page best 0")
    el("header a").tap()
    expect(page).to_have_url(base + "/tools/?lang=en#arcade")
    expect(el("#arcade")).to_be_in_viewport()
    el('#arcade a[href*="prism"]').tap()
    expect(el("#back")).to_contain_text("Arcade")
    el("#back").tap()
    expect(page).to_have_url(base + "/tools/?lang=en#arcade")
    expect(el("#arcade")).to_be_in_viewport()
    page.close()


def prism_retry(browser, base, width):
    page = browser.new_page(viewport={"width": width, "height": 568}, has_touch=True)
    el = page.locator
    page.add_init_script("Object.defineProperty(window, 'localStorage', {get(){throw Error('off')}})")
    # The module graph never starts if even one dependency is unavailable.
    page.route("**/play/prism/optics.mjs*", lambda route: route.abort(), times=1)
    url = base + "/play/prism/?lang=en"
    page.goto(url)
    retry = el("#retry")
    expect(retry).to_be_visible()
    expect(el("html")).to_have_attribute("lang", "en")
    expect(el("#back")).to_have_js_property("href", base + "/tools/?lang=en#arcade")
    expect(retry).to_have_accessible_name("Try again")
    expect(retry).to_be_in_viewport(ratio=1)
    expect(el("#hint")).to_be_hidden()
    retry.tap()
    expect(page).to_have_url(url)
    expect(el("#choose")).to_be_enabled()
    expect(el("#hint")).to_have_accessible_name("Hint")
    el("#hint").tap()
    expect(el(".cue")).to_be_focused()
    page.close()


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--base")
    parser.add_argument("--browser", choices=["chromium", "webkit", "firefox"], default="chromium")
    parser.add_argument("--executable")
    parser.add_argument("--widths", default="320,390,1440")
    parser.add_argument("--game", choices=["all", "tide", "prism", "arcade_search", "arcade_language", "prism_retry"], default="all")
    args = parser.parse_args()
    with serve(args.base) as origin, sync_playwright() as pw:
        browser = getattr(pw, args.browser).launch(executable_path=args.executable)
        for w in args.widths.split(","):
            for game in (tide, prism, arcade_search, arcade_language, prism_retry):
                if args.game in ("all", game.__name__):
                    game(browser, origin, int(w))
                    print("PASS", game.__name__, args.browser, w, flush=True)
        browser.close()
