# 📊 Sentiment Pulse

**Sentiment Pulse** is a Chrome extension that analyzes social media comments in real-time using AI. It provides sentiment breakdowns (Positive, Neutral, Negative) and AI-generated insights for YouTube, X (Twitter), and Instagram.

## ✨ Features
*   **Multilingual Support**: Detects sentiment in English, Hindi, Telugu, Tamil, and Urdu.
*   **Romanized Text Handling**: Understands slang like "chala bagundi" or "badhia tha".
*   **Premium UI**: Sleek glassmorphism dashboard.
*   **Fast Scraper**: Extracts comments directly from the current page.

## 📂 Project Structure
*   `backend/`: Node.js Express server with Gemini 1.5 Flash.
*   `extension/`: Manifest V3 browser extension.
*   `artifacts/`: Project documentation and plans.

## 🛠️ Quick Start
1.  **Backend**: Run `npm install` and `npm start` in the `backend/` folder. (Requires `GEMINI_API_KEY` in `.env`).
2.  **Extension**: Load the `extension/` folder via `chrome://extensions/`.

For detailed setup instructions, see [walkthrough.md](artifacts/walkthrough.md).
