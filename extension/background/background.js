const BACKEND_URL = 'https://multilingual-sentiment-analysis-17on.onrender.com/api/analyze';

chrome.runtime.onInstalled.addListener(() => {
    console.log("SentimentPulse Extension Installed Successfully");
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "ANALYZE_COMMENTS") {
        fetch(BACKEND_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                comments: request.comments,
                isSocial: request.isSocial !== undefined ? request.isSocial : true
            })
        })
            .then(res => res.json())
            .then(data => sendResponse(data))
            .catch(err => {
                console.error("Fetch Error:", err);
                const errorMsg = err.name === 'AbortError' ? "Request Timed Out (Render waking up?)" : err.message;
                sendResponse({ error: `Connection Failed: ${errorMsg}. Please ensure the backend is active at ${BACKEND_URL}` });
            });

        return true; // Keep channel open for async response
    }
});
