
const express = require("express");
const OpenAI = require("openai");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "10mb" }));
app.use(express.static(path.join(__dirname)));

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", app: "CHATGPT" });
});

app.post("/api/chat", async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({
        error: "Не настроен OPENAI_API_KEY"
      });
    }

    const { messages, model } = req.body;

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: "Сообщение отсутствует"
      });
    }

    const allowedModels = ["gpt-4.1-mini", "gpt-4.1"];
    const selectedModel = allowedModels.includes(model)
      ? model
      : "gpt-4.1-mini";

    const cleanMessages = messages
      .filter(m =>
        ["user", "assistant"].includes(m.role) &&
        typeof m.content === "string"
      )
      .slice(-30);

    const response = await openai.responses.create({
      model: selectedModel,
      instructions:
        "Ты ChatGPT — полезный, умный и дружелюбный ИИ-помощник. Отвечай на языке пользователя. Используй Markdown, когда это удобно.",
      input: cleanMessages.map(m => ({
        role: m.role,
        content: m.content
      }))
    });

    res.json({
      reply: response.output_text
    });

  } catch (error) {
    console.error("AI ERROR:", error);

    res.status(500).json({
      error: error.message || "Ошибка сервера ИИ"
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`CHATGPT started on port ${PORT}`);
});
