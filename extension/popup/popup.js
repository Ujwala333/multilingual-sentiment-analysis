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

const BACKEND_URL = 'https://multilingual-sentiment-analysis-17on.onrender.com/api/analyze';
const HEALTH_URL = 'https://multilingual-sentiment-analysis-17on.onrender.com/health';

async function checkConnection() {
    const statusEl = document.getElementById('connection-status');
    const statusText = statusEl.querySelector('.status-text');
    
    try {
        const res = await fetch(HEALTH_URL);
        if (res.ok) {
            statusEl.className = 'connection-status connected';
            statusText.innerText = 'Linked';
        } else {
            throw new Error();
        }
    } catch (e) {
        statusEl.className = 'connection-status disconnected';
        statusText.innerText = 'No Link';
    }
}

// Initial check
checkConnection();
setInterval(checkConnection, 10000); // Check every 10s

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
        
        const action = "DEEP_SCAN";
        document.querySelector('#loading-view p').innerText = "Scrolling & Scanning all comments...";
        
        chrome.tabs.sendMessage(tab.id, { action }, async (response) => {
            if (chrome.runtime.lastError) {
                console.error("Connection error:", chrome.runtime.lastError);
                alert("Extension updated! Please REFRESH the current page to continue.");
                showLoading(false);
                return;
            }

            if (!response || !response.comments || response.comments.length === 0) {
                alert("No content detected! \n\nTip: For social media, make sure comments are visible. For general sites, make sure there is readable text.");
                showLoading(false);
                return;
            }

            try {
                const finalComments = response.metadata ? [...response.comments, `METADATA: ${JSON.stringify(response.metadata)}`] : response.comments;
                const analysisResult = await callBackend(finalComments, response.isSocial);
                renderResults(analysisResult);
            } catch (error) {
                console.error("Analysis Error:", error);
                alert("Analysis Failed: " + error.message + "\n\nTip: If Render is waking up, this might take 30s. Try again in a moment.");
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

async function callBackend(comments, isSocial) {
    const res = await fetch(BACKEND_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ comments, isSocial })
    });
    return await res.json();
}

function renderResults(data) {
    if (data.error) {
        alert("AI Analysis Error: " + data.error);
        showLoading(false);
        initialView.classList.remove('hidden');
        return;
    }

    const socialSection = document.getElementById('social-results');
    const safetySection = document.getElementById('safety-results');

    if (data.mode === 'social') {
        socialSection.classList.remove('hidden');
        safetySection.classList.add('hidden');
        renderSocialResults(data);
    } else {
        socialSection.classList.add('hidden');
        safetySection.classList.remove('hidden');
        renderSafetyResults(data);
    }

    showLoading(false);
    initialView.classList.add('hidden');
    resultsView.classList.remove('hidden');
}

function renderSocialResults(data) {
    const { stats, insight, summary, replies, thematic_clusters } = data;
    
    posVal.innerText = `${stats.positivePercent}%`;
    neuVal.innerText = `${stats.neutralPercent}%`;
    negVal.innerText = `${stats.negativePercent}%`;

    barPos.style.width = `${stats.positivePercent}%`;
    barNeu.style.width = `${stats.neutralPercent}%`;
    barNeg.style.width = `${stats.negativePercent}%`;

    insightText.innerText = insight;
    summaryText.innerText = summary || "No detailed summary available.";

    renderThematicClusters(thematic_clusters);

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
}

function renderThematicClusters(clusters) {
    const list = document.getElementById('clusters-list');
    list.innerHTML = '';
    if (clusters && clusters.length > 0) {
        clusters.forEach(c => {
            const item = document.createElement('div');
            item.className = 'cluster-item';
            item.innerHTML = `
                <div class="cluster-header">
                    <strong>${c.topic}</strong>
                    <span class="count">${c.count} mentions</span>
                </div>
                <p class="cluster-desc">${c.sentiment_summary}</p>
            `;
            list.appendChild(item);
        });
    } else {
        list.innerHTML = '<p class="text-dim">No thematic clusters identified.</p>';
    }
}

function renderSafetyResults(data) {
    const scoreEl = document.getElementById('safety-score');
    const badgeEl = document.getElementById('safety-badge');
    const reportEl = document.getElementById('safety-report');
    const risksEl = document.getElementById('risks-list');

    scoreEl.innerText = data.safety_score;
    badgeEl.innerText = data.trust_level || 'Unknown';
    badgeEl.className = `trust-badge ${(data.trust_level || 'caution').toLowerCase()}`;
    reportEl.innerText = data.safety_report;

    // Detailed Audit Items
    const auditContainer = document.getElementById('audit-items');
    if (auditContainer && data.audit) {
        auditContainer.innerHTML = `
            <div class="audit-item">
                <span class="audit-icon ${data.audit.dark_patterns === 0 ? 'safe' : 'warn'}"></span>
                <span class="audit-label">Dark Patterns Detected:</span>
                <span class="audit-val">${data.audit.dark_patterns}</span>
            </div>
            <div class="audit-item">
                <span class="audit-icon ${data.audit.malicious_links === 'None' ? 'safe' : 'warn'}"></span>
                <span class="audit-label">Malicious Links:</span>
                <span class="audit-val">${data.audit.malicious_links}</span>
            </div>
            <div class="audit-item">
                <span class="audit-icon ${data.audit.ssl_status === 'Secure' ? 'safe' : 'warn'}"></span>
                <span class="audit-label">SSL/TLS Security:</span>
                <span class="audit-val">${data.audit.ssl_status}</span>
            </div>
            <div class="audit-item">
                <span class="audit-icon ${(data.audit.privacy_policy && data.audit.privacy_policy.includes('Clear')) ? 'safe' : 'warn'}"></span>
                <span class="audit-label">Privacy Policy:</span>
                <span class="audit-val">${data.audit.privacy_policy || 'N/A'}</span>
            </div>
            <div class="audit-item">
                <span class="audit-icon ${data.audit.trackers_count < 5 ? 'safe' : 'warn'}"></span>
                <span class="audit-label">Trackers Found:</span>
                <span class="audit-val">${data.audit.trackers_count}</span>
            </div>
        `;
    }

    risksEl.innerHTML = '';
    if (data.risks && data.risks.length > 0) {
        data.risks.forEach(risk => {
            const li = document.createElement('li');
            li.innerText = risk;
            risksEl.appendChild(li);
        });
    } else {
        risksEl.innerHTML = '<li>No significant risks detected.</li>';
    }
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
    const url = tab.url;
    if (url.includes('youtube.com')) platformBadge.innerText = 'YouTube';
    else if (url.includes('x.com') || url.includes('twitter.com')) platformBadge.innerText = 'X (Twitter)';
    else if (url.includes('instagram.com')) platformBadge.innerText = 'Instagram';
    else if (url.includes('facebook.com')) platformBadge.innerText = 'Facebook';
    else {
        try {
            const domain = new URL(url).hostname.replace(/^www\./, '');
            const siteName = domain.split('.')[0];
            platformBadge.innerText = siteName.charAt(0).toUpperCase() + siteName.slice(1);
        } catch (e) {
            platformBadge.innerText = 'Website';
        }
    }
});
