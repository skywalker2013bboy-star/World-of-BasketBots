import http.server
import json
import os
import socketserver
import sys
import threading
import time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, "qa")
os.makedirs(SHOTS, exist_ok=True)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)
    def log_message(self, format, *args):
        pass


def start_server():
    httpd = socketserver.TCPServer(("127.0.0.1", 0), QuietHandler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, port


url_arg = sys.argv[1] if len(sys.argv) > 1 else None
server = None
if url_arg:
    url = url_arg
else:
    server, port = start_server()
    url = f"http://127.0.0.1:{port}/index.html"

console_errors = []
page_errors = []
failed_reqs = []

with sync_playwright() as p:
    chrome_path = "/usr/bin/google-chrome" if os.path.exists("/usr/bin/google-chrome") else None
    browser = p.chromium.launch(
        executable_path=chrome_path,
        headless=True,
        args=[
            "--use-gl=angle",
            "--use-angle=swiftshader",
            "--enable-webgl",
            "--ignore-gpu-blocklist",
        ],
    )
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: page_errors.append(str(e)))
    page.on("requestfailed", lambda r: failed_reqs.append(f"{r.url}: {r.failure}"))
    page.on("response", lambda r: failed_reqs.append(f"{r.status} {r.url}") if r.status >= 400 else None)

    page.goto(url, wait_until="domcontentloaded", timeout=30000)

    # 1. Verify canonical Made by Game Scientists splash
    time.sleep(0.55)
    splash_visible = page.evaluate("""() => {
      const el = document.getElementById('gs-madeby-splash');
      return !!el && !el.classList.contains('gsMadeByDone');
    }""")

    # Wait for splash to finish & game engine to mount
    page.wait_for_function("() => window.__BASKETBOTS__ && document.getElementById('gs-madeby-splash').classList.contains('gsMadeByDone')", timeout=15000)
    time.sleep(0.45)

    # Verify basketball is actively spinning on menu & grayed-out 1v1 placeholder exists
    s1 = page.evaluate("() => window.__BASKETBOTS__.getState()")
    time.sleep(0.35)
    s2 = page.evaluate("() => window.__BASKETBOTS__.getState()")
    ball_spin_delta = abs(s2["ballRotY"] - s1["ballRotY"])
    quickmatch_disabled = page.evaluate("() => !!document.getElementById('bb-quickmatch-btn')?.disabled")

    # 2. Capture Main Menu screenshot
    page.screenshot(path=os.path.join(SHOTS, "02_menu.png"))

    # 3. Click PLAY -> Character Select (10 scarf variants + Custom Character Creator)
    page.click("#bb-play-btn")
    time.sleep(0.35)
    roster_chip_count = page.evaluate("() => document.querySelectorAll('#bb-roster-grid .bb-bot-chip').length")
    # Click 5th roster chip (Gold Titan), then switch to Custom Creator and customize!
    page.click("#bb-roster-grid .bb-bot-chip:nth-child(5)")
    time.sleep(0.2)
    page.click("#bb-tab-custom")
    time.sleep(0.2)
    page.fill("#bb-cust-name", "GIO STAR")
    page.click("#bb-cust-scarves .bb-color-swatch:nth-child(6)")
    time.sleep(0.25)
    page.screenshot(path=os.path.join(SHOTS, "02b_char_select.png"))

    # Click TIP OFF! 5V5
    page.click("#bb-tipoff-btn")
    time.sleep(0.85)

    # 4. Verify Analog Joystick replaces D-pad & responds to pointer drag!
    dpad_count = page.evaluate("() => document.querySelectorAll('.bb-dpad, .bb-dpad-btn').length")
    joy_box = page.locator("#bb-joystick").bounding_box()
    assert joy_box is not None, "Analog joystick #bb-joystick not found!"
    cx = joy_box["x"] + joy_box["width"] / 2
    cy = joy_box["y"] + joy_box["height"] / 2
    page.mouse.move(cx, cy)
    page.mouse.down()
    page.mouse.move(cx + 28, cy - 10, steps=4)
    time.sleep(0.15)
    joy_drag_state = page.evaluate("() => window.__BASKETBOTS__.getState()")
    page.mouse.up()

    # 5. Active 5v5 gameplay: move, combo, pass auto-switch, call-for-pass, loose-ball poke, special move
    page.keyboard.down("KeyD")
    time.sleep(0.45)
    page.keyboard.press("KeyC")
    time.sleep(0.25)
    page.keyboard.up("KeyD")
    play_state = page.evaluate("() => window.__BASKETBOTS__.getState()")
    page.screenshot(path=os.path.join(SHOTS, "03_gameplay.png"))

    # Test Pass auto-switches control to receiver
    before_pass_bot = play_state["humanBotId"]
    page.keyboard.press("KeyE")
    time.sleep(0.18)
    after_pass_bot = page.evaluate("() => window.__BASKETBOTS__.getState().humanBotId")
    pass_switched = (before_pass_bot != after_pass_bot)

    # Test Call-for-Pass
    page.evaluate("() => window.__BASKETBOTS__.giveBallToTeammate()")
    time.sleep(0.1)
    page.evaluate("() => window.__BASKETBOTS__.triggerCallForPass()")
    time.sleep(0.15)
    call_pass_holder = page.evaluate("() => window.__BASKETBOTS__.getState().holder")

    # Test Enemy Loose-Ball Poke
    page.evaluate("() => { window.__BASKETBOTS__.positionForDunk(); window.__BASKETBOTS__.triggerEnemyPokeLoose(); }")
    time.sleep(0.1)
    after_poke_holder = page.evaluate("() => window.__BASKETBOTS__.getState().holder")

    # Test Special Move trigger
    page.evaluate("() => window.__BASKETBOTS__.fillHypeAndTriggerSpecial()")
    time.sleep(0.15)
    after_special_hype = page.evaluate("() => window.__BASKETBOTS__.getState().hype")

    # 6. Trigger Slow-Mo Close-Up Fire Dunk (shocked players, gasping crowd, blazing fire ball!)
    page.evaluate("() => window.__BASKETBOTS__.positionForDunk()")
    time.sleep(0.15)
    page.keyboard.down("ShiftLeft")
    page.keyboard.down("Space")
    time.sleep(0.68)
    dunk_charge_state = page.evaluate("() => window.__BASKETBOTS__.getState()")
    page.screenshot(path=os.path.join(SHOTS, "04_slowmo_fire_dunk.png"))

    # Release Space -> complete Fire Dunk, score +2, verify timeScale returns cleanly to 1.0!
    page.keyboard.up("Space")
    page.keyboard.up("ShiftLeft")
    time.sleep(0.85)
    post_dunk_state = page.evaluate("() => window.__BASKETBOTS__.getState()")

    browser.close()

if server:
    server.shutdown()

assertions = {
    "splash_visible": splash_visible,
    "ball_spinning": ball_spin_delta > 0.3,
    "quickmatch_disabled": quickmatch_disabled,
    "roster_10_variants": roster_chip_count == 10,
    "no_dpad": dpad_count == 0,
    "joystick_drag_works": abs(joy_drag_state["padDir"]["x"]) > 0.4,
    "custom_bot_applied": play_state["humanBotName"] == "GIO STAR",
    "pass_auto_switch": pass_switched,
    "call_for_pass_launched": call_pass_holder is None,
    "enemy_poke_knocked_loose": after_poke_holder is None,
    "special_triggered": after_special_hype == 0,
    "jumbotron_present": play_state["hasJumbotron"] is True,
    "crowd_stickmen_present": play_state["crowdCount"] >= 40,
    "music_started": play_state["musicPlaying"] is True,
    "teammates_spread": play_state["teammateSpread"]["avg"] > 3.0,
    "dunk_slowmo_active": dunk_charge_state["chargeActive"] and dunk_charge_state["chargeIsDunk"],
    "dunk_fire_ball": dunk_charge_state["ballOnFire"] is True,
    "dunk_crowd_gasping": dunk_charge_state["crowdState"] == "gasp",
    "dunk_shocked_players": dunk_charge_state["shockedCount"] >= 1,
    "dunk_scored_2": post_dunk_state["score"]["blue"] >= 2,
    "timescale_restored": abs(post_dunk_state["timeScale"] - 1.0) < 0.05,
}

report = {
    "url": url,
    "assertions": assertions,
    "ball_spin_delta": round(ball_spin_delta, 3),
    "teammate_spread": play_state["teammateSpread"],
    "post_dunk_score": post_dunk_state["score"],
    "post_dunk_timescale": round(post_dunk_state["timeScale"], 3),
    "console_errors": console_errors,
    "page_errors": page_errors,
    "failed_reqs": failed_reqs,
}
print(json.dumps(report, indent=2))
failed_asserts = [k for k, v in assertions.items() if not v]
if console_errors or page_errors or failed_reqs or failed_asserts:
    print("FAILED ASSERTIONS:", failed_asserts, file=sys.stderr)
    sys.exit(1)
