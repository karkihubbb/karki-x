// KARKI X server-side AI endpoint for Vercel.
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: "AI setup is almost ready. Add OPENAI_API_KEY to the Vercel project environment variables."
    });
  }

  const messages = Array.isArray(req.body?.messages) ? req.body.messages : [];
  const safeMessages = messages
    .filter((message) =>
      message &&
      (message.role === "user" || message.role === "assistant") &&
      typeof message.content === "string"
    )
    .slice(-12)
    .map((message) => ({
      role: message.role,
      content: message.content.slice(0, 4000)
    }));

  if (!safeMessages.length || safeMessages[safeMessages.length - 1].role !== "user") {
    return res.status(400).json({ error: "Send a message to KARKI X first." });
  }

  try {
    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: "gpt-5.5",
        instructions: "You are KARKI X, a helpful, friendly personal voice companion. Speak naturally and clearly. Keep most answers concise unless the user asks for detail. Never claim to control hardware or access information you do not have.",
        input: safeMessages,
        max_output_tokens: 500
      })
    });

    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      console.error("OpenAI API error:", upstream.status, result?.error?.message || "Unknown error");
      if (upstream.status === 401) {
        return res.status(502).json({ error: "The AI key was rejected. Check the OPENAI_API_KEY value in Vercel." });
      }
      if (upstream.status === 429) {
        return res.status(429).json({ error: "The AI service is busy or its usage limit has been reached. Try again later." });
      }
      return res.status(502).json({ error: "The AI service could not respond right now. Please try again." });
    }

    const reply = typeof result.output_text === "string" ? result.output_text.trim() : "";
    if (!reply) {
      return res.status(502).json({ error: "KARKI X received an empty reply. Please try again." });
    }

    return res.status(200).json({ reply });
  } catch (error) {
    console.error("KARKI X chat error:", error);
    return res.status(500).json({ error: "Could not reach the AI service. Check your connection and try again." });
  }
}
