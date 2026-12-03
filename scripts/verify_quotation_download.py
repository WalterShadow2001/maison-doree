"""Verify PNG download event from the dialog button."""
import asyncio
from playwright.async_api import async_playwright

BASE = "http://localhost:3000"
OUT = "/home/z/my-project/scripts"

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        page = await browser.new_page(viewport={"width": 1440, "height": 900})

        await page.goto(BASE, wait_until="networkidle")
        await page.get_by_role("button", name="Cotizaciones", exact=False).first.click()
        await page.wait_for_timeout(1500)

        await page.locator('button[title="Compartir cotización"]').first.click()
        await page.wait_for_timeout(500)
        await page.get_by_role("menuitem", name="Imagen de la cotización").click()
        await page.wait_for_timeout(2000)

        # Screenshot of dialog
        await page.screenshot(path=f"{OUT}/q3-image-dialog.png")

        # Click Descargar PNG and capture the download event
        async with page.expect_download(timeout=15000) as dl_info:
            await page.get_by_role("button", name="Descargar PNG").click()
        download = await dl_info.value
        path = f"{OUT}/downloaded-{download.suggested_filename}"
        await download.save_as(path)
        print("download suggested filename:", download.suggested_filename)
        print("saved to:", path)

        await browser.close()
        print("OK")

asyncio.run(main())
