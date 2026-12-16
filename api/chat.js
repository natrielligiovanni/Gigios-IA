
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Método não permitido."
    });
  }

  if (!process.env.GROQ_API_KEY) {
    return res.status(500).json({
      error: "A chave GROQ_API_KEY não está configurada."
    });
  }

  try {
    const { message, language, history, image } = req.body || {};

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "Envie uma mensagem válida."
      });
    }

    // Valida o histórico da conversa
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

    // Valida a imagem, caso exista
    let validImage = null;

    if (image) {
      if (typeof image !== "string") {
        return res.status(400).json({
          error: "Formato de imagem inválido."
        });
      }

      if (image.length > 3500000) {
        return res.status(413).json({
          error: "A imagem é muito grande. Envie uma imagem menor."
        });
      }

      const imagePattern =
        /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;

      if (!imagePattern.test(image)) {
        return res.status(400).json({
          error: "Formato não suportado. Use JPG, PNG ou WEBP."
        });
      }

      validImage = image;
    }

    const languageInstruction =
      language === "em"
        ? "Responda em Emanolico."
        : "Responda em português brasileiro.";

    // Monta a mensagem atual
    const currentContent = [
      {
        type: "text",
        text: message.trim()
      }
    ];

    // Adiciona a imagem quando houver uma
    if (validImage) {
      currentContent.push({
        type: "image_url",
        image_url: {
          url: validImage
        }
      });
    }

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.GROQ_API_KEY}`
        },
        body: JSON.stringify({
          model: "qwen/qwen3.8-27b",
          messages: [
            {
              role: "system",
              content:
                "Você é a Gigio's AI, uma assistente inteligente, " +
                "educada e prestativa. " +
                "Você consegue analisar imagens, fotografias, " +
                "textos, objetos e exercícios enviados pelo usuário. " +
                "Use o histórico para compreender o contexto. " +
                "Se não conseguir identificar algo na imagem, " +
                "seja honesta e não invente informações. " +
                languageInstruction
            },
            ...safeHistory,
            {
              role: "user",
              content: currentContent
            }
          ],
          max_completion_tokens: 2048
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Erro Groq:", data);

      return res.status(response.status).json({
        error:
          data.error?.message ||
          "Erro na comunicação com a Groq."
      });
    }

    const reply = data.choices?.[0]?.message?.content;

    if (!reply) {
      return res.status(500).json({
        error: "A IA não retornou uma resposta."
      });
    }

    return res.status(200).json({
      reply
    });

  } catch (error) {
    console.error("Erro na API:", error);

    return res.status(500).json({
      error: "Erro interno ao conectar à IA."
    });
  }
}
