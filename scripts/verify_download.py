"""End-to-end: click 'Descargar imagen (PNG)' and verify the downloaded file."""
import os
import struct
from playwright.sync_api import sync_playwright

FIELDS = [
    ('input[placeholder="Ej. BBVA, Banorte, Santander..."]', "BBVA"),
    ('input[placeholder="Ej. Maison Dorée SA de CV"]', "Maison Dorée Eventos SA de CV"),
    ('input[placeholder="18 dígitos"]', "012180012345678905"),
    ('input[placeholder="Número de cuenta"]', "0123456789"),
    ('input[placeholder="16 dígitos"]', "4111111111111111"),
]

def png_size(path):
    with open(path, "rb") as f:
        data = f.read(33)
    assert data[:8] == b"\x89PNG\r\n\x1a\n", "not a PNG"
    w, h = struct.unpack(">II", data[16:24])
    return w, h

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1440, "height": 950})
        page.goto("http://localhost:3000", wait_until="networkidle", timeout=60000)
        page.get_by_role("button", name="Datos Bancarios").click()
        page.wait_for_timeout(2000)
        for selector, value in FIELDS:
            page.locator(selector).fill(value)
            page.wait_for_timeout(100)
        page.wait_for_timeout(600)

        out = "/home/z/my-project/download/descarga-ejemplo.png"
        with page.expect_download(timeout=20000) as dl_info:
            page.get_by_role("button", name="Descargar imagen (PNG)").click()
        dl = dl_info.value
        print("suggested filename:", dl.suggested_filename)
        dl.save_as(out)
        print("size bytes:", os.path.getsize(out))
        print("png dims:", png_size(out))
        browser.close()

if __name__ == "__main__":
    main()
    print("OK")
