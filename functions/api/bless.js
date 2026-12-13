// MerryCard blessing proxy — calls Nebius Token Factory (OpenAI-compatible)
// The API key lives only in Cloudflare Pages environment variables.
const MODEL = "deepseek-ai/DeepSeek-V4.1-Flash-1017";
const TONES = {
  warm:     { zh: "温馨真诚，像家人朋友之间的暖心话", en: "warm and heartfelt, like a note from family" },
  funny:    { zh: "搞笑俏皮，带一点圣诞梗，让人会心一笑", en: "funny and playful, with a light Christmas joke" },
  romantic: { zh: "浪漫深情，含蓄而动人，写给恋人", en: "romantic and tender, written for a partner" },
  formal:   { zh: "优雅得体，适合长辈或同事，措辞讲究", en: "elegant and polished, suitable for elders or colleagues" }
};

export async function onRequestPost({ request, env }) {
  if (!env.NEBIUS_API_KEY) {
    return Response.json({ error: "not configured" }, { status: 503 });
  }
  let body;
  try { body = await request.json(); } catch { return Response.json({ error: "bad json" }, { status: 400 }); }

  const to = String(body.to || "").slice(0, 40).trim();
  const from = String(body.from || "").slice(0, 40).trim();
  const tone = TONES[body.tone] ? body.tone : "warm";
  const lang = body.lang === "zh" ? "zh" : "en";
  const hint = String(body.hint || "").slice(0, 80).trim();

  const system = lang === "zh"
    ? "你是一位写圣诞贺卡祝福语的高手。只输出祝福语正文，不要标题、不要引号、不要解释。2到3句话，60到110个汉字，语言自然优美，避免套话和陈词滥调。"
    : "You write beautiful Christmas card blessings. Output only the blessing text: no title, no quotes, no explanation. 2-3 sentences, 40-70 words, natural and fresh, avoid cliches.";
  const user = lang === "zh"
    ? `写一条圣诞祝福。语气：${TONES[tone].zh}。${to ? `收件人叫「${to}」，请自然地把名字写进祝福里。` : ""}${hint ? `请自然地融入这个专属细节：「${hint}」。` : ""}${from ? `落款人是「${from}」，但不要写落款。` : ""}`
    : `Write a Christmas blessing. Tone: ${TONES[tone].en}. ${to ? `The recipient is named "${to}"; weave the name in naturally. ` : ""}${hint ? `Weave in this personal detail naturally: "${hint}". ` : ""}${from ? `It is from "${from}", but do not add a signature.` : ""}`;

  try {
    const res = await fetch("https://api.tokenfactory.nebius.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${env.NEBIUS_API_KEY}`
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user }
        ],
        temperature: 0.9,
        max_tokens: 300
      })
    });
    if (!res.ok) return Response.json({ error: "upstream " + res.status }, { status: 502 });
    const data = await res.json();
    const text = (data.choices?.[0]?.message?.content || "").trim().replace(/^["“]|["”]$/g, "");
    if (!text) return Response.json({ error: "empty" }, { status: 502 });
    return Response.json({ text, model: MODEL });
  } catch {
    return Response.json({ error: "fetch failed" }, { status: 502 });
  }
}
