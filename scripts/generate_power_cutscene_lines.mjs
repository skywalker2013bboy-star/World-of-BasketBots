import fs from "node:fs";
const apiKey = process.env.NVIDIA_API_KEY;
if (!apiKey) { console.error("Missing NVIDIA_API_KEY"); process.exit(1); }
const powers = ["super_speed Super Speed dash that knocks defenders aside", "ground_pound Ground Pound slam that cracks the court with a shockwave", "forward_teleport Forward Teleport blink ahead", "ghost Ghost translucent phase through defenders", "super_jump Super Jump huge leap dunk", "fire_shot Fire Shot flaming long shot", "time_freeze Time Freeze zone slows defenders", "magnet_ball Magnet Ball pulls the ball to the hands", "clone_decoy Clone Decoy draws defenders away", "gravity_pull Gravity Pull drags defenders and loose balls", "thunder_clap Thunder Clap stuns nearby opponents", "ice_trail Ice Trail makes defenders slip", "orbit_shield Orbit Shield blocks steals", "rocket_pass Rocket Pass fast pass to open teammate", "mirror_step Mirror Step sidestep flash"];
const prompt = `You write text for "A World of BasketBots", a kid-friendly cel-shaded stickman basketball game. No emojis, no profanity.
Return ONLY JSON with key "powers" mapping each id to {"callout": short on-screen power name callout 1-3 words uppercase, "announcer": one courtside announcer cutscene line 6-14 words, "description": custom character creator description 8-16 words}.
Powers:
${powers.join("\n")}`;
const res = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
  method: "POST",
  headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
  body: JSON.stringify({
    model: "nvidia/nemotron-3.5-lightning-30b-a3b",
    temperature: 0.6,
    max_tokens: 3000,
    chat_template_kwargs: { enable_thinking: false },
    messages: [{ role: "user", content: prompt }],
  }),
});
const data = JSON.parse(await res.text());
let content = data.choices?.[0]?.message?.content || "";
content = content.replace(/^```json\s*/i, "").replace(/^```\s*/, "").replace(/```\s*$/, "").trim();
console.log("status", res.status, "finish", data.choices?.[0]?.finish_reason, "len", content.length);
const parsed = JSON.parse(content);
fs.writeFileSync("/tmp/power_cutscene_lines.json", JSON.stringify(parsed, null, 2));
console.log("keys", Object.keys(parsed.powers || parsed).length);
