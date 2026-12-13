const origin = "https://alainfinck.github.io";
const windows = new Map();
function allowed(ip) {
  const now = Date.now();
  for (const [key, entry] of windows) if (entry.end <= now) windows.delete(key);
  if (windows.size > 5000) return false;
  const entry = windows.get(ip) || { end: now + 60000, count: 0 };
  windows.set(ip, entry);
  return ++entry.count <= 6;
}

export default async function chat(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.headers.origin !== origin) return res.status(403).end();
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (
    req.method !== "POST" ||
    !req.headers["content-type"]?.startsWith("application/json")
  )
    return res.status(400).end();
  const { messages, lang } = req.body || {};
  if (
    !Array.isArray(messages) ||
    !messages.length ||
    messages.length > 7 ||
    messages.length % 2 === 0 ||
    messages.some(
      (s, i) =>
        typeof s !== "string" || !s.trim() || s.length > (i % 2 ? 2000 : 800),
    )
  )
    return res.status(400).end();
  if (!allowed(req.headers["x-real-ip"] || "unknown"))
    return res.status(429).end();
  if (
    /resize|rescale|redimensionn|changer (la taille|l.échelle)|change (the )?(size|scale)/i.test(
      messages.at(-1),
    )
  ) {
    return res.json({
      answer:
        lang === "en"
          ? "Enter the target height under Height (mm) or use the slider. The proportions stay the same. Fit to chamber sets the largest size for the current orientation."
          : "Saisis la hauteur souhaitée dans Hauteur (mm) ou utilise le curseur. Les proportions sont conservées. Taille maximale ajuste la pièce au volume disponible dans son orientation actuelle.",
    });
  }
  const system = `You are Massi, the independent assistant for Massivit Studio. Reply in ${lang === "en" ? "English" : "French"}, plain text, under 110 words. Only answer about Massivit printing or Studio. No live access to printer or model. Studio simulates a Massivit 1800, envelope 1450 × 1110 × 1800 mm, STL/OBJ in mm up to 60 MB, six orientations, Fit to chamber/Taille maximale changes scale, Stable face/Face stable is heuristic. Splits are indicative only. Estimates cover main part times quantity, not copies. For exact local figures use chat shortcuts. Only mention controls listed here. Manual scaling uses Height (mm) / Hauteur (mm) or the slider. There is no scale factor field. Never invent settings, fault codes or procedures. Refer machine faults, maintenance and safety to official manual and trained support. Never give physical repair steps or bypass advice.`;
  try {
    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        signal: AbortSignal.timeout(25000),
        headers: {
          Authorization: "Bearer " + process.env.OPENROUTER_API_KEY,
          "Content-Type": "application/json",
          "X-Title": "Massi - Massivit Studio",
        },
        body: JSON.stringify({
          model: "openrouter/free",
          max_tokens: 600,
          reasoning: { enabled: false },
          messages: [
            { role: "system", content: system },
            ...messages.map((content, i) => ({
              role: i % 2 ? "assistant" : "user",
              content,
            })),
          ],
        }),
      },
    );
    if (response.ok) {
      const answer = (
        await response.json()
      ).choices?.[0]?.message?.content?.trim();
      if (answer) return res.json({ answer: answer.slice(0, 2000) });
    }
  } catch {}
  return res.status(503).end();
}
