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


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--base")
    parser.add_argument("--browser", choices=["chromium", "webkit", "firefox"], default="chromium")
    parser.add_argument("--executable")
    parser.add_argument("--widths", default="320,390,1440")
    args = parser.parse_args()
    with serve(args.base) as origin, sync_playwright() as pw:
        browser = getattr(pw, args.browser).launch(executable_path=args.executable)
        for w in args.widths.split(","):
            tide(browser, origin, int(w))
            print("PASS", args.browser, w, flush=True)
        browser.close()
