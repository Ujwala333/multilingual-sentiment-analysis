const PLATFORMS = {
    YOUTUBE: {
        domain: 'youtube.com',
        commentSelector: '#content-text, yt-attributed-string, yt-formatted-string.content-text',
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
        // Multiple selectors tried in order — Instagram obfuscates class names
        commentSelectors: [
            // Post page: comment list items inside <ul>
            'ul li span[dir="auto"]',
            // Reel / post modal: comment text spans
            'div[role="dialog"] ul li span[dir="auto"]',
            // Generic span with dir=auto (catches most comment text)
            'span[dir="auto"]',
            // Article descriptions (post captions)
            'article span[dir="auto"]',
            'div._a9zs span',
        ],
        containerSelector: 'div[role="dialog"] ul, ul._a9ym, article ul, main ul',
        buttonParentSelector: 'div[role="dialog"] form, header, article header'
    },
    FACEBOOK: {
        domain: 'facebook.com',
        commentSelector: 'div[role="article"] div[dir="auto"]',
        containerSelector: 'div[role="main"]',
        buttonParentSelector: 'div[role="complementary"]'
    },
    GENERAL: {
        domain: 'general',
        commentSelector: 'p',
        containerSelector: 'body',
        buttonParentSelector: 'body'
    }
};

function getPlatform() {
    const host = window.location.hostname;
    if (host.includes('youtube.com')) return PLATFORMS.YOUTUBE;
    if (host.includes('x.com') || host.includes('twitter.com')) return PLATFORMS.TWITTER;
    if (host.includes('instagram.com')) return PLATFORMS.INSTAGRAM;
    if (host.includes('facebook.com')) return PLATFORMS.FACEBOOK;
    return PLATFORMS.GENERAL;
}

function querySelectorDeep(selector, root = document) {
    let elements = Array.from(root.querySelectorAll(selector));
    const findDeep = (node) => {
        if (node.shadowRoot) {
            const found = Array.from(node.shadowRoot.querySelectorAll(selector));
            elements = elements.concat(found);
            Array.from(node.shadowRoot.querySelectorAll('*')).forEach(findDeep);
        }
    };
    Array.from(root.querySelectorAll('*')).forEach(findDeep);
    return [...new Set(elements)]; // Unique elements
}

function extractGeneralContent(limit = 15) {
    const headings = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6'))
        .map(h => h.innerText.trim())
        .filter(t => t.length > 10);
    
    const textNodes = Array.from(document.querySelectorAll('p, div, span, li, article, section'))
        .filter(el => !el.children.length) // Only get leaf nodes to avoid massive duplicates
        .map(el => el.innerText.trim())
        .filter(t => t.length > 20 && t.length < 2000);

    let results = [...headings, ...textNodes];

    // Extreme fallback for tiny/unstructured websites
    if (results.length < 3 && document.body) {
        const bodyText = document.body.innerText.split('\n')
            .map(t => t.trim())
            .filter(t => t.length > 20 && t.length < 2000);
        results = [...results, ...bodyText];
    }

    // Remove duplicates
    results = [...new Set(results)];

    return results.slice(0, limit);
}

function extractSafetyMetadata() {
    return {
        protocol: window.location.protocol,
        hostname: window.location.hostname,
        linkCount: document.querySelectorAll('a').length,
        externalLinks: Array.from(document.querySelectorAll('a'))
            .filter(a => a.href && !a.href.includes(window.location.hostname)).length,
        hasPrivacyPolicy: !!Array.from(document.querySelectorAll('a'))
            .find(a => (a.innerText || "").toLowerCase().includes('privacy policy')),
        potentialTrackers: Array.from(document.querySelectorAll('script'))
            .filter(s => s.src && (s.src.includes('analytics') || s.src.includes('pixel') || s.src.includes('tagmanager') || s.src.includes('tracker'))).length,
        metaDescription: document.querySelector('meta[name="description"]')?.content || ""
    };
}

function hasGenericComments() {
    const selectors = ['[id*="comment"]', '[class*="comment"]', '#disqus_thread'];
    let count = 0;
    for (const sel of selectors) {
        count += document.querySelectorAll(sel).length;
    }
    return count > 3; // heuristic: if there are multiple comment-like elements, treat as a comment section
}

function extractComments(limit = 20) {
    const platform = getPlatform();
    if (!platform) return [];

    if (platform === PLATFORMS.GENERAL && !hasGenericComments()) {
        return extractGeneralContent(limit);
    }

    let elements = [];
    
    // Ultra-Deep search for YouTube specifically
    if (platform.domain === 'youtube.com') {
        const ytSelectors = ['#content-text', 'yt-attributed-string', 'yt-core-attributed-string', 'ytd-expander#expander'];
        for (const sel of ytSelectors) {
            const found = querySelectorDeep(sel);
            if (found.length > 0) {
                elements = elements.concat(found);
            }
        }
    } else if (platform.domain === 'instagram.com') {
        // Instagram: try each selector in order, use first that returns results
        for (const sel of platform.commentSelectors) {
            const found = Array.from(document.querySelectorAll(sel));
            if (found.length > 2) { // need at least a few matches to be meaningful
                elements = found;
                console.log(`[SentimentPulse] Instagram selector hit: "${sel}" → ${found.length} elements`);
                break;
            }
        }
    } else if (platform.domain === 'general' && hasGenericComments()) {
        // Dynamically find generic comments
        const commentSelectors = ['[id*="comment"]', '[class*="comment"]'];
        for (const sel of commentSelectors) {
            elements.push(...document.querySelectorAll(sel));
        }
    } else {
        // Standard search for other platforms
        elements = Array.from(document.querySelectorAll(platform.commentSelector));
    }

    // Global Deep Fallback if platform selectors fail
    if (elements.length === 0) {
        const allSpans = querySelectorDeep('span');
        const allPs = querySelectorDeep('p');
        elements = [...allSpans, ...allPs].filter(el => {
            const text = el.innerText.trim();
            return text.length > 15 && text.length < 600 && !el.children.length;
        });
    }

    const blacklist = [
        'view all', 'see translation', 'verified', 'verified •',
        'subscribe', 'join this channel',
        // Instagram UI noise
        'like', 'reply', 'follow', 'following', 'message', 'share',
        'load more comments', 'view replies', 'hide replies',
        'view all comments', 'add a comment…', 'add a comment'
    ];

    const comments = elements
        .map(el => (el.innerText || "").trim())
        .filter(text => {
            const lower = text.toLowerCase();
            return text.length > 5 &&
                text.length < 2000 &&
                !blacklist.includes(lower) &&
                !/^\d+[wdhms]$/.test(lower) && // skip timestamps like "3w", "5h"
                !/^\d+$/.test(lower);           // skip pure number strings (like counts)
        })
        .slice(0, limit);

    return [...new Set(comments)]; // Remove duplicates
}

async function deepScan(limit = 100) {
    console.log("[SentimentPulse] Starting Deep Scan...");
    const platform = getPlatform();

    // Kickstart the page
    if (platform.domain === 'youtube.com') {
        const commentsSection = document.querySelector('#comments');
        if (commentsSection) {
            commentsSection.scrollIntoView({ behavior: 'smooth' });
            await new Promise(r => setTimeout(r, 1000));
        }
        window.scrollBy(0, 500);
        await new Promise(r => setTimeout(r, 500));
    }

    let comments = [];
    let previousCount = 0;
    let retries = 0;
    const maxScrolls = 25; // Good enough to reach ~100-150 comments usually

    for (let i = 0; i < maxScrolls; i++) {
        // Find current elements based on platform
        let currentElements = [];
        if (platform.domain === 'youtube.com') {
            const ytSelectors = ['#content-text', 'yt-attributed-string', 'yt-core-attributed-string', 'ytd-expander#expander'];
            for (const sel of ytSelectors) {
                currentElements.push(...querySelectorDeep(sel));
            }
        } else if (platform.domain === 'instagram.com') {
            for (const sel of platform.commentSelectors) {
                const found = Array.from(document.querySelectorAll(sel));
                if (found.length > 2) { 
                    currentElements = found; 
                    break; 
                }
            }
        } else if (platform.domain === 'general' && hasGenericComments()) {
            const commentSelectors = ['[id*="comment"]', '[class*="comment"]'];
            for (const sel of commentSelectors) {
                currentElements.push(...document.querySelectorAll(sel));
            }
        } else {
            currentElements = Array.from(document.querySelectorAll(platform.commentSelector));
        }

        // Universal Scrolling: find the last comment element and scroll it into view
        // This forces the browser to natively scroll whatever container (dialog, main, aside) it's inside
        if (currentElements.length > 0) {
            const lastElement = currentElements[currentElements.length - 1];
            try {
                lastElement.scrollIntoView({ behavior: 'smooth', block: 'end' });
            } catch(e) {}
        } else {
            // Kickstart if nothing found yet
            window.scrollBy(0, 800);
        }

        await new Promise(r => setTimeout(r, 1200));

        comments = extractComments(limit);
        console.log(`[SentimentPulse] Scanned ${comments.length} comments...`);

        if (comments.length >= limit) break;

        if (comments.length > 0 && comments.length === previousCount) {
            retries++;
            // If scrollIntoView isn't loading more, explicitly find the closest scrollable container and shove it down
            if (currentElements.length > 0) {
                let parent = currentElements[currentElements.length - 1].parentElement;
                while (parent && parent !== document.body && parent !== document.documentElement) {
                    const style = window.getComputedStyle(parent);
                    if (parent.scrollHeight > parent.clientHeight && (style.overflowY === 'auto' || style.overflowY === 'scroll' || style.overflow === 'hidden')) {
                        parent.scrollTop += 1500;
                        break;
                    }
                    parent = parent.parentElement;
                }
            }
            window.scrollBy(0, 1500); // Fallback page scroll

            if (retries > 4) break;
        } else if (comments.length === 0) {
            window.scrollBy(0, 1500);
            retries++;
            if (retries > 6) break;
        } else {
            retries = 0;
        }
        previousCount = comments.length;
    }
    return comments;
}

// Listen for messages from the popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "GET_COMMENTS") {
        const platform = getPlatform();
        const isSocial = platform !== PLATFORMS.GENERAL || hasGenericComments();
        const comments = extractComments(50);
        const metadata = !isSocial ? extractSafetyMetadata() : null;

        sendResponse({ 
            comments, 
            platform: platform.domain,
            isSocial,
            url: window.location.href,
            metadata
        });
    } else if (request.action === "DEEP_SCAN") {
        const platform = getPlatform();
        const isSocial = platform !== PLATFORMS.GENERAL || hasGenericComments();
        
        deepScan(150).then(comments => {
            const metadata = !isSocial ? extractSafetyMetadata() : null;
            sendResponse({ 
                comments, 
                platform: platform.domain,
                isSocial,
                url: window.location.href,
                metadata
            });
        });
        return true; 
    } else if (request.action === "ANALYZE_COMMENTS") {
        const isSocial = request.isSocial;
        const comments = request.comments;
        const metadata = !isSocial ? extractSafetyMetadata() : null;

        chrome.runtime.sendMessage({ 
            action: "ANALYZE_COMMENTS", 
            comments: metadata ? [...comments, `METADATA: ${JSON.stringify(metadata)}`] : comments, 
            isSocial 
        }, response => {
            sendResponse(response);
        });
        return true;
    }
    return true;
});

// --- INJECTION LOGIC ---

function injectAnalyzeButton() {
    const platform = getPlatform();
    if (!platform || document.getElementById('sp-analyze-btn')) return;

    // Instagram: try multiple candidate parents since layout varies by page type
    let parent = null;
    if (platform.domain === 'instagram.com') {
        const igParentSelectors = [
            'div[role="dialog"] form',       // Post/reel modal comment form
            'article header',                // Profile post header
            'header',                        // General header
            'div[role="dialog"] > div',     // Dialog wrapper
            'main header',                   // Explore page
        ];
        for (const sel of igParentSelectors) {
            const el = document.querySelector(sel);
            if (el) { parent = el; break; }
        }
    } else {
        parent = document.querySelector(platform.buttonParentSelector);
    }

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
            const isSocial = getPlatform() !== PLATFORMS.GENERAL || hasGenericComments();
            const metadata = !isSocial ? extractSafetyMetadata() : null;
            const finalContent = metadata ? [...comments, `METADATA: ${JSON.stringify(metadata)}`] : comments;

            // Communicate with background script to reach backend (to avoid CORS/API exposure in content script)
            chrome.runtime.sendMessage({ action: "ANALYZE_COMMENTS", comments: finalContent, isSocial }, (response) => {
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

    if (data.mode === 'general') {
        overlay.innerHTML = `
            <div class="sp-overlay-header">
                <div class="sp-brand">🛡️ Website Safety Audit</div>
                <button class="sp-close-btn" onclick="this.parentElement.parentElement.remove()">✕</button>
            </div>
            <div class="sp-safety-score-container">
                <div class="sp-gauge">
                    <svg viewBox="0 0 100 100">
                        <circle class="sp-gauge-bg" cx="50" cy="50" r="45"></circle>
                        <circle class="sp-gauge-fill" cx="50" cy="50" r="45" style="stroke-dasharray: ${data.safety_score * 2.82}, 282.6;"></circle>
                    </svg>
                    <div class="sp-score-text">
                        <span class="sp-score-val">${data.safety_score}</span>
                        <span class="sp-score-max">100</span>
                    </div>
                </div>
                <div class="sp-trust-level ${data.trust_level.toLowerCase()}">TRUST LEVEL: ${data.trust_level}</div>
            </div>
            <div class="sp-audit-details">
                <div class="sp-audit-item">
                    <span class="sp-audit-icon ${data.audit.dark_patterns === 0 ? 'safe' : 'warn'}"></span>
                    <span class="sp-audit-label">Dark Patterns Detected:</span>
                    <span class="sp-audit-val">${data.audit.dark_patterns}</span>
                </div>
                <div class="sp-audit-item">
                    <span class="sp-audit-icon ${data.audit.malicious_links === 'None' ? 'safe' : 'warn'}"></span>
                    <span class="sp-audit-label">Malicious Links:</span>
                    <span class="sp-audit-val">${data.audit.malicious_links}</span>
                </div>
                <div class="sp-audit-item">
                    <span class="sp-audit-icon ${data.audit.ssl_status === 'Secure' ? 'safe' : 'warn'}"></span>
                    <span class="sp-audit-label">SSL/TLS Security:</span>
                    <span class="sp-audit-val">${data.audit.ssl_status}</span>
                </div>
                <div class="sp-audit-item">
                    <span class="sp-audit-icon ${data.audit.privacy_policy.includes('Clear') ? 'safe' : 'warn'}"></span>
                    <span class="sp-audit-label">Privacy Policy:</span>
                    <span class="sp-audit-val">${data.audit.privacy_policy}</span>
                </div>
                <div class="sp-audit-item">
                    <span class="sp-audit-icon ${data.audit.trackers_count < 5 ? 'safe' : 'warn'}"></span>
                    <span class="sp-audit-label">Trackers Found:</span>
                    <span class="sp-audit-val">${data.audit.trackers_count}</span>
                </div>
            </div>
            <div class="sp-actions">
                <button class="sp-full-report-btn">View Full Report</button>
            </div>
        `;
    } else if (data.stats.total === 0) {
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

    const downloadBtn = document.getElementById('sp-download-csv');
    if (downloadBtn) {
        downloadBtn.onclick = () => {
            downloadCSV(data.analysis);
        };
    }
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
