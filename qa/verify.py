import os, sys, json, time, threading, http.server, socketserver
from playwright.sync_api import sync_playwright

ROOT = "/workspace/gamescientists/games/world-of-basketbots/web-rebuild"
SHOTS = os.path.join(ROOT, "qa")
os.makedirs(SHOTS, exist_ok=True)

TARGET_URL = sys.argv[1] if len(sys.argv) > 1 else None

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)
    def log_message(self, format, *args):
        pass

server = None
if not TARGET_URL:
    socketserver.TCPServer.allow_reuse_address = True
    server = socketserver.TCPServer(("127.0.0.1", 0), QuietHandler)
    port = server.server_address[1]
    t = threading.Thread(target=server.serve_forever, daemon=True)
    t.start()
    TARGET_URL = f"http://127.0.0.1:{port}/index.html"

console_errors = []
page_errors = []
failed_requests = []

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path="/usr/bin/google-chrome",
        headless=True,
        args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"],
    )
    page = browser.new_page(viewport={"width": 1280, "height": 860})
    page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
    page.on("pageerror", lambda err: page_errors.append(str(err)))
    page.on("requestfailed", lambda req: failed_requests.append(f"{req.url} ({req.failure})"))

    page.add_init_script("""
      window.__speechCalls = 0;
      const bump = () => { window.__speechCalls = (window.__speechCalls || 0) + 1; };
      try {
        if (window.speechSynthesis) {
          window.speechSynthesis.speak = function() { bump(); };
        }
      } catch (e) {}
      const Orig = window.SpeechSynthesisUtterance;
      if (Orig) {
        window.SpeechSynthesisUtterance = function(...args) { bump(); return new Orig(...args); };
      }
    """)
    page.goto(TARGET_URL, wait_until="domcontentloaded", timeout=30000)
    time.sleep(0.5)
    page.screenshot(path=os.path.join(SHOTS, "01_splash.png"))

    # Wait for game boot & dismiss splash quickly for testing
    page.wait_for_function("() => Boolean(window.__BASKETBOTS__)", timeout=20000)
    page.evaluate("() => { const s = document.getElementById('gs-madeby-splash'); if (s) s.classList.add('gsMadeByDone'); }")
    page.wait_for_function("() => { const p = document.getElementById('bb-device-picker'); return p && !p.hidden && p.classList.contains('show'); }", timeout=8000)
    time.sleep(0.45)
    picker_info = page.evaluate("""() => {
      const p = document.getElementById('bb-device-picker');
      const mobile = document.getElementById('bb-device-mobile');
      const computer = document.getElementById('bb-device-computer');
      const splash = document.getElementById('gs-madeby-splash');
      return {
        visible: !!(p && !p.hidden && p.classList.contains('show')),
        splashDone: !splash || splash.classList.contains('gsMadeByDone'),
        mobile: !!(mobile && mobile.offsetWidth),
        computer: !!(computer && computer.offsetWidth),
        mobileSvg: !!(mobile && mobile.querySelector('svg')),
        computerSvg: !!(computer && computer.querySelector('svg')),
        suggested: [mobile, computer].filter(b => b && b.classList.contains('suggested')).map(b => b.dataset.device),
        text: p ? p.innerText : '',
      };
    }""")
    page.screenshot(path=os.path.join(SHOTS, "01b_device_picker.png"))
    page.click("#bb-device-mobile")
    page.wait_for_function("() => { const p = document.getElementById('bb-device-picker'); return p && (p.hidden || !p.classList.contains('show')); }", timeout=5000)
    time.sleep(0.45)
    mobile_choice = page.evaluate("() => ({ device: document.body.dataset.device, saved: localStorage.getItem('bb-device-mode'), toggle: (document.getElementById('bb-device-toggle')||{}).textContent, toggleHidden: !!(document.getElementById('bb-device-toggle')||{}).hidden })")
    mobile_controls = page.evaluate("""() => {
      const joy = document.getElementById('bb-joystick');
      const btns = Array.from(document.querySelectorAll('.bb-act-btn'));
      return { device: document.body.dataset.device, joy: !!joy, buttons: btns.length };
    }""")

    # 1. Verify Main Menu: arm-extended spinning ball clear of head + 9 ROUND Game Boy buttons + clouds!
    menu_state = page.evaluate("() => window.__BASKETBOTS__.getState()")
    btn_info = page.evaluate("""() => {
      const btns = Array.from(document.querySelectorAll('.bb-act-btn'));
      return btns.map(b => {
        const r = b.getBoundingClientRect();
        const cs = getComputedStyle(b);
        return { text: b.textContent.replace(/\s+/g, " ").trim(), label: (b.querySelector(".bb-act-lbl")||{}).textContent || "", w: Math.round(r.width), h: Math.round(r.height), br: cs.borderRadius, bg: cs.backgroundImage, x: Math.round(r.x), y: Math.round(r.y) };
      });
    }""")
    page.screenshot(path=os.path.join(SHOTS, "02_menu.png"))
    canvas_box = page.evaluate("""() => {
      const c = document.getElementById('bb-canvas').getBoundingClientRect();
      const shell = document.querySelector('.gsgp-device');
      const cs = shell ? getComputedStyle(shell) : null;
      return { w: c.width, h: c.height, vw: window.innerWidth, vh: window.innerHeight, shellBg: cs ? cs.backgroundImage : "", pills: Array.from(document.querySelectorAll('.bb-pill-btn')).map(b => { const r = b.getBoundingClientRect(); return { t: b.textContent.trim(), x: r.x, y: r.y }; }) };
    }""")

    # 2. Character Select & Custom Creator
    page.click("#bb-play-btn")
    time.sleep(0.45)
    cs_state = page.evaluate("() => window.__BASKETBOTS__.getState()")
    cs_layout = page.evaluate("""() => {
      const tip = document.getElementById('bb-tipoff-btn').getBoundingClientRect();
      const panel = document.querySelector('.bb-cs-panel');
      const cards = document.querySelectorAll('.bb-roster-card').length;
      const tabs = document.querySelectorAll('.bb-tab-btn').length;
      return {
        cards, tabs,
        tipTop: tip.top, tipBottom: tip.bottom, tipLeft: tip.left, tipRight: tip.right,
        vw: window.innerWidth, vh: window.innerHeight,
        panelScroll: panel ? panel.scrollHeight - panel.clientHeight : 0,
        pageScroll: document.documentElement.scrollHeight - window.innerHeight,
      };
    }""")
    page.screenshot(path=os.path.join(SHOTS, "02b_char_select.png"))
    cs_before = page.evaluate("() => window.__BASKETBOTS__.getState()")
    page.click("#bb-wheel-right")
    time.sleep(0.45)
    cs_after = page.evaluate("() => window.__BASKETBOTS__.getState()")
    time.sleep(0.7)
    page.screenshot(path=os.path.join(SHOTS, "02b_char_select.png"))
    emoji_cs = page.evaluate("() => document.body.innerText")

    # 3. 3-Beat Pre-Game Cutscene (Exterior -> Announcers -> Lineup + Randomized Trash Talk)
    page.click("#bb-tipoff-btn")
    time.sleep(0.4)
    page.evaluate("() => window.__BASKETBOTS__.setIntroBeat(1)")
    time.sleep(0.35)
    beat1_state = page.evaluate("() => window.__BASKETBOTS__.getState()")
    page.screenshot(path=os.path.join(SHOTS, "02c_intro_cutscene_ext.png"))

    page.evaluate("() => window.__BASKETBOTS__.setIntroBeat(2)")
    time.sleep(0.35)
    beat2_state = page.evaluate("() => window.__BASKETBOTS__.getState()")
    page.screenshot(path=os.path.join(SHOTS, "02d_intro_cutscene_announcers.png"))

    page.evaluate("() => window.__BASKETBOTS__.setIntroBeat(3)")
    time.sleep(0.45)
    beat3_state = page.evaluate("() => window.__BASKETBOTS__.getState()")
    page.screenshot(path=os.path.join(SHOTS, "02e_intro_cutscene_trashtalk.png"))

    # Skip cleanly into live 5v5 gameplay
    page.click("#bb-skip-cutscene-btn")
    time.sleep(0.55)

    # 4. Live 5v5 Gameplay: verify larger court, spacing, name tags, pass target, buff diagram, dribble bounce!
    page.keyboard.down("KeyD")
    time.sleep(0.75)
    page.keyboard.up("KeyD")
    play_state = page.evaluate("() => window.__BASKETBOTS__.getState()")
    page.screenshot(path=os.path.join(SHOTS, "03_gameplay.png"))
    mobile_play_controls = page.evaluate("""() => {
      const vis = (el) => {
        if (!el) return false;
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return cs.visibility !== 'hidden' && cs.display !== 'none' && r.width > 8 && r.height > 8;
      };
      const left = document.querySelector('.gsgp-slot-left');
      const right = document.querySelector('.gsgp-slot-right');
      const pills = Array.from(document.querySelectorAll('.bb-pill-btn')).map(b => ({ t: b.textContent.trim(), vis: vis(b) }));
      return { left: vis(left), right: vis(right), buttons: document.querySelectorAll('.bb-act-btn').length, pills };
    }""")
    crowd_a = page.evaluate("() => window.__BASKETBOTS__.getState().crowdMetrics")
    time.sleep(0.45)
    crowd_b = page.evaluate("() => window.__BASKETBOTS__.getState().crowdMetrics")
    hype_early = page.evaluate("() => window.__BASKETBOTS__.getState().hype")
    time.sleep(1.3)
    hype_later = page.evaluate("() => window.__BASKETBOTS__.getState().hype")
    stam_before = page.evaluate("() => window.__BASKETBOTS__.getState().stamina")
    page.keyboard.down("ShiftLeft")
    page.keyboard.down("KeyD")
    time.sleep(1.2)
    stam_sprint = page.evaluate("() => window.__BASKETBOTS__.getState().stamina")
    page.keyboard.up("ShiftLeft")
    page.keyboard.up("KeyD")
    time.sleep(3.0)
    stam_regen = page.evaluate("() => window.__BASKETBOTS__.getState().stamina")
    power_fx = page.evaluate("() => window.__BASKETBOTS__.forcePower()")
    time.sleep(0.25)
    page.screenshot(path=os.path.join(SHOTS, "04_power_fx.png"))
    emoji_play = page.evaluate("() => document.body.innerText")
    # Real POWER activation through E and the overlay button, after the meter charges in play.
    page.wait_for_function("() => window.__BASKETBOTS__.getState().hype >= 100", timeout=90000)
    hype_full = page.evaluate("() => window.__BASKETBOTS__.getState().hype")
    page.keyboard.press("KeyE")
    time.sleep(0.2)
    power_key = page.evaluate("() => window.__BASKETBOTS__.getState()")
    page.wait_for_function("() => window.__BASKETBOTS__.getState().hype >= 100", timeout=90000)
    page.locator(".bb-btn-special").dispatch_event("pointerdown")
    time.sleep(0.2)
    power_btn = page.evaluate("() => window.__BASKETBOTS__.getState()")
    speech_calls = page.evaluate("() => window.__speechCalls || 0")
    stamina_bar = page.evaluate("() => { const el = document.getElementById('bb-stamina-fill'); return el ? { w: el.style.width, visible: !!(el.offsetWidth || el.offsetHeight) } : null; }")

    # 5. Intentional Directional Passing test (aim at two distinct directions and confirm distinct exact targets!)
    page.evaluate("() => { window.__BASKETBOTS__.ensureHumanHasBall(); window.__BASKETBOTS__.setAimDir(0, -1); }")
    time.sleep(0.1)
    t_up = page.evaluate("() => window.__BASKETBOTS__.getState().passTargetId")
    page.evaluate("() => window.__BASKETBOTS__.setAimDir(0, 1)")
    time.sleep(0.1)
    t_down = page.evaluate("() => window.__BASKETBOTS__.getState().passTargetId")
    page.evaluate("() => window.__BASKETBOTS__.triggerPass()")
    time.sleep(0.15)
    after_pass_bot = page.evaluate("() => window.__BASKETBOTS__.getState().humanBotId")
    page.evaluate("() => window.__BASKETBOTS__.setAimDir(0, 0)")

    buff_visible = page.evaluate("""() => {
      const d = document.getElementById('bb-buff-diagram');
      if (!d) return false;
      const cs = getComputedStyle(d);
      const r = d.getBoundingClientRect();
      return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 2 && r.height > 2;
    }""")
    power_cards = page.evaluate("""() => Array.from(document.querySelectorAll('.bb-buff-card')).map(c => ({ id: c.dataset.buffId, text: c.textContent.trim() }))""")
    scales = page.evaluate("() => window.__BASKETBOTS__.getState()")

    quick_shot = page.evaluate("() => window.__BASKETBOTS__.triggerQuickShot()")
    time.sleep(0.25)
    shot_follow = page.evaluate("() => window.__BASKETBOTS__.getState()")
    callout_after_score_probe = page.evaluate("() => document.getElementById('bb-callout').textContent")

    page.evaluate("() => { window.__BASKETBOTS__.ensureHumanHasBall(); }")
    time.sleep(1.3)
    before_combo = page.evaluate("() => window.__BASKETBOTS__.humanPos()")
    page.evaluate("() => window.__BASKETBOTS__.triggerCombo()")
    time.sleep(0.18)
    after_combo = page.evaluate("() => window.__BASKETBOTS__.humanPos()")
    combo_cd_1 = page.evaluate("() => window.__BASKETBOTS__.getComboCooldown()")
    page.evaluate("() => window.__BASKETBOTS__.triggerCombo()")
    combo_cd_2 = page.evaluate("() => window.__BASKETBOTS__.getComboCooldown()")
    combo_btn = page.evaluate("() => { const b = document.querySelector('.bb-btn-combo'); return { cooling: b.classList.contains('cooling'), label: b.querySelector('.bb-act-lbl').textContent }; }")

    # 7. Ankle-Breaker Slow-Mo Cutscene test (Item 22!)
    page.evaluate("() => window.__BASKETBOTS__.positionForAnkleBreaker()")
    time.sleep(0.2)
    ankle_state = page.evaluate("() => window.__BASKETBOTS__.getState()")
    time.sleep(0.7)

    # 8. Slow-Mo Fire Dunk + Scoreboard Pop + Crowd Cheer!
    page.evaluate("() => window.__BASKETBOTS__.positionForDunk()")
    time.sleep(0.15)
    page.keyboard.down("ShiftLeft")
    page.keyboard.down("Space")
    time.sleep(0.65)
    dunk_charge = page.evaluate("() => window.__BASKETBOTS__.getState()")
    page.screenshot(path=os.path.join(SHOTS, "04_slowmo_fire_dunk.png"))
    page.keyboard.up("Space")
    page.keyboard.up("ShiftLeft")
    time.sleep(0.55)
    post_dunk = page.evaluate("() => window.__BASKETBOTS__.getState()")

    # 9. Win Celebration Cutscene ("WE WON!!")
    page.evaluate("() => window.__BASKETBOTS__.triggerWinCutscene('blue')")
    time.sleep(0.55)
    win_state = page.evaluate("() => window.__BASKETBOTS__.getState()")
    page.screenshot(path=os.path.join(SHOTS, "05_win_cutscene.png"))

    # Computer path: picker again, hide touch controls, keyboard still plays.
    comp = page
    comp_console, comp_page, comp_failed = [], [], []
    comp.on("console", lambda msg: comp_console.append(msg.text) if msg.type == "error" else None)
    comp.on("pageerror", lambda err: comp_page.append(str(err)))
    comp.on("requestfailed", lambda req: comp_failed.append(f"{req.url} ({req.failure})"))
    comp.add_init_script("""
      window.__speechCalls = 0;
      const bump = () => { window.__speechCalls = (window.__speechCalls || 0) + 1; };
      try { if (window.speechSynthesis) window.speechSynthesis.speak = function() { bump(); }; } catch (e) {}
    """)
    comp.goto(TARGET_URL, wait_until="domcontentloaded", timeout=30000)
    comp.wait_for_function("() => Boolean(window.__BASKETBOTS__)", timeout=20000)
    comp.evaluate("() => { const s = document.getElementById('gs-madeby-splash'); if (s) s.classList.add('gsMadeByDone'); }")
    comp.wait_for_function("() => { const p = document.getElementById('bb-device-picker'); return p && !p.hidden && p.classList.contains('show'); }", timeout=8000)
    time.sleep(0.4)
    comp_picker = comp.evaluate("""() => {
      const saved = localStorage.getItem('bb-device-mode');
      const suggested = Array.from(document.querySelectorAll('.bb-device-opt.suggested')).map(b => b.dataset.device);
      return { saved, suggested, visible: true };
    }""")
    comp.click("#bb-device-computer")
    time.sleep(0.55)
    comp_menu = comp.evaluate("""() => ({
      device: document.body.dataset.device,
      saved: localStorage.getItem('bb-device-mode'),
      toggle: (document.getElementById('bb-device-toggle')||{}).textContent || '',
      toggleHidden: !!(document.getElementById('bb-device-toggle')||{}).hidden,
      legend: !!(document.getElementById('bb-key-legend') && document.getElementById('bb-key-legend').classList.contains('show')),
      legendText: (document.getElementById('bb-key-legend')||{}).innerText || '',
      menu: window.__BASKETBOTS__.getState().state,
    })""")
    comp.click("#bb-play-btn")
    time.sleep(0.4)
    comp.click("#bb-tipoff-btn")
    time.sleep(0.35)
    comp.click("#bb-skip-cutscene-btn")
    time.sleep(0.6)
    comp_controls = comp.evaluate("""() => {
      const vis = (el) => {
        if (!el) return false;
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) !== 0 && r.width > 8 && r.height > 8;
      };
      return {
        state: window.__BASKETBOTS__.getState().state,
        device: document.body.dataset.device,
        left: vis(document.querySelector('.gsgp-slot-left')),
        right: vis(document.querySelector('.gsgp-slot-right')),
        joy: vis(document.getElementById('bb-joystick')),
        pills: Array.from(document.querySelectorAll('.bb-pill-btn')).map(b => ({ t: b.textContent.trim(), vis: vis(b) })),
        legend: !!(document.getElementById('bb-key-legend') && document.getElementById('bb-key-legend').classList.contains('show')),
      };
    }""")
    before_pos = comp.evaluate("() => window.__BASKETBOTS__.getBotPositions().find(b => b.id === 'blue_0')")
    comp.keyboard.down("KeyD")
    time.sleep(1.6)
    comp.keyboard.up("KeyD")
    after_pos = comp.evaluate("() => window.__BASKETBOTS__.getBotPositions().find(b => b.id === 'blue_0')")
    comp.screenshot(path=os.path.join(SHOTS, "03b_computer_gameplay.png"))
    comp_text = comp.evaluate("() => document.body.innerText")
    comp.close()


    # Pass safety, powers, audio, and mobile gamepad layout
    extra = browser.new_page(viewport={"width": 1280, "height": 860})
    extra.goto(TARGET_URL if TARGET_URL.startswith("http") else TARGET_URL)
    extra.wait_for_function("() => Boolean(window.__BASKETBOTS__)")
    extra.evaluate("() => { const s=document.getElementById('gs-madeby-splash'); if(s) s.classList.add('gsMadeByDone'); localStorage.setItem('bb-device-mode','mobile'); }")
    time.sleep(0.3)
    if extra.locator("#bb-device-mobile").count():
        try:
            extra.click("#bb-device-mobile", timeout=2000)
        except Exception:
            pass
    extra.evaluate("() => window.__BASKETBOTS__.startMatch()")
    time.sleep(0.6)
    extra.evaluate("() => window.__BASKETBOTS__.ensureHumanHasBall()")
    passer_before = extra.evaluate("() => window.__BASKETBOTS__.passDebug()")
    extra.evaluate("() => window.__BASKETBOTS__.triggerPass()")
    time.sleep(0.05)
    pass_same_team = extra.evaluate("() => window.__BASKETBOTS__.passDebug()")
    time.sleep(0.7)
    pass_landed = extra.evaluate("() => window.__BASKETBOTS__.passDebug()")
    opp_before = extra.evaluate("() => window.__BASKETBOTS__.giveBallToOpponent()")
    extra.keyboard.press("KeyK")
    extra.evaluate("() => window.__BASKETBOTS__.triggerPass()")
    time.sleep(0.2)
    defense_pass = extra.evaluate("() => window.__BASKETBOTS__.passDebug()")
    audio_state = extra.evaluate("() => window.__BASKETBOTS__.audioState()")
    power_results = []
    for pid in ["super_speed","ground_pound","forward_teleport","ghost","super_jump","fire_shot","time_freeze","magnet_ball","clone_decoy","gravity_pull","thunder_clap","ice_trail","orbit_shield","rocket_pass","mirror_step"]:
        res = extra.evaluate("(id) => window.__BASKETBOTS__.activatePower(id)", pid)
        time.sleep(0.25)
        cine = extra.evaluate("() => { const el=document.getElementById('bb-power-cine'); return !!(el && !el.classList.contains('hidden')); }")
        power_results.append({"id": pid, "cine": res.get("cine"), "fx": res.get("fx"), "overlay": cine, "got": res.get("id")})
        extra.screenshot(path=os.path.join(SHOTS, "powers", pid + ".png"))
        time.sleep(1.35)
    extra.screenshot(path=os.path.join(SHOTS, "06_night_menu.png"))
    extra.close()

    phone = browser.new_page(viewport={"width": 460, "height": 1024})
    phone.goto(TARGET_URL)
    phone.wait_for_function("() => Boolean(window.__BASKETBOTS__)")
    phone.evaluate("() => { const s=document.getElementById('gs-madeby-splash'); if(s) s.classList.add('gsMadeByDone'); }")
    time.sleep(0.25)
    try:
        phone.click("#bb-device-mobile", timeout=2000)
    except Exception:
        pass
    phone.evaluate("() => window.__BASKETBOTS__.startIntroCutscene()")
    time.sleep(0.2)
    phone.evaluate("() => window.__BASKETBOTS__.setIntroBeat(3)")
    time.sleep(0.6)
    phone.screenshot(path=os.path.join(SHOTS, "09_portrait_tipoff.png"))
    phone.evaluate("() => window.__BASKETBOTS__.startMatch()")
    time.sleep(0.8)
    phone.screenshot(path=os.path.join(SHOTS, "10_portrait_gamepad.png"))
    gamepad_layout = phone.evaluate("""() => {
      const box = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { x: r.x, y: r.y, w: r.width, h: r.height, vis: cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 4 };
      };
      const strip = box('#bb-gamepad-strip');
      const joy = box('#bb-joystick') || box('.gsgp-slot-left');
      const stats = box('.bb-hype-wrap');
      const btns = Array.from(document.querySelectorAll('.bb-act-btn')).map(el => {
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height };
      });
      const overlap = (a, b) => a && b && a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      const statBtn = btns.some(b => overlap(stats, b));
      const joyBtn = btns.some(b => overlap(joy, b));
      const statJoy = overlap(stats, joy);
      return { strip, joy, stats, btns: btns.length, statBtn, joyBtn, statJoy };
    }""")
    # Portrait phone 460x1024: PLAY must be inside the viewport on roster and custom screens
    phone.evaluate("() => window.__BASKETBOTS__.openCharSelect()")
    time.sleep(0.8)
    PLAY_JS = """() => {
      const b = document.getElementById('bb-tipoff-btn');
      const r = b.getBoundingClientRect();
      const cs = getComputedStyle(b);
      const vw = window.innerWidth, vh = window.innerHeight;
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const hit = document.elementFromPoint(cx, cy);
      return {
        text: b.textContent.replace(/\s+/g, ' ').trim(),
        top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right),
        vw, vh,
        visible: cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.05 && r.width > 20 && r.height > 10,
        inViewport: r.top >= 0 && r.left >= 0 && r.bottom <= vh + 1 && r.right <= vw + 1,
        hittable: !!(hit && (hit === b || b.contains(hit))),
        steps: Array.from(document.querySelectorAll('.bb-cf-step')).map(x => x.textContent.trim()),
      };
    }"""
    roster_play = phone.evaluate(PLAY_JS)
    phone.screenshot(path=os.path.join(SHOTS, "11_portrait_roster.png"))
    phone.click("#bb-tab-custom")
    time.sleep(0.6)
    custom_play = {}
    for st in ["look", "build", "power"]:
        phone.click(f".bb-cf-step[data-step='{st}']")
        time.sleep(0.5)
        custom_play[st] = phone.evaluate(PLAY_JS)
        phone.screenshot(path=os.path.join(SHOTS, f"12_portrait_custom_{st}.png"))
    portrait_play_buttons = {"roster": roster_play, "custom": custom_play}

    # Human shot make rate on the portrait phone: quick-tap SHOOT releases from wherever the human holds the ball.
    shot_attempts = 0
    shot_makes = 0
    shot_spots = [{"x": 16.5, "z": 1.5}, {"x": 13.5, "z": 0.0}, {"x": 12.0, "z": 3.0}, {"x": 13.0, "z": -3.5}, {"x": 11.0, "z": 0.0}, {"x": 16.5, "z": -1.5}, {"x": 13.5, "z": 1.0}, {"x": 12.0, "z": -3.0}, {"x": 12.5, "z": 6.5}, {"x": 14.0, "z": -2.0}]
    for _i in range(10):
        for _w in range(80):
            st = phone.evaluate("() => window.__BASKETBOTS__.getState().state")
            if st == "playing":
                break
            time.sleep(0.1)
        phone.evaluate("(spot) => window.__BASKETBOTS__.ensureHumanHasBall(spot)", shot_spots[_i])
        time.sleep(0.5)
        before_score = phone.evaluate("() => window.__BASKETBOTS__.getState().score.blue")
        phone.evaluate("() => window.__BASKETBOTS__.triggerQuickShot()")
        shot_attempts += 1
        t0 = time.time()
        while time.time() - t0 < 9.0:
            time.sleep(0.15)
            gs = phone.evaluate("() => { const s = window.__BASKETBOTS__.getState(); return { state: s.state, blue: s.score.blue, holder: s.holder }; }")
            if gs["blue"] > before_score:
                shot_makes += 1
                if shot_makes == 1:
                    phone.screenshot(path=os.path.join(SHOTS, "13_made_shot.png"))
                break
            if gs["state"] == "playing" and gs["holder"] and time.time() - t0 > 2.0:
                break
    shot_make_rate = shot_makes / max(1, shot_attempts)

    phone.close()

    browser.close()

if server:
    server.shutdown()

report = {
    "url": TARGET_URL,
    "console_errors": console_errors,
    "page_errors": page_errors,
    "failed_requests": failed_requests,
    "menu_clearance": menu_state["menuHandBallClearance"],
    "cloud_count": menu_state["cloudCount"],
    "round_buttons_count": len(btn_info),
    "all_buttons_round": all(b["w"] == b["h"] and b["br"] == "50%" for b in btn_info),
    "button_labels": [b.get("label") or b["text"] for b in btn_info],
    "button_sizes": [b["w"] for b in btn_info],
    "button_positions": [[b["x"], b["y"]] for b in btn_info],
    "power_cards": power_cards,
    "quick_shot": quick_shot,
    "shot_follow": {"holder": shot_follow["holder"], "timeScale": shot_follow["timeScale"]},
    "combo_move": {"before": before_combo, "after": after_combo, "cd1": round(combo_cd_1, 2), "cd2": round(combo_cd_2, 2), "btn": combo_btn},
    "court_size": [play_state["courtW"], play_state["courtD"]],
    "ball_scale": play_state.get("ballScale"),
    "bot_scale": play_state.get("botScale"),
    "portrait_play_buttons": portrait_play_buttons,
    "cam_y": play_state.get("camPos", {}).get("y"),
    "canvas": canvas_box,
    "char_select": cs_layout,
    "buff_visible": buff_visible,
    "win_target": play_state["winTarget"],
    "blue_spacing": play_state["blueSpacing"],
    "orange_spacing": play_state["orangeSpacing"],
    "dribble_bounces": play_state["dribbleBounceCount"],
    "intro_beats": [beat1_state["introBeat"], beat2_state["introBeat"], beat3_state["introBeat"]],
    "pass_targets": {"up": t_up, "down": t_down, "switched_to": after_pass_bot},
    "ankle_cutscene": {"timer": round(ankle_state["ankleCutsceneTimer"], 2), "slipped": ankle_state["slippedCount"]},
    "dunk_charge": {"active": dunk_charge["chargeActive"], "isDunk": dunk_charge["chargeIsDunk"], "onFire": dunk_charge["ballOnFire"], "crowdState": dunk_charge["crowdState"]},
    "post_dunk": {"score": post_dunk["score"], "crowdState": post_dunk["crowdState"], "crowdJump": round(post_dunk["crowdMetrics"]["avgJumpY"], 2)},
    "win_cutscene_state": win_state["state"],
}
print(json.dumps(report, indent=2))

# Strict Assertions
import re
EMOJI_RE = re.compile("[\U0001F000-\U0001FAFF\u2600-\u27BF\u2B50\uFE0F\u200D\u23ED]")
emoji_hits = EMOJI_RE.findall((emoji_cs or "") + "\n" + (emoji_play or ""))
assert len(emoji_hits) == 0, f"Emojis found in page text: {emoji_hits}"
assert cs_after["selectedRosterIndex"] != cs_before["selectedRosterIndex"], f"Wheel did not change character: {cs_before.get('selectedRosterIndex')} -> {cs_after.get('selectedRosterIndex')}"
assert cs_after.get("previewPose") and cs_after.get("previewPose") != cs_before.get("previewPose"), f"Pose did not change: {cs_before.get('previewPose')} -> {cs_after.get('previewPose')}"
assert cs_before.get("powerFxActive") or cs_after.get("powerFxActive"), "Character preview power aura missing"
assert power_fx.get("active"), f"Power FX not visible: {power_fx}"
assert crowd_a and crowd_b and (crowd_a.get("wave") != crowd_b.get("wave") or crowd_a.get("arm") != crowd_b.get("arm")), f"Crowd animation not changing: {crowd_a} {crowd_b}"
assert len(console_errors) == 0, f"Console errors: {console_errors}"
assert len(page_errors) == 0, f"Page errors: {page_errors}"
assert len(failed_requests) == 0, f"Failed requests: {failed_requests}"
assert report["round_buttons_count"] == 6 and report["all_buttons_round"], f"Buttons not 6 round circles: {btn_info}"
assert abs(canvas_box["w"] - canvas_box["vw"]) <= 2 and abs(canvas_box["h"] - canvas_box["vh"]) <= 2, f"Canvas not fullscreen: {canvas_box}"
assert cs_layout["cards"] == 10 and cs_layout["tabs"] >= 2, f"Character select roster incomplete: {cs_layout}"
assert cs_layout["tipTop"] >= 0 and cs_layout["tipBottom"] <= cs_layout["vh"] + 1 and cs_layout["tipLeft"] >= 0 and cs_layout["tipRight"] <= cs_layout["vw"] + 1, f"Tip Off not in viewport: {cs_layout}"
assert cs_layout["panelScroll"] <= 2 and cs_layout["pageScroll"] <= 2, f"Character select requires scrolling: {cs_layout}"
assert not buff_visible, "On-screen power cards should be removed during gameplay"
assert report["court_size"] == [44, 26], f"Court not expanded: {report['court_size']}"
assert report["ball_scale"] >= 1.6, f"Basketball not enlarged: {report['ball_scale']}"
assert report["bot_scale"] >= 1.3, f"BasketBots not enlarged: {report['bot_scale']}"
assert report["win_target"] == 21, "Win target must be 21"
assert report["cloud_count"] >= 8, "Needs moving cel-shaded clouds"
assert report["menu_clearance"] >= 0.42, f"Menu ball too close to head: {report['menu_clearance']}"
assert report["blue_spacing"]["min"] >= 2.0 and report["blue_spacing"]["avg"] >= 5.0, f"Blue clumping: {report['blue_spacing']}"
assert report["orange_spacing"]["min"] >= 2.0 and report["orange_spacing"]["avg"] >= 5.0, f"Orange clumping: {report['orange_spacing']}"
assert t_up != t_down and after_pass_bot == t_down, f"Intentional pass failed: {report['pass_targets']}"
labels = report["button_labels"]
assert labels == ["SHOOT", "PASS", "POWER", "DRIBBLE COMBO", "SPRINT", "DEFEND"] or set(labels) == {"SHOOT", "PASS", "POWER", "DRIBBLE COMBO", "SPRINT", "DEFEND"}, f"Button labels wrong: {labels}"
assert min(report["button_sizes"]) >= 64, f"Buttons not enlarged: {report['button_sizes']}"
xs = [p[0] for p in report["button_positions"]]
assert max(xs) - min(xs) >= 180, f"Buttons not spread out: {report['button_positions']}"

assert quick_shot["holder"] is None and quick_shot["shotInFlight"] and quick_shot["ballVy"] > 4, f"Quick shot dropped: {quick_shot}"
assert quick_shot["shotCamTimer"] > 1.0, f"Shot camera not tracking: {quick_shot}"
moved = ((after_combo["x"] - before_combo["x"]) ** 2 + (after_combo["z"] - before_combo["z"]) ** 2) ** 0.5
assert moved >= 1.0, f"Dribble combo did not drive forward: {moved}"
assert combo_cd_1 > 0.6 and combo_btn["cooling"], f"Combo cooldown missing: {combo_cd_1} {combo_btn}"
assert combo_btn["label"] == "DRIBBLE COMBO", f"Combo label: {combo_btn}"
assert report["ankle_cutscene"]["timer"] > 0 and report["ankle_cutscene"]["slipped"] >= 1, "Ankle-breaker slow-mo failed"
assert report["post_dunk"]["crowdState"] == "cheer" and report["post_dunk"]["crowdJump"] > 0.25, f"Crowd cheer failed: {report['post_dunk']}"
assert report["win_cutscene_state"] == "win_cutscene", "Win celebration cutscene failed"
assert hype_later > hype_early + 1, f"Power meter did not charge in play: {hype_early} -> {hype_later}"
assert stam_sprint < stam_before - 4, f"Stamina did not drain on sprint: {stam_before} -> {stam_sprint}"
assert stam_regen > stam_sprint + 2, f"Stamina did not regenerate: {stam_sprint} -> {stam_regen}"
assert hype_full >= 99.5, f"Power meter never filled: {hype_full}"
assert power_key.get("powerEffectTimer", 0) > 0 and power_key.get("powerFxActive"), f"E key did not activate power: {power_key.get('powerEffectTimer')} {power_key.get('powerFxActive')}"
assert power_btn.get("powerEffectTimer", 0) > 0 and power_btn.get("powerFxActive"), f"POWER button did not activate power: {power_btn.get('powerEffectTimer')} {power_btn.get('powerFxActive')}"
assert speech_calls == 0, f"speechSynthesis was called {speech_calls} times"
assert stamina_bar and stamina_bar.get("visible"), f"Stamina bar missing: {stamina_bar}"
assert picker_info.get("visible") and picker_info.get("splashDone"), f"Device picker missing after splash: {picker_info}"
assert picker_info.get("mobile") and picker_info.get("computer"), f"Device options missing: {picker_info}"
assert picker_info.get("mobileSvg") and picker_info.get("computerSvg"), f"Device icons missing: {picker_info}"
assert "MOBILE" in picker_info.get("text", "") and "COMPUTER" in picker_info.get("text", ""), f"Device picker text: {picker_info}"
assert mobile_choice.get("device") == "mobile" and mobile_choice.get("saved") == "mobile", f"Mobile choice not saved: {mobile_choice}"
assert mobile_play_controls.get("left") and mobile_play_controls.get("right"), f"MOBILE touch controls hidden: {mobile_play_controls}"
assert comp_picker.get("saved") == "mobile" and "mobile" in (comp_picker.get("suggested") or []), f"Saved mobile choice not highlighted on relaunch: {comp_picker}"
assert comp_menu.get("device") == "computer" and comp_menu.get("saved") == "computer", f"Computer choice not saved: {comp_menu}"
assert comp_menu.get("legend"), f"Computer key legend missing on menu: {comp_menu}"
assert comp_controls.get("state") == "playing", f"Computer path did not reach play: {comp_controls}"
assert not comp_controls.get("left") and not comp_controls.get("right") and not comp_controls.get("joy"), f"Computer still shows touch controls: {comp_controls}"
assert comp_controls.get("pills") and all(p.get("vis") for p in comp_controls["pills"]), f"Computer pills not clickable/visible: {comp_controls}"
comp_moved = ((after_pos["x"] - before_pos["x"]) ** 2 + (after_pos["z"] - before_pos["z"]) ** 2) ** 0.5
assert comp_moved >= 0.6, f"Keyboard did not move player in computer mode: {before_pos} -> {after_pos}"
assert len(comp_console) == 0 and len(comp_page) == 0 and len(comp_failed) == 0, f"Computer path errors: {comp_console} {comp_page} {comp_failed}"
emoji_hits_comp = EMOJI_RE.findall(comp_text or "")
assert len(emoji_hits_comp) == 0, f"Emojis in computer path: {emoji_hits_comp}"
assert pass_same_team.get("target") and passer_before.get("human") and pass_same_team["target"]["team"] == passer_before["human"]["team"] and pass_same_team["target"]["id"] != passer_before["human"]["id"], f"Pass target not a teammate: {passer_before} -> {pass_same_team}"
assert (not pass_landed.get("holder")) or pass_landed["holder"]["team"] == passer_before["human"]["team"], f"Pass landed off team: {pass_landed}"
assert (not pass_landed.get("holder")) or pass_landed["holder"]["team"] == pass_landed["human"]["team"], f"Pass landed on opponent: {pass_landed}"
assert defense_pass.get("holder") and opp_before and defense_pass["holder"]["id"] == opp_before["id"], f"Pass on defense changed possession: {opp_before} -> {defense_pass}"
assert defense_pass.get("holder")["team"] != defense_pass["human"]["team"], f"Defense pass stole or transferred ball: {defense_pass}"
assert audio_state.get("ctx"), f"Audio context missing: {audio_state}"
assert len(power_results) == 15 and all(p["cine"] and p["cine"] > 0 and p["fx"] for p in power_results), f"Power cutscenes failed: {power_results}"
assert gamepad_layout.get("strip") and gamepad_layout["strip"].get("vis"), f"Gamepad strip missing: {gamepad_layout}"
assert not gamepad_layout.get("statBtn") and not gamepad_layout.get("joyBtn") and not gamepad_layout.get("statJoy"), f"Mobile gamepad overlap: {gamepad_layout}"
for _name, _pb in [("roster", portrait_play_buttons["roster"])] + [(f"custom/{k}", v) for k, v in portrait_play_buttons["custom"].items()]:
    assert _pb["vw"] == 460 and _pb["vh"] == 1024, f"Portrait viewport wrong: {_pb}"
    assert _pb["visible"] and _pb["inViewport"] and _pb["hittable"], f"PLAY not within 460x1024 viewport on {_name}: {_pb}"
    assert "PLAY" in _pb["text"], f"Button is not PLAY on {_name}: {_pb}"
print("PORTRAIT PLAY IN VIEWPORT (roster + custom look/build/power):", json.dumps(portrait_play_buttons))
assert shot_attempts >= 10 and shot_make_rate >= 0.5, f"Human shot make rate too low: {shot_makes}/{shot_attempts}"
print(f"HUMAN SHOT MAKE RATE: {shot_makes}/{shot_attempts}")
print("ALL 23-ITEM QA ASSERTIONS PASSED!")


