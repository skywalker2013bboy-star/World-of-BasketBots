import fs from "node:fs";
const apiKey = process.env.NVIDIA_API_KEY;
const res = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
  method: "POST",
  headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
  body: JSON.stringify({
    model: "nvidia/nemotron-3.5-lightning-30b-a3b",
    temperature: 0.5,
    max_tokens: 2500,
    chat_template_kwargs: { enable_thinking: false },
    messages: [{ role: "user", content: "Return ONLY a JSON object with key characterPowerReadouts. Each value is one crisp spoken arcade-basketball sentence of about 12 to 20 words, kid friendly, no profanity. Keys and meanings: lightning_dash Lightning Dash electric turbo burst; bolt_cut Quick Cut fast off-ball cut past the first defender; bolt_ankle Ankle Snap crossover that leaves defenders stumbling; zero_g_sniper Zero-G Sniper floating precision shot; cyan_arc Plasma Arc high rainbow arc with a wider green release; cyan_catch Catch and Shoot instant jumper off the catch; meteor_dunk Meteor Dunk crashing comet-force slam; cobalt_rise Sky Rise earlier launch and bigger dunk window; cobalt_poster Poster Slam powers through contact; blink_spin Blink Spin phase-spin past defenders; indigo_phase Phase Step slips sideways through a tight lane; indigo_rip Ball Rip rips the ball on a spin move; shockwave_slam Shockwave Slam golden shockwave knocks defenders back; gold_magnet Gold Magnet pulls loose balls and rebounds; gold_post Titan Post seals the paint and finishes through contact; inferno_cross Inferno Cross blazing double crossover; blaze_heat Heat Check attacks the lane at full speed; blaze_burn Burner Drive sudden burst past the closeout; venom_steal Venom Steal wide-arc strip and breakaway; viper_poke Viper Poke pokes the ball loose from longer reach; viper_lane Lane Jump jumps the passing lane; skyline_leap Skyline Leap gravity-defying leap for dunks and blocks; hawk_block Hawk Swat rises to swat shots; hawk_alley Alley Oop finishes lobs; starburst_fade Starburst Fade high-arc fadeaway; rose_step Step Back steps back into a shooting pocket; rose_heat Hot Hand wider green release; gravity_well Gravity Well rebound pull plus defender pushback; violet_board Glass Clean owns the glass; violet_wall Paint Wall plants in the paint and contests shots." }]
  }),
});
const text = await res.text();
const data = JSON.parse(text);
let content = data.choices?.[0]?.message?.content || "";
content = content.replace(/^```json\s*/i, "").replace(/^```\s*/, "").replace(/```\s*$/, "").trim();
console.log("status", res.status, "finish", data.choices?.[0]?.finish_reason, "contentLen", content.length);
const parsed = JSON.parse(content);
const map = parsed.characterPowerReadouts || parsed;
fs.writeFileSync("/tmp/character_power_readouts.json", JSON.stringify(map, null, 2));
console.log("keys", Object.keys(map).length);
