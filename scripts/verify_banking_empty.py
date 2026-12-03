"""Verify empty state render + API save round-trip."""
import json
import urllib.request
import base64
from playwright.sync_api import sync_playwright

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1440, "height": 950})
        page.goto("http://localhost:3000", wait_until="networkidle", timeout=60000)
        page.get_by_role("button", name="Datos Bancarios").click()
        page.wait_for_timeout(2500)

        # Empty state: canvas should contain the placeholder message
        data_url = page.evaluate("() => document.querySelector('canvas').toDataURL('image/png')")
        with open("/home/z/my-project/download/bank-image-empty.png", "wb") as f:
            f.write(base64.b64decode(data_url.split(",", 1)[1]))
        dims = page.evaluate("() => { const c = document.querySelector('canvas'); return [c.width, c.height]; }")
        print("empty-canvas-dims:", dims)

        # API round-trip: save fields, reload, confirm persistence
        req = urllib.request.Request(
            "http://localhost:3000/api/banking",
            method="PUT",
            headers={"Content-Type": "application/json"},
            data=json.dumps({
                "fields": {
                    "name": "BBVA",
                    "accountHolder": "Maison Dorée Eventos SA de CV",
                    "clabe": "012180012345678905",
                    "accountNumber": "0123456789",
                    "cardNumber": "4111111111111111",
                    "notes": "Transferencias al correo pagos@maisondoree.mx. Enviar comprobante por WhatsApp.",
                }
            }).encode(),
        )
        with urllib.request.urlopen(req) as r:
            put = json.loads(r.read().decode())
        print("PUT ok:", put.get("ok"), "| image key present:", "image" in put)

        with urllib.request.urlopen("http://localhost:3000/api/banking") as r:
            got = json.loads(r.read().decode())
        f = got.get("fields", {})
        print("GET fields name/clabe:", f.get("name"), "/", f.get("clabe"))
        print("GET image key present:", "image" in got)

        # Reload the page: form should load the saved values
        page.reload(wait_until="networkidle")
        page.get_by_role("button", name="Datos Bancarios").click()
        page.wait_for_timeout(2500)
        val = page.locator('input[placeholder="Ej. BBVA, Banorte, Santander..."]').input_value()
        print("form reloaded banco:", val)
        badge = page.get_by_text("Configurado", exact=False)
        print("badge visible:", badge.first.is_visible())
        browser.close()

if __name__ == "__main__":
    main()
    print("OK")
