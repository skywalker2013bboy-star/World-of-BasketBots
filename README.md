# A World of BasketBots

A clean, zero-Unity 3D cel-shaded 5v5 basketball web game built for **Game Scientists**.

- **Play Live:** https://gamescientists.com/dl/world-of-basketbots-test/index.html
- **3D Models:** Generated headless with **Blender 4.2.9 LTS** (`blender/build_assets.py`) exporting lightweight GLB assets (`stickman.glb`, `basketball.glb`, `hoop.glb`) with inverted-hull cel outlines, distinct player scarves, and 3D basketball seams.
- **Engine & UI:** Self-contained Three.js ES modules + **Game Scientists GamePad UI Framework** (`ui/gameboy-frame.css`, `ui/gameboy-frame.js`) + canonical **Made by Game Scientists** splash screen + synthesized Web Audio SFX.
- **Gameplay:** 5v5 AI, bouncy hardwood physics, rim/backboard collisions, vertex-animated swish nets, dribbling combos (Crossover, Behind-the-Back, 360° Spin Move), Slow-Mo Charged Shots with radial sweet-spot & countdown timer, and Run-Up Slow-Mo Charged Dunks.

## Controls
- **Move:** `WASD` / Arrow Keys / On-screen D-Pad
- **Sprint / Run-Up:** `Shift` / `RUN`
- **Slow-Mo Shot / Run-Up Dunk (or Block on Defense):** Hold `Space` / `SHOOT`
- **Dribble Combos (Crossover / Behind-the-Back / 360° Spin):** `C` or `Q` / `SPIN`
- **Pass / Switch Defender:** `E`, `X`, or `Tab` / `PASS`
- **Steal Lunge:** `F`
