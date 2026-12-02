const questionInput = document.getElementById('questionInput');
const askButton = document.getElementById('askButton');
const loadingIndicator = document.getElementById('loadingIndicator');
const outputArea = document.getElementById('outputArea');
const questionsCountEl = document.getElementById('questionsCount');
const copyResponseBtn = document.getElementById('copyResponseBtn');
const themeToggleBtn = document.getElementById('themeToggleBtn');
const themeIcon = document.getElementById('themeIcon');
const themeText = document.getElementById('themeText');
const historyListEl = document.getElementById('historyList');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');

const HISTORY_KEY = 'code_mentor_history_v1';
const THEME_KEY = 'code_mentor_theme_v1';

let lastRawAnswer = '';

function escapeHtml(str) {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatInlineMarkdown(text) {
    let html = escapeHtml(text);
    // Format code spans first while protecting their contents from bold/italic transforms
    const inlineCodes = [];
    html = html.replace(/`([^`]+)`/g, (_m, code) => {
        const idx = inlineCodes.length;
        inlineCodes.push(`<code>${code}</code>`);
        return `@@INLINE_CODE_${idx}@@`;
    });
    // Clean simple inline math like $O(\log N)$ or $O(1)$ into readable code spans
    html = html.replace(/\$([^$]+)\$/g, (_m, expr) => {
        const cleaned = expr
            .replace(/\\log\b/g, 'log')
            .replace(/\\approx/g, '≈')
            .replace(/\\times/g, '×')
            .replace(/\\le\b/g, '≤')
            .replace(/\\ge\b/g, '≥');
        return `<code>${cleaned}</code>`;
    });
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    html = html.replace(/@@INLINE_CODE_(\d+)@@/g, (_m, idx) => inlineCodes[Number(idx)]);
    return html;
}

function renderMarkdown(markdownText) {
    const codeBlocks = [];
    const placeholderPrefix = '@@CODE_BLOCK_';

    // Extract triple-backtick code blocks first so inner HTML/symbols stay safe
    const stripped = markdownText.replace(/```([a-zA-Z0-9_+-]*)\n?([\s\S]*?)```/g, (_match, _lang, code) => {
        const index = codeBlocks.length;
        codeBlocks.push(`<pre><code>${escapeHtml(code.trim())}</code></pre>`);
        return `\n${placeholderPrefix}${index}@@\n`;
    });

    const lines = stripped.split('\n');
    const htmlParts = [];
    let listTag = null;

    const closeList = () => {
        if (listTag) {
            htmlParts.push(`</${listTag}>`);
            listTag = null;
        }
    };

    for (const rawLine of lines) {
        const line = rawLine.trim();

        if (!line) {
            closeList();
            continue;
        }

        const blockMatch = line.match(/^@@CODE_BLOCK_(\d+)@@$/);
        if (blockMatch) {
            closeList();
            htmlParts.push(codeBlocks[Number(blockMatch[1])]);
            continue;
        }

        if (/^---+$/.test(line)) {
            closeList();
            htmlParts.push('<hr>');
        } else if (line.startsWith('### ')) {
            closeList();
            htmlParts.push(`<h4>${formatInlineMarkdown(line.slice(4))}</h4>`);
        } else if (line.startsWith('## ')) {
            closeList();
            htmlParts.push(`<h3>${formatInlineMarkdown(line.slice(3))}</h3>`);
        } else if (line.startsWith('# ')) {
            closeList();
            htmlParts.push(`<h2>${formatInlineMarkdown(line.slice(2))}</h2>`);
        } else if (line.startsWith('- ') || line.startsWith('* ')) {
            if (listTag !== 'ul') {
                closeList();
                htmlParts.push('<ul>');
                listTag = 'ul';
            }
            htmlParts.push(`<li>${formatInlineMarkdown(line.slice(2))}</li>`);
        } else if (/^\d+\.\s+/.test(line)) {
            if (listTag !== 'ol') {
                closeList();
                htmlParts.push('<ol>');
                listTag = 'ol';
            }
            htmlParts.push(`<li>${formatInlineMarkdown(line.replace(/^\d+\.\s+/, ''))}</li>`);
        } else {
            closeList();
            htmlParts.push(`<p>${formatInlineMarkdown(line)}</p>`);
        }
    }

    closeList();
    return htmlParts.join('');
}

function getHistory() {
    try {
        return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
    } catch {
        return [];
    }
}

function saveToHistory(question, answer) {
    const history = getHistory();
    history.unshift({
        question,
        answer,
        timestamp: new Date().toLocaleString()
    });
    const trimmed = history.slice(0, 20);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
    updateStatsAndHistory();
}

function updateStatsAndHistory() {
    const history = getHistory();
    questionsCountEl.textContent = history.length;

    if (!history.length) {
        historyListEl.innerHTML = '<div class="empty-history">No questions asked yet. Ask a DSA or coding question from the Dashboard!</div>';
        return;
    }

    historyListEl.innerHTML = '';
    history.forEach((entry) => {
        const item = document.createElement('div');
        item.className = 'history-item';

        const title = document.createElement('h4');
        title.textContent = entry.question;

        const time = document.createElement('span');
        time.textContent = entry.timestamp;

        item.appendChild(title);
        item.appendChild(time);

        item.addEventListener('click', () => {
            questionInput.value = entry.question;
            lastRawAnswer = entry.answer;
            outputArea.innerHTML = renderMarkdown(entry.answer);
            switchView('dashboard');
            outputArea.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });

        historyListEl.appendChild(item);
    });
}

function switchView(viewName) {
    document.querySelectorAll('.menu-item').forEach((item) => {
        item.classList.toggle('active', item.getAttribute('data-view') === viewName);
    });
    document.querySelectorAll('.view-section').forEach((section) => {
        section.classList.toggle('active', section.id === `view-${viewName}`);
    });
}

async function askQuestion() {
    const question = questionInput.value.trim();

    if (!question) {
        outputArea.innerHTML = '<div class="error-message"><i class="fas fa-exclamation-circle"></i> Please enter a coding or DSA question first!</div>';
        return;
    }

    outputArea.innerHTML = '';
    loadingIndicator.style.display = 'block';
    askButton.disabled = true;

    try {
        const response = await fetch('/api/ask', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ question })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || `Request failed with status ${response.status}`);
        }

        lastRawAnswer = data.answer;
        outputArea.innerHTML = renderMarkdown(data.answer);
        saveToHistory(question, data.answer);
    } catch (error) {
        outputArea.innerHTML = `<div class="error-message"><i class="fas fa-exclamation-circle"></i> ${escapeHtml(error.message)}</div>`;
    } finally {
        loadingIndicator.style.display = 'none';
        askButton.disabled = false;
    }
}

askButton.addEventListener('click', askQuestion);

questionInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        askButton.click();
    }
});

document.querySelectorAll('.menu-item').forEach((item) => {
    item.addEventListener('click', () => {
        const view = item.getAttribute('data-view');
        if (view) switchView(view);
    });
});

document.querySelectorAll('.topic-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
        const prompt = btn.getAttribute('data-prompt');
        if (!prompt) return;
        questionInput.value = prompt;
        switchView('dashboard');
        askQuestion();
    });
});

copyResponseBtn.addEventListener('click', async () => {
    const textToCopy = lastRawAnswer || outputArea.innerText;
    if (!textToCopy) return;
    try {
        await navigator.clipboard.writeText(textToCopy);
        copyResponseBtn.innerHTML = '<i class="fas fa-check"></i><span>Copied</span>';
        setTimeout(() => {
            copyResponseBtn.innerHTML = '<i class="fas fa-copy"></i><span>Copy</span>';
        }, 1500);
    } catch {
        // Clipboard permission unavailable
    }
});

clearHistoryBtn.addEventListener('click', () => {
    localStorage.removeItem(HISTORY_KEY);
    updateStatsAndHistory();
});

function applyTheme(isLight) {
    document.body.classList.toggle('light-mode', isLight);
    themeIcon.className = isLight ? 'fas fa-moon' : 'fas fa-sun';
    themeText.textContent = isLight ? 'Dark Mode' : 'Light Mode';
}

themeToggleBtn.addEventListener('click', () => {
    const nextIsLight = !document.body.classList.contains('light-mode');
    localStorage.setItem(THEME_KEY, nextIsLight ? 'light' : 'dark');
    applyTheme(nextIsLight);
});

// Initialize saved theme and history on load
applyTheme(localStorage.getItem(THEME_KEY) === 'light');
updateStatsAndHistory();
