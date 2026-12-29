"""Browser smoke for individual/batch management, using simulated WhatsApp only."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import os
root=Path(__file__).resolve().parent.parent
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH","/usr/bin/chromium"),args=["--no-sandbox"])
    page=browser.new_page(viewport={"width":1024,"height":768})
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.add_init_script((root/"tests/mock-wa.js").read_text()+"""
const originalSend=chrome.runtime.sendMessage;
globalThis.cleanupCalls=[];
chrome.runtime.sendMessage=async msg=>{
 if(msg.type==='CRM_SCHEDULE')return {ok:true,rows:[]};
 if(['ARCHIVE_CHAT','UNARCHIVE_CHAT','DELETE_CHAT'].includes(msg.command)){
  cleanupCalls.push(msg);
  return {ok:true,account:msg.payload.account,key:msg.payload.key,action:msg.command};
 }
 return originalSend(msg);
};
""")
    page.goto((root/"crm.html").as_uri())
    expect(page.locator("#connText")).to_have_text("WhatsApp conectado")
    page.locator('[data-view="pipeline"]').click()
    card=page.locator('[data-stage="new"] [data-cleanup-key]').first
    card.click()
    expect(page.locator("#cleanupDialog")).to_be_visible()
    page.locator('#cleanupSubmit').click()
    expect(page.locator("#cleanupFeedback")).to_contain_text("1 concluído")
    page.locator("#closeCleanup").click()
    expect(page.locator('[data-stage="new"] [data-cleanup-key]')).to_have_count(0)
    page.locator("#hiddenContacts").click()
    expect(page.locator("#hiddenRows")).to_contain_text("Ignorado")
    page.locator('[data-restore-contact]').first.click()
    expect(page.locator("#hiddenFeedback")).to_contain_text("reexibido")
    page.locator("#closeHidden").click()
    page.locator('[data-lane-select="new"]').check()
    page.locator("#bulkCleanup").click()
    page.locator('input[name=cleanupAction][value=delete]').check()
    expect(page.locator("#cleanupSubmit")).to_be_disabled()
    page.locator("#cleanupConfirm").check()
    expect(page.locator("#cleanupSubmit")).to_be_enabled()
    page.locator("#cleanupSubmit").click()
    expect(page.locator("#cleanupFeedback")).to_contain_text("1 concluído")
    assert page.evaluate("cleanupCalls.length===1 && cleanupCalls[0].payload.confirmDelete===true")
    assert not errors, errors
    print("UI cleanup OK")
    browser.close()
