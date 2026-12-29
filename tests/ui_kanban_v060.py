"""Run with Chromium installed; all data and sending are simulated."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import os

root=Path(__file__).resolve().parent.parent
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH","/usr/bin/chromium"),args=["--no-sandbox"])
    page=browser.new_page(viewport={"width":1024,"height":768})
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.add_init_script((root/"tests/mock-wa.js").read_text())
    page.goto((root/"crm.html").as_uri())
    expect(page.locator("#connText")).to_have_text("WhatsApp conectado")
    page.locator('[data-view="pipeline"]').click()
    expect(page.locator('[data-stage="new"] [data-select-id]')).to_have_count(1)
    page.locator('[data-lane-select="new"]').check()
    expect(page.locator("#bulkCount")).to_have_text("1 selecionado")
    expect(page.locator('[data-stage="new"] [data-select-id]')).to_be_checked()
    page.locator("#bulkStage").select_option("proposal")
    page.locator("#bulkMove").click()
    expect(page.locator("#bulkDialog")).to_be_visible()
    page.locator("#bulkForm button[type=submit]").click()
    expect(page.locator('[data-stage="proposal"] [data-select-id]')).to_have_count(1)
    page.locator("#pipelineJump").select_option("proposal")
    page.locator('[data-stage="proposal"] [data-move-id]').click()
    page.locator("#moveDestination").select_option("won")
    page.locator("#moveForm button[type=submit]").click()
    expect(page.locator('[data-stage="won"] [data-select-id]')).to_have_count(1)
    page.locator("#pipelineJump").select_option("won")
    assert page.evaluate("document.getElementById('pipeline').scrollLeft > 0")
    assert not errors, errors
    browser.close()
    print("UI Kanban OK: selecionar por coluna, movimentar em lote, mover individualmente, ir para etapa.")
