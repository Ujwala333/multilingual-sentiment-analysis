# 📊 Sentiment Pulse AI

**Sentiment Pulse** is a professional-grade Chrome Extension designed for real-time multilingual sentiment analysis and website safety auditing. Powered by **Google Gemini AI**, it transforms messy social media comments and website data into actionable insights with a stunning, premium UI.

---

## ✨ Key Features

### 1. 🌍 Expert Multilingual Analysis
Understand the vibe in any language. Sentiment Pulse handles:
*   **Languages**: English, Hindi, Telugu, Tamil, Urdu, and more.
*   **Romanized Slang**: Expertly interprets code-switching and slang (e.g., *"chala bagundi"*, *"badhia tha"*, *"Next level 🔥"*).

### 2. 📊 Real-Time Dashboard
A sleek, glassmorphic interface that provides:
*   **Sentiment Breakdown**: Visual percentage of Positive, Neutral, and Negative feedback.
*   **AI Insights**: High-level summaries of the consensus.
*   **Thematic Clusters**: Automatically groups comments into topics (e.g., "Product Quality", "Pricing").
*   **Smart Replies**: AI-generated reply suggestions that match the tone and language of your audience.

## 📸 How it Works (Demos)

### 1. Social Media Sentiment (Reddit Example)
Analyze complex discussions in real-time. The AI handles slang, sarcasm, and multi-language consensus.
![Reddit Analysis Demo](assets/reddit_analysis.png)

### 2. Website Safety Audit (Risky vs. Safe)
Instantly audit any website for security risks, dark patterns, and trustworthiness.

| **Risky Site Audit (e.g., Piracy/Mirror Sites)** | **Safe Site Audit (e.g., E-commerce/Official Sites)** |
| :--- | :--- |
| ![Risky Site Audit](assets/safety_audit_risky.png) | ![Safe Site Audit](assets/safety_audit_safe.png) |
| *Detects dark patterns, malicious links, and missing policies.* | *Verifies SSL, privacy protocols, and overall trust.* |

---

### 3. 🛡️ Website Safety & Trust Audit
Not just for social media! Use it on any website to detect:
*   **Safety Score**: Overall trustworthiness rating (0-100).
*   **Dark Patterns**: Detects manipulative UI language.
*   **Security Audit**: Checks SSL status, malicious links, and tracking scripts.

### 4. ⚡ Deep Scan & Scraper
*   **Auto-Scroll**: Automatically scans through hundreds of comments on YouTube, X (Twitter), and Instagram.
*   **CSV Export**: Download your analysis data for external reporting.

---

## 🚀 Quick Start

### 1. Backend Setup (Node.js)
The backend acts as the bridge to Gemini AI.
1.  Navigate to the `backend/` directory.
2.  Create a `.env` file and add your Gemini API Key:
    ```env
    GEMINI_API_KEY=your_api_key_here
    PORT=3000
    ```
3.  Install dependencies and start the server:
    ```bash
    npm install
    npm start
    ```
    *The server will run on `http://localhost:3000`.*

### 2. Extension Installation
1.  Open Chrome and navigate to `chrome://extensions/`.
2.  Enable **Developer mode** (toggle in the top right).
3.  Click **Load unpacked**.
4.  Select the `extension/` folder from this repository.

---

## 🛠️ Technology Stack
*   **Frontend**: HTML5, Vanilla CSS (Glassmorphism), JavaScript (ES6+).
*   **Backend**: Node.js, Express.
*   **AI Engine**: Google Generative AI (Gemini 2.0 Flash).
*   **Permissions**: Manifest V3, Scripting, ActiveTab, Storage.

---

## 📂 Project Structure
```text
├── backend/                # Express Server Logic
│   ├── server.js           # Core API & AI Integration
│   └── .env                # Configuration (Git Ignored)
├── extension/              # Chrome Extension Files
│   ├── popup/              # Dashboard UI & Logic
│   ├── content/            # In-page Scraper & UI Injection
│   ├── background/         # Service Worker & API Proxy
│   └── icons/              # Brand Assets
└── README.md               # You are here!
```

---

## 🛡️ Privacy & Security
*   **Local Processing**: Scraping happens entirely in your browser.
*   **Secure Proxy**: API calls are proxied through your local backend to keep API keys safe and prevent CORS issues.

---
*Created with ❤️ by the Sentiment Pulse Team.*
