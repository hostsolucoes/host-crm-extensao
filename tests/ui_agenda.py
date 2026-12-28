"""Browser smoke using mocked WhatsApp, real Chromium DOM and local storage mock."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import os

root = Path(__file__).resolve().parent.parent
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH", "/usr/bin/chromium"), args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 1600, "height": 900})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script((root / "tests/mock-wa.js").read_text())
    page.goto((root / "crm.html").as_uri())
    expect(page.locator("#connText")).to_have_text("WhatsApp conectado", timeout=10000)
    page.locator('[data-key="wa:5511000000000@c.us"]').click()
    expect(page.locator("#newContactOpportunity")).to_be_visible()
    today = page.evaluate("localDate()")
    yesterday = page.evaluate("Commercial.dateKey(new Date(new Date().setDate(new Date().getDate()-1)))")
    tomorrow = page.evaluate("Commercial.dateKey(new Date(new Date().setDate(new Date().getDate()+1)))")
    for title, action, due, unit in [
        ("Venda ERP", "Ligar Bruno", today, "windel"),
        ("Consultoria", "Enviar proposta", tomorrow, "host-90"),
        ("Retorno", "Cobrar retorno", yesterday, "windel"),
        ("Sem data", "Definir reunião", "", "windel"),
    ]:
        page.locator("#newContactOpportunity").click()
        page.locator("#opContactName").fill("Bruno")
        page.locator("#opCompany").fill("Host")
        page.locator("#opTitle").fill(title)
        page.locator("#opAction").fill(action)
        page.locator("#opDue").fill(due)
        page.locator("#opUnit").select_option(unit)
        page.locator("#opportunityForm button[type=submit]").click()
        expect(page.locator("#opportunityDialog")).not_to_be_visible()
    page.locator('[data-view="tasks"]').click()
    expect(page.locator("#agendaDays .agenda-cell")).to_have_count(42)
    expect(page.locator("#taskList")).to_contain_text("Ligar Bruno")
    expect(page.locator("#taskList")).to_contain_text("Host")
    expect(page.locator("#agendaDays .agenda-event.today")).to_contain_text("Ligar Bruno")
    page.locator(f'button.agenda-day-number[data-agenda-date="{tomorrow}"]').click()
    expect(page.locator("#taskList")).to_contain_text("Enviar proposta")
    page.locator('[data-agenda-mode="overdue"]').click()
    expect(page.locator("#taskList")).to_contain_text("Cobrar retorno")
    page.locator("#taskList [data-task]").check()
    expect(page.locator("#taskList")).not_to_contain_text("Cobrar retorno")
    page.locator('[data-agenda-mode="undated"]').click()
    expect(page.locator("#taskList")).to_contain_text("Definir reunião")
    page.locator("#taskList [data-opportunity]").click()
    expect(page.locator("#opTitle")).to_have_value("Sem data")
    page.locator("#opDue").fill(today)
    page.locator("#opportunityForm button[type=submit]").click()
    expect(page.locator("#taskList")).not_to_contain_text("Definir reunião")
    page.locator("#agendaToday").click()
    expect(page.locator("#taskList")).to_contain_text("Definir reunião")
    month = page.locator("#agendaMonth").inner_text()
    page.locator("#agendaNext").click()
    assert page.locator("#agendaMonth").inner_text() != month
    page.locator("#agendaPrev").click()
    expect(page.locator("#agendaMonth")).to_have_text(month)
    page.locator("#agendaToday").click()
    page.locator("#unitFilter").select_option("host-90")
    expect(page.locator("#taskList")).not_to_contain_text("Ligar Bruno")
    page.locator("#unitFilter").select_option("all")
    expect(page.locator("#taskList")).to_contain_text("Ligar Bruno")
    assert page.evaluate("Object.values(testStore['hostCRM.v1'].opportunities).some(o=>o.title==='Retorno'&&o.done)")
    assert not errors, errors
    if os.getenv("AGENDA_SCREENSHOT"):
        page.screenshot(path=os.environ["AGENDA_SCREENSHOT"])
    print("UI agenda OK: calendário, dia, atrasadas, sem data, edição, conclusão, filtro, identificação e persistência.")
    browser.close()
