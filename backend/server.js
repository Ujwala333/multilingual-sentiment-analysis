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
const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ status: "ok", message: "SentimentPulse Backend is running" });
});

// Root endpoint welcome message
app.get('/', (req, res) => {
    res.send(`
        <div style="font-family: sans-serif; text-align: center; padding: 50px;">
            <h1 style="color: #6366f1;">📊 SentimentPulse API</h1>
            <p>The backend is live and ready to analyze comments.</p>
            <p style="color: #94a3b8;">Health check: <a href="/health">/health</a></p>
        </div>
    `);
});

async function generateWithRetry(content, isSocial, retryCount = 0) {
    const modelsToTry = ["gemini-2.0-flash", "gemini-flash-latest", "gemini-pro-latest"];
    const modelName = modelsToTry[Math.min(retryCount, modelsToTry.length - 1)];
    const currentModel = genAI.getGenerativeModel({ model: modelName });

    let prompt = "";

    if (isSocial) {
        prompt = `
            Task: EXPERT Multilingual Sentiment & Thematic Analysis
            Instructions: 
            1. Analyze ALL provided comments to detect the overall consensus.
            2. Classify each comment as "positive", "negative", or "neutral".
            3. HANDLE sarcasm, slang, and code-switching (e.g., Telugu+English, Hindi+English) with high precision.
            4. GROUP the comments into 3-5 "thematic_clusters" (e.g., "Product Quality", "Pricing").
            5. For each cluster, provide a "sentiment_summary".
            6. Suggest 3 "smart_replies" that address the most common themes. 
               - TONE: Use "slang", "hype", and "emojis" appropriate for social media (e.g., "🔥", "💯", "LFG", "Op", "Next level").
               - LANGUAGE: Match the dominant language of the comments (e.g., if comments are in Telugu slang, reply with Telugu slang).
               - IMPORTANT: The "original_comment" MUST be an exact quote selected directly from the provided Comments array.

            Format: 
            {
              "analysis": [{"comment": "text", "sentiment": "positive|negative|neutral"}],
              "overall_summary": "A deep, detailed high-level overview of the feedback consensus.",
              "thematic_clusters": [
                {"topic": "string", "count": number, "sentiment_summary": "string"}
              ],
              "smart_replies": [{"original_comment": "text", "suggested_reply": "text"}]
            }
            Respond ONLY with valid JSON.
            Comments: ${JSON.stringify(content)}
        `;
    } else {
        prompt = `
            Task: Advanced Website Safety & Trustworthiness Audit
            Instructions:
            1. Analyze the website text and metadata for security risks, bias, and credibility.
            2. Determine an "overall_safety_score" (0-100).
            3. Audit the following specific metrics:
               - "dark_patterns": Count of manipulative language/UI patterns (e.g., fake scarcity, shaming).
               - "malicious_links": Status of outgoing links (None|Few|Many Suspicious).
               - "ssl_status": Is the site using valid HTTPS? (Secure|Insecure).
               - "privacy_policy": Is the policy clear and fair? (Clear & Fair|Vague|Missing).
               - "trackers_count": Estimated number of tracking scripts/cookies.
            4. Provide a "trust_level" (Safe|Caution|Risky) and a detailed "safety_report".
            5. Summarize the main purpose of the site in 2 sentences.

            Format:
            {
              "overall_safety_score": number,
              "safety_report": "string",
              "trust_level": "string",
              "audit_details": {
                "dark_patterns": number,
                "malicious_links": "string",
                "ssl_status": "string",
                "privacy_policy": "string",
                "trackers_count": number
              },
              "site_summary": "string",
              "risks": ["string"]
            }
            Respond ONLY with valid JSON.
            Website Content & Metadata: ${JSON.stringify(content)}
        `;
    }

    try {
        const result = await currentModel.generateContent(prompt);
        return result.response.text();
    } catch (error) {
        if (error.status === 429 && retryCount < 3) {
            console.log(`Rate limited on ${modelName}. Retrying in ${retryCount + 1}s...`);
            await new Promise(resolve => setTimeout(resolve, (retryCount + 1) * 1000));
            return generateWithRetry(content, isSocial, retryCount + 1);
        }
        console.error(`[API Error] Failed to generate content after ${retryCount} retries:`, error.message);
        throw new Error(`AI API Error: Rate limited or unavailable. Please wait a moment and try again.`);
    }
}

app.post('/api/analyze', async (req, res) => {
    const { comments, isSocial } = req.body;

    if (!comments || !Array.isArray(comments) || comments.length === 0) {
        return res.status(400).json({ error: "No content provided to analyze" });
    }

    try {
        const responseText = await generateWithRetry(comments, isSocial);
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        const data = jsonMatch ? JSON.parse(jsonMatch[0]) : null;

        if (!data) throw new Error("Invalid AI response format");

        if (isSocial) {
            const analysis = data.analysis || [];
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
                stats.positivePercent = 0; stats.negativePercent = 0; stats.neutralPercent = 0;
            }

            res.json({
                mode: "social",
                analysis,
                stats,
                summary: data.overall_summary,
                replies: data.smart_replies,
                insight: stats.total > 0 ? getInsight(stats) : "No valid comments analyzed."
            });
        } else {
            res.json({
                mode: "general",
                safety_score: data.overall_safety_score,
                safety_report: data.safety_report,
                audit: data.audit_details,
                risks: data.risks || [],
                trust_level: data.trust_level,
                summary: data.site_summary
            });
        }
    } catch (error) {
        console.error("Analysis error:", error);
        res.status(500).json({ error: error.message });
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
