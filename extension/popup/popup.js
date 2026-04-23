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
const summaryText = document.getElementById('summary-text');
const repliesList = document.getElementById('replies-list');

const BACKEND_URL = 'http://localhost:3000/api/analyze';

// Tab Logic
const tabBtns = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');

tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-tab');

        tabBtns.forEach(b => b.classList.remove('active'));
        tabContents.forEach(c => c.classList.remove('active'));

        btn.classList.add('active');
        document.getElementById(target).classList.add('active');
    });
});

analyzeBtn.addEventListener('click', async () => {
    showLoading(true);

    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        
        chrome.tabs.sendMessage(tab.id, { action: "GET_COMMENTS" }, async (response) => {
            if (!response || !response.comments || response.comments.length === 0) {
                alert("No comments found! Try scrolling down or checking a post.");
                showLoading(false);
                return;
            }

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
    // Reset tabs
    tabBtns[0].click();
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
    const { stats, insight, summary, replies } = data;
    
    posVal.innerText = `${stats.positivePercent}%`;
    neuVal.innerText = `${stats.neutralPercent}%`;
    negVal.innerText = `${stats.negativePercent}%`;

    barPos.style.width = `${stats.positivePercent}%`;
    barNeu.style.width = `${stats.neutralPercent}%`;
    barNeg.style.width = `${stats.negativePercent}%`;

    insightText.innerText = insight;
    summaryText.innerText = summary || "No detailed summary available.";

    // Render Replies
    repliesList.innerHTML = '';
    if (replies && replies.length > 0) {
        replies.forEach(reply => {
            const card = document.createElement('div');
            card.className = 'reply-card';
            card.innerHTML = `
                <span class="orig">"${reply.original_comment.substring(0, 60)}..."</span>
                <span class="suggested">${reply.suggested_reply}</span>
                <button class="copy-btn">Copy Reply</button>
            `;
            
            const copyBtn = card.querySelector('.copy-btn');
            copyBtn.addEventListener('click', () => {
                navigator.clipboard.writeText(reply.suggested_reply);
                copyBtn.innerText = 'Copied!';
                setTimeout(() => copyBtn.innerText = 'Copy Reply', 2000);
            });

            repliesList.appendChild(card);
        });
    } else {
        repliesList.innerHTML = '<p class="text-dim">No reply suggestions generated.</p>';
    }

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

// Check current site
chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
    if (tab.url.includes('youtube.com')) platformBadge.innerText = 'YouTube Detected';
    else if (tab.url.includes('x.com') || tab.url.includes('twitter.com')) platformBadge.innerText = 'X Detected';
    else if (tab.url.includes('instagram.com')) platformBadge.innerText = 'Instagram Detected';
    else platformBadge.innerText = 'Not Supported';
});
