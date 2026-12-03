"""Verify quotation image + PDF share UI end-to-end with Playwright."""
import asyncio
from playwright.async_api import async_playwright

BASE = "http://localhost:3000"
OUT = "/home/z/my-project/scripts"

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        page = await browser.new_page(viewport={"width": 1440, "height": 900})

        # 1. Load app and go to quotations
        await page.goto(BASE, wait_until="networkidle")
        await page.get_by_role("button", name="Cotizaciones", exact=False).first.click()
        await page.wait_for_timeout(1200)
        await page.screenshot(path=f"{OUT}/q1-quotations-page.png")

        # 2. Open share dropdown
        share = page.locator('button[title="Compartir cotización"]').first
        await share.click()
        await page.wait_for_timeout(600)
        await page.screenshot(path=f"{OUT}/q2-share-menu.png")
        menu_text = await page.locator('[role="menu"]').inner_text()
        print("MENU:\n" + menu_text)

        # 3. Open image dialog
        await page.get_by_role("menuitem", name="Imagen de la cotización").click()
        await page.wait_for_timeout(1500)  # canvas draws after settings fetch
        await page.screenshot(path=f"{OUT}/q3-image-dialog.png")

        # 4. Extract canvas as PNG
        canvas = page.locator('[role="dialog"] canvas').first
        n = await canvas.count()
        print("canvas count:", n)
        if n:
            data = await canvas.evaluate("el => el.toDataURL('image/png')")
            import base64
            with open(f"{OUT}/cotizacion-COT-00001.png", "wb") as f:
                f.write(base64.b64decode(data.split(",")[1]))
            w = await canvas.evaluate("el => el.width")
            h = await canvas.evaluate("el => el.height")
            print(f"canvas size: {w}x{h}")

        # 5. Close dialog, check PDF menu item exists
        await page.keyboard.press("Escape")
        await page.wait_for_timeout(400)
        await share.click()
        await page.wait_for_timeout(400)
        has_pdf = await page.get_by_role("menuitem", name="Descargar PDF").count()
        print("PDF menu item present:", has_pdf)
        await page.screenshot(path=f"{OUT}/q4-menu-full.png")

        await browser.close()
        print("OK")

asyncio.run(main())
