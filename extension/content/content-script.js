const PLATFORMS = {
    YOUTUBE: {
        domain: 'youtube.com',
        commentSelector: '#content-text',
        containerSelector: '#comments',
        buttonParentSelector: '#secondary-inner'
    },
    TWITTER: {
        domain: 'x.com',
        commentSelector: '[data-testid="tweetText"]',
        containerSelector: 'section[role="region"]',
        buttonParentSelector: '[data-testid="sidebarColumn"]'
    },
    INSTAGRAM: {
        domain: 'instagram.com',
        commentSelector: 'span._ap3a._aaco._aacw._aacx._aad7._aade',
        containerSelector: 'ul.x78zum5.x1q0g3np.x1iyjqo2',
        buttonParentSelector: 'div._ae9f'
    },
    FACEBOOK: {
        domain: 'facebook.com',
        commentSelector: 'div[role="article"] div[dir="auto"]',
        containerSelector: 'div[role="main"]',
        buttonParentSelector: 'div[role="complementary"]'
    }
};

function getPlatform() {
    const host = window.location.hostname;
    if (host.includes('youtube.com')) return PLATFORMS.YOUTUBE;
    if (host.includes('x.com') || host.includes('twitter.com')) return PLATFORMS.TWITTER;
    if (host.includes('instagram.com')) return PLATFORMS.INSTAGRAM;
    if (host.includes('facebook.com')) return PLATFORMS.FACEBOOK;
    return null;
}

function extractComments(limit = 100) {
    const platform = getPlatform();
    if (!platform) return [];

    let elements = document.querySelectorAll(platform.commentSelector);

    // Fallback for Facebook obfuscation
    if (platform.domain === 'facebook.com' && elements.length === 0) {
        elements = document.querySelectorAll('div[data-ad-preview="message"]');
    }

    const blacklist = ['reply', 'view all', 'translate', 'follow', 'see translation', 'verified', 'verified •'];

    const comments = Array.from(elements)
        .map(el => el.innerText.trim())
        .filter(text => {
            const lower = text.toLowerCase();
            return text.length > 5 &&
                text.length < 1000 &&
                !blacklist.some(word => lower.includes(word));
        })
        .slice(0, limit);

    return [...new Set(comments)]; // Remove duplicates
}

// Listen for messages from the popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "GET_COMMENTS") {
        const comments = extractComments();
        sendResponse({ comments, platform: getPlatform() });
    }
    return true;
});

// --- INJECTION LOGIC ---

function injectAnalyzeButton() {
    const platform = getPlatform();
    if (!platform || document.getElementById('sp-analyze-btn')) return;

    const parent = document.querySelector(platform.buttonParentSelector);
    if (!parent) return;

    const btn = document.createElement('button');
    btn.id = 'sp-analyze-btn';
    btn.className = 'sp-analyze-btn';
    btn.innerHTML = `
        <span class="sp-icon">📊</span>
        Analyze Comments
    `;

    btn.onclick = async () => {
        btn.innerHTML = '<span class="sp-spinner"></span> Analyzing...';
        btn.disabled = true;

        const comments = extractComments();
        if (comments.length === 0) {
            alert("No comments found! Try scrolling down.");
            resetBtn(btn);
            return;
        }

        try {
            // Communicate with background script to reach backend (to avoid CORS/API exposure in content script)
            chrome.runtime.sendMessage({ action: "ANALYZE_COMMENTS", comments }, (response) => {
                if (response && response.error) {
                    alert("Analysis failed: " + response.error);
                } else {
                    showInPageResults(response);
                }
                resetBtn(btn);
            });
        } catch (err) {
            console.error(err);
            alert("Connection error. Is the backend running?");
            resetBtn(btn);
        }
    };

    parent.prepend(btn);
}

function resetBtn(btn) {
    btn.innerHTML = '<span class="sp-icon">📊</span> Analyze Comments';
    btn.disabled = false;
}

function showInPageResults(data) {
    // Remove existing results if any
    const existing = document.getElementById('sp-results-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'sp-results-overlay';
    overlay.className = 'sp-results-overlay';

    if (data.stats.total === 0) {
        overlay.innerHTML = `
            <div class="sp-overlay-header">
                <div class="sp-brand">📊 SentimentPulse</div>
                <button class="sp-close-btn" onclick="this.parentElement.parentElement.remove()">✕</button>
            </div>
            <div class="sp-no-data">
                📭 No comments were found on this part of the page. <br>
                Try scrolling down to load more!
            </div>
        `;
    } else {
        overlay.innerHTML = `
            <div class="sp-overlay-header">
                <div class="sp-brand">📊 SentimentPulse</div>
                <button class="sp-close-btn" onclick="this.parentElement.parentElement.remove()">✕</button>
            </div>
            <div class="sp-stats">
                <div class="sp-stat pos">😊 ${data.stats.positivePercent}%</div>
                <div class="sp-stat neu">😐 ${data.stats.neutralPercent}%</div>
                <div class="sp-stat neg">😡 ${data.stats.negativePercent}%</div>
            </div>
            <div class="sp-insight">${data.insight}</div>
            <div class="sp-actions">
                <button id="sp-download-csv" class="sp-action-btn">
                    📥 Export CSV
                </button>
            </div>
        `;
    }

    document.body.appendChild(overlay);

    document.getElementById('sp-download-csv').onclick = () => {
        downloadCSV(data.analysis);
    };
}

function downloadCSV(analysis) {
    const headers = ["Comment", "Sentiment"];
    const rows = analysis.map(item => [
        `"${item.comment.replace(/"/g, '""')}"`,
        item.sentiment
    ]);

    const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);

    link.setAttribute("href", url);
    link.setAttribute("download", `sentiment_report_${new Date().getTime()}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Watch for DOM changes to inject button (since social media pages are SPAs)
const observer = new MutationObserver(() => {
    injectAnalyzeButton();
});

observer.observe(document.body, { childList: true, subtree: true });

console.log("SentimentPulse Content Script Loaded & Watching");
