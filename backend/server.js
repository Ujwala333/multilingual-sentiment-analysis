const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { GoogleGenerativeAI } = require('@google/generative-ai');

dotenv.config();

const app = express();

// --- BACKEND DEVELOPER FIX: Improved CORS & Logging ---
app.use(cors({
    origin: "*", // Allow all origins including chrome-extension
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type"]
}));

app.use(express.json());

// Log all incoming requests for debugging
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
});

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
// Using Gemini 3 Flash Preview as verified by your API capabilities
const model = genAI.getGenerativeModel({ model: "gemini-3-flash-preview" });

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ status: "ok", message: "SentimentPulse Backend is running" });
});

app.post('/api/analyze', async (req, res) => {
    const { comments } = req.body;

    if (!comments || !Array.isArray(comments) || comments.length === 0) {
        return res.status(400).json({ error: "No comments provided" });
    }

    try {
        const prompt = `
            Task: Multilingual Sentiment Analysis
            Instructions: 
            - Classify each of the following social media comments as "positive", "negative", or "neutral".
            - You MUST handle English, Telugu, Tamil, Malayalam, Hindi, Urdu, and Romanized versions.
            - Pay close attention to emojis and slang (e.g., "poli", "super", "irukku").
            - Respond ONLY with a valid JSON array.

            Examples:
            - "I will forever acknowledge this channel... help of your lessons" -> {"sentiment": "positive"}
            - "whenever i go to a place that doesn’t take apple pay... it’s such a drag" -> {"sentiment": "negative"}
            - "liquid nitrogen ഇതുവരെ തീർന്നില്ലേ മച്ചാനെ" -> {"sentiment": "neutral"}
            - "for now i need both apple pay and the physical credit card" -> {"sentiment": "neutral"}

            Format: [{"comment": "text", "sentiment": "positive|negative|neutral"}]

            Comments to analyze:
            ${JSON.stringify(comments)}
        `;

        const result = await model.generateContent(prompt);
        const responseText = result.response.text();

        // Extract JSON from response (sometimes LLMs wrap in markdown blocks)
        const jsonMatch = responseText.match(/\[[\s\S]*\]/);
        const analysis = jsonMatch ? JSON.parse(jsonMatch[0]) : [];

        // Aggregate statistics
        const stats = {
            total: analysis.length,
            positive: analysis.filter(c => c.sentiment === 'positive').length,
            negative: analysis.filter(c => c.sentiment === 'negative').length,
            neutral: analysis.filter(c => c.sentiment === 'neutral').length
        };

        if (stats.total > 0) {
            stats.positivePercent = Math.round((stats.positive / stats.total) * 100);
            stats.negativePercent = Math.round((stats.negative / stats.total) * 100);
            stats.neutralPercent = Math.round((stats.neutral / stats.total) * 100);
        } else {
            stats.positivePercent = 0;
            stats.negativePercent = 0;
            stats.neutralPercent = 0;
        }

        res.json({
            analysis,
            stats,
            insight: stats.total > 0 ? getInsight(stats) : "No valid comments analyzed."
        });
    } catch (error) {
        console.error("Analysis error:", error);
        res.status(500).json({ error: "Failed to analyze comments" });
    }
});

function getInsight(stats) {
    if (stats.positivePercent > 70) return "Users are overwhelmingly positive! The content is hitting the mark.";
    if (stats.negativePercent > 40) return "High negativity detected. There might be some controversy or dissatisfaction.";
    if (stats.neutralPercent > 50) return "The sentiment is mostly indifferent. The content might be informative rather than emotional.";
    return "The sentiment is mixed, showing a diverse range of opinions.";
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 SentimentPulse Backend is now active!`);
    console.log(`📡 Listening on http://localhost:${PORT}`);
    console.log(`🩺 Health check: http://localhost:${PORT}/health`);
});
