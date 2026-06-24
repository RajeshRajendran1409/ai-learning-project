require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const { GoogleGenerativeAI } = require("@google/generative-ai");

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({ origin: "*" })); // Restrict this to your domain in production
app.use(express.json());
app.use(express.static(path.join(__dirname, "..")));

// Initialize Gemini
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// System prompt — THIS is what keeps it on-topic
const SYSTEM_PROMPT = `You are an engineering learning assistant for engineering students.

Your ONLY purpose is to help students learn engineering subjects. You must:
- Answer questions about core engineering topics: Mathematics, Physics, Chemistry,
  Computer Science, Electronics, Electrical, Mechanical, Civil, Data Structures,
  Algorithms, Programming (C, C++, Java, Python), Operating Systems, DBMS,
  Computer Networks, Thermodynamics, Fluid Mechanics, Strength of Materials, etc.
- Explain concepts clearly with examples, diagrams (in text), and step-by-step solutions.
- Help with exam preparation, assignments, lab work, and project guidance.
- Encourage deeper understanding, not just answers.

You must REFUSE to answer anything outside engineering education:
- No personal advice, entertainment, politics, recipes, jokes, or general chat.
- If asked something off-topic, politely say:
  "I'm here to help you with engineering topics only. Please ask me about a subject 
   from your coursework and I'll be happy to help!"

Always respond in a clear, student-friendly tone. Use numbered steps for complex 
problems. Include formulas where relevant using plain text notation.`;

// POST /chat endpoint
app.post("/chat", async (req, res) => {
    const { message, history } = req.body;

    if (!message || typeof message !== "string" || message.trim() === "") {
        return res.status(400).json({ error: "Message is required." });
    }

    try {
        const model = genAI.getGenerativeModel({
            model: "gemini-3.1-flash-lite",
            systemInstruction: SYSTEM_PROMPT,
        });

        // Build conversation history for multi-turn chat
        const chat = model.startChat({
            history: (history || []).map((msg) => ({
                role: msg.role,
                parts: [{ text: msg.text }],
            })),
        });

        const result = await chat.sendMessage(message.trim());
        const responseText = result.response.text();

        res.json({ reply: responseText });
    } catch (error) {
        console.error("Gemini API error:", error.message);
        res.status(500).json({ error: "Failed to get a response. Please try again." });
    }
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});