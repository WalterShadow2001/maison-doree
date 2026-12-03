"""Verify the banking tab: fill fields, extract the generated canvas image at full
resolution, and take a full-page screenshot of the UI."""
import base64
import sys
from playwright.sync_api import sync_playwright

OUT_IMAGE = "/home/z/my-project/download/bank-image-render.png"
OUT_PAGE = "/home/z/my-project/download/banking-final-page.png"

FIELDS = [
    ('input[placeholder="Ej. BBVA, Banorte, Santander..."]', "BBVA"),
    ('input[placeholder="Ej. Maison Dorée SA de CV"]', "Maison Dorée Eventos SA de CV"),
    ('input[placeholder="18 dígitos"]', "012180012345678905"),
    ('input[placeholder="Número de cuenta"]', "0123456789"),
    ('input[placeholder="16 dígitos"]', "4111111111111111"),
    ('textarea[placeholder^="Ej. Transferencias"]', "Transferencias al correo pagos@maisondoree.mx. Enviar comprobante por WhatsApp."),
]

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1440, "height": 950})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto("http://localhost:3000", wait_until="networkidle", timeout=60000)
        page.get_by_role("button", name="Datos Bancarios").click()
        page.wait_for_timeout(2000)

        for selector, value in FIELDS:
            loc = page.locator(selector)
            loc.fill(value)
            page.wait_for_timeout(120)

        page.wait_for_timeout(800)

        # Extract the canvas as a full-resolution PNG
        data_url = page.evaluate("() => document.querySelector('canvas').toDataURL('image/png')")
        assert data_url.startswith("data:image/png;base64,"), "unexpected data URL"
        with open(OUT_IMAGE, "wb") as f:
            f.write(base64.b64decode(data_url.split(",", 1)[1]))

        # UI screenshot (scrolled to top)
        page.evaluate("window.scrollTo(0, 0)")
        page.wait_for_timeout(300)
        page.screenshot(path=OUT_PAGE, full_page=True)

        # Canvas dimensions
        dims = page.evaluate("() => { const c = document.querySelector('canvas'); return [c.width, c.height]; }")
        print("canvas-dims:", dims)

        # Verify download button exists and is visible
        btn = page.get_by_role("button", name="Descargar imagen (PNG)")
        print("download-button-visible:", btn.is_visible())

        if errors:
            print("PAGE-ERRORS:", errors[:5])
        else:
            print("no page errors")
        browser.close()

if __name__ == "__main__":
    try:
        main()
        print("OK")
    except Exception as e:
        print("FAILED:", e)
        sys.exit(1)
