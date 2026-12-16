
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Método não permitido"
    });
  }

  if (!process.env.GROQ_API_KEY) {
    return res.status(500).json({
      error: "A chave GROQ_API_KEY não está configurada."
    });
  }

  try {
    const { message, language, history } = req.body || {};

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "Envie uma mensagem válida."
      });
    }

    const safeHistory = Array.isArray(history)
      ? history
          .filter(item =>
            item &&
            ["user", "assistant"].includes(item.role) &&
            typeof item.content === "string"
          )
          .slice(-20)
          .map(item => ({
            role: item.role,
            content: item.content.slice(0, 10000)
          }))
      : [];

    const languageInstruction =
      language === "em"
        ? "Responda em Emanolico."
        : "Responda em português brasileiro.";

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.GROQ_API_KEY}`
        },
        body: JSON.stringify({
          model: "openai/gpt-oss-20b",
          messages: [
            {
              role: "system",
              content:
                "Você é a Gigio's AI, uma assistente útil, fala fazendo um resumo completo, educada e clara. " +
                "Utilize o histórico para compreender o contexto da conversa. " +
                languageInstruction
            },
            ...safeHistory,
            {
              role: "user",
              content: message.trim()
            }
          ],
          max_completion_tokens: 1024
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Erro Groq:", data);
      return res.status(response.status).json({
        error: data.error?.message || "Erro na comunicação com a Groq."
      });
    }

    const reply = data.choices?.[0]?.message?.content;

    if (!reply) {
      return res.status(500).json({
        error: "A Groq não retornou uma resposta."
      });
    }

    return res.status(200).json({ reply });

  } catch (error) {
    console.error("Erro na API:", error);

    return res.status(500).json({
      error: "Erro interno ao conectar à IA."
    });
  }
}
