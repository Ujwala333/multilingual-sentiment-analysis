const analyzeBtn = document.getElementById('analyze-btn');
const resetBtn = document.getElementById('reset-btn');
const initialView = document.getElementById('initial-view');
const loadingView = document.getElementById('loading-view');
const resultsView = document.getElementById('results-view');
const platformBadge = document.getElementById('platform-badge');

// Result elements
const posVal = document.getElementById('pos-val');
const neuVal = document.getElementById('neu-val');
const negVal = document.getElementById('neg-val');
const barPos = document.getElementById('bar-pos');
const barNeu = document.getElementById('bar-neu');
const barNeg = document.getElementById('bar-neg');
const insightText = document.getElementById('insight-text');

const BACKEND_URL = 'http://localhost:3000/api/analyze';

analyzeBtn.addEventListener('click', async () => {
    showLoading(true);

    try {
        // 1. Send message to content script to get comments
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        
        chrome.tabs.sendMessage(tab.id, { action: "GET_COMMENTS" }, async (response) => {
            if (!response || !response.comments || response.comments.length === 0) {
                alert("No comments found! Try scrolling down or checking a post.");
                showLoading(false);
                return;
            }

            // 2. Send comments to backend
            try {
                const analysisResult = await callBackend(response.comments);
                renderResults(analysisResult);
            } catch (error) {
                console.error(error);
                alert("Failed to connect to backend. Make sure it's running.");
                showLoading(false);
            }
        });
    } catch (error) {
        console.error(error);
        showLoading(false);
    }
});

resetBtn.addEventListener('click', () => {
    resultsView.classList.add('hidden');
    initialView.classList.remove('hidden');
});

async function callBackend(comments) {
    const res = await fetch(BACKEND_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ comments })
    });
    return await res.json();
}

function renderResults(data) {
    const { stats, insight } = data;
    
    posVal.innerText = `${stats.positivePercent}%`;
    neuVal.innerText = `${stats.neutralPercent}%`;
    negVal.innerText = `${stats.negativePercent}%`;

    barPos.style.width = `${stats.positivePercent}%`;
    barNeu.style.width = `${stats.neutralPercent}%`;
    barNeg.style.width = `${stats.negativePercent}%`;

    insightText.innerText = insight;

    showLoading(false);
    initialView.classList.add('hidden');
    resultsView.classList.remove('hidden');
}

function showLoading(isLoading) {
    if (isLoading) {
        initialView.classList.add('hidden');
        loadingView.classList.remove('hidden');
    } else {
        loadingView.classList.add('hidden');
    }
}

// Check current site to update badge
chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
    if (tab.url.includes('youtube.com')) platformBadge.innerText = 'YouTube Detected';
    else if (tab.url.includes('x.com') || tab.url.includes('twitter.com')) platformBadge.innerText = 'X Detected';
    else if (tab.url.includes('instagram.com')) platformBadge.innerText = 'Instagram Detected';
    else platformBadge.innerText = 'Not Supported';
});
