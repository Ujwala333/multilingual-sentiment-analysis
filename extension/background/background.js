const BACKEND_URL = 'http://127.0.0.1:3000/api/analyze';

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
                sendResponse({ error: `Backend Unreachable: ${err.message}. Check if server is running on port 3000.` });
            });

        return true; // Keep channel open for async response
    }
});
