"""Build the five-page application PDFs from the summary and the live print styles."""
from argparse import ArgumentParser
from io import BytesIO
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright
from pypdf import PdfReader, PdfWriter

from portfolio import serve


def build(browser, base, english):
    suffix = "-EN" if english else ""
    title = "Gary · Project portfolio" if english else "Gary · 项目作品集"
    output = Path("Gary-Projects" + suffix + ".pdf")
    book = PdfWriter()
    book.add_metadata({"/Title": title, "/Author": "Gary"})
    book.append("Gary-Portfolio" + suffix + ".pdf", outline_item="Overview" if english else "作品总览")
    context = browser.new_context(viewport={"width": 1440, "height": 900}, service_workers="block")
    page = context.new_page()
    page.add_init_script("window.print = () => window.printReady = true")
    page.goto(base + "/")
    paths = page.locator(".summary a").evaluate_all("links => links.map(a => a.pathname)")
    assert len(paths) == 4
    for path in paths:
        page.goto(base + path + ("?lang=en" if english else ""))
        heading = page.locator(".pitch h1").inner_text()
        page.locator("#printNote").click()
        page.wait_for_function("window.printReady && document.querySelector('.print-address svg')")
        page.evaluate("document.fonts.ready")
        page.locator(".showcase img").evaluate("image => image.decode()")
        # Keep all PDF annotations on the public domain even on a local build.
        page.evaluate("""() => {
          for (const a of document.links) {
            if (a.origin === location.origin) a.href = "https://garyy.top" + a.pathname + a.search + a.hash;
          }
        }""")
        sheet = PdfReader(BytesIO(page.pdf(prefer_css_page_size=True, tagged=True)))
        assert len(sheet.pages) == 1, (path, len(sheet.pages))
        book.append(sheet, outline_item=heading, import_outline=False)
    context.close()
    book.compress_identical_objects()
    data = BytesIO()
    book.write(data)
    result = PdfReader(data)
    assert len(result.pages) == len(result.outline) == 5
    for i, sheet in enumerate(result.pages):
        links = {ref.get_object()["/A"]["/URI"] for ref in sheet.get("/Annots", [])}
        assert links and all(urlsplit(link).hostname in {"garyy.top", "github.com"} for link in links)
        if i:
            assert any(paths[i - 1] in link and link.endswith("#preview") for link in links)
            assert any("/blob/main/tools/" in link for link in links)
    output.write_bytes(data.getvalue())
    print(output, output.stat().st_size, "bytes,", len(result.pages), "pages")


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--executable", help="Optional path to a local Chromium binary")
    args = parser.parse_args()
    with serve(None) as origin, sync_playwright() as engine:
        with engine.chromium.launch(executable_path=args.executable) as app:
            for en in [False, True]:
                build(app, origin, en)
