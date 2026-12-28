from playwright.sync_api import sync_playwright

BASE = "https://8765-ioxnilz31r4o6x9zj23tu-141658ce.sg1.manus.computer"
OUT = "/home/ubuntu/particle-behaviour/shots/final-live.png"

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/chromium",
                                args=["--no-sandbox", "--disable-gpu", "--use-gl=swiftshader"])
    page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
                            user_agent="Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36")
    page.goto(BASE + "/index.html?stage=formed", wait_until="networkidle", timeout=60000)
    page.wait_for_timeout(1800)
    print("phase:", page.evaluate("window.__pbPhase"))
    page.screenshot(path=OUT)
    browser.close()
print("saved", OUT)
