const questionInput = document.getElementById('questionInput');
const askButton = document.getElementById('askButton');
const loadingIndicator = document.getElementById('loadingIndicator');
const outputArea = document.getElementById('outputArea');
const savedCountEl = document.getElementById('savedCount');
const copyResponseBtn = document.getElementById('copyResponseBtn');
const themeToggleBtn = document.getElementById('themeToggleBtn');
const themeText = document.getElementById('themeText');
const historyListEl = document.getElementById('historyList');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');
const activeBadgesEl = document.getElementById('activeBadges');

const HISTORY_KEY = 'algo_desk_history_v1';
const THEME_KEY = 'algo_desk_theme_v1';

let selectedLang = 'Auto';
let selectedMode = 'explain';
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
    const inlineCodes = [];

    html = html.replace(/`([^`]+)`/g, (_m, code) => {
        const idx = inlineCodes.length;
        inlineCodes.push(`<code>${code}</code>`);
        return `@@INLINE_CODE_${idx}@@`;
    });

    html = html.replace(/\$([^$]+)\$/g, (_m, expr) => {
        const cleaned = expr
            .replace(/\\(?:to|rightarrow)\b/g, '→')
            .replace(/\\leftarrow\b/g, '←')
            .replace(/\\log\b/g, 'log')
            .replace(/\\approx\b/g, '≈')
            .replace(/\\times\b/g, '×')
            .replace(/\\le\b/g, '≤')
            .replace(/\\ge\b/g, '≥')
            .replace(/\\neq\b/g, '≠')
            .replace(/\\in\b/g, '∈')
            .replace(/\\infty\b/g, '∞');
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

    const stripped = markdownText.replace(/```([a-zA-Z0-9_+-]*)\n?([\s\S]*?)```/g, (_match, lang, code) => {
        const index = codeBlocks.length;
        const label = escapeHtml(lang || 'code');
        const trimmed = code.trim();
        codeBlocks.push(
            `<div class="code-card" data-code-idx="${index}">` +
                `<div class="code-card-head">` +
                    `<span>${label}</span>` +
                    `<button type="button" class="code-copy-btn">Copy</button>` +
                `</div>` +
                `<pre><code>${escapeHtml(trimmed)}</code></pre>` +
            `</div>`
        );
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
        } else if (line.startsWith('##### ') || line.startsWith('#### ')) {
            closeList();
            const headingText = line.replace(/^#{4,5}\s+/, '');
            htmlParts.push(`<h4>${formatInlineMarkdown(headingText)}</h4>`);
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
            const numMatch = line.match(/^(\d+)\.\s+(.*)$/);
            const startNum = Number(numMatch[1]);
            if (listTag !== 'ol') {
                closeList();
                htmlParts.push(startNum > 1 ? `<ol start="${startNum}">` : '<ol>');
                listTag = 'ol';
            }
            htmlParts.push(`<li>${formatInlineMarkdown(numMatch[2])}</li>`);
        } else {
            closeList();
            htmlParts.push(`<p>${formatInlineMarkdown(line)}</p>`);
        }
    }

    closeList();
    return htmlParts.join('');
}

function attachCodeCopyListeners() {
    outputArea.querySelectorAll('.code-copy-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const codeEl = btn.closest('.code-card')?.querySelector('pre code');
            if (!codeEl) return;
            try {
                await navigator.clipboard.writeText(codeEl.textContent);
                btn.textContent = 'Copied';
                setTimeout(() => { btn.textContent = 'Copy'; }, 1400);
            } catch {
                // Ignore clipboard errors
            }
        });
    });
}

function renderAnswer(answer, lang, mode) {
    lastRawAnswer = answer;
    outputArea.innerHTML = renderMarkdown(answer);
    attachCodeCopyListeners();

    const modeLabels = { explain: 'Full Notes', 'dry-run': 'Dry Run', concise: 'Quick Ref' };
    activeBadgesEl.innerHTML =
        `<span class="meta-badge">${escapeHtml(lang || 'Auto')}</span>` +
        `<span class="meta-badge">${escapeHtml(modeLabels[mode] || 'Notes')}</span>`;
}

function getHistory() {
    try {
        return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
    } catch {
        return [];
    }
}

function saveToHistory(question, answer, language, mode) {
    const history = getHistory();
    history.unshift({
        question,
        answer,
        language,
        mode,
        timestamp: new Date().toLocaleString()
    });
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 25)));
    updateHistoryUI();
}

function updateHistoryUI() {
    const history = getHistory();
    savedCountEl.textContent = history.length;

    if (!history.length) {
        historyListEl.innerHTML = '<div class="empty-history">No saved notes yet. Ask a DSA or coding question in the Workbench to save your study trail here.</div>';
        return;
    }

    historyListEl.innerHTML = '';
    history.forEach((entry) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'history-card';

        const title = document.createElement('h4');
        title.textContent = entry.question;

        const meta = document.createElement('div');
        meta.className = 'history-meta';

        const tagSpan = document.createElement('span');
        tagSpan.textContent = `${entry.language || 'Auto'} · ${entry.mode || 'explain'}`;

        const timeSpan = document.createElement('span');
        timeSpan.textContent = entry.timestamp;

        meta.appendChild(tagSpan);
        meta.appendChild(timeSpan);
        card.appendChild(title);
        card.appendChild(meta);

        card.addEventListener('click', () => {
            questionInput.value = entry.question;
            renderAnswer(entry.answer, entry.language, entry.mode);
            switchView('workbench');
        });

        historyListEl.appendChild(card);
    });
}

function switchView(viewName) {
    document.querySelectorAll('.nav-tab').forEach((tab) => {
        tab.classList.toggle('active', tab.getAttribute('data-view') === viewName);
    });
    document.querySelectorAll('.view-section').forEach((section) => {
        section.classList.toggle('active', section.id === `view-${viewName}`);
    });
}

async function askQuestion() {
    const question = questionInput.value.trim();
    if (!question) {
        outputArea.innerHTML = '<div class="error-banner">Please enter a DSA or coding question on the left first.</div>';
        return;
    }

    loadingIndicator.style.display = 'block';
    askButton.disabled = true;

    try {
        const response = await fetch('/api/ask', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                question,
                language: selectedLang,
                mode: selectedMode
            })
        });

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || `Request failed with status ${response.status}`);
        }

        renderAnswer(data.answer, selectedLang, selectedMode);
        saveToHistory(question, data.answer, selectedLang, selectedMode);
    } catch (error) {
        outputArea.innerHTML = `<div class="error-banner">${escapeHtml(error.message)}</div>`;
    } finally {
        loadingIndicator.style.display = 'none';
        askButton.disabled = false;
    }
}

askButton.addEventListener('click', askQuestion);

questionInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        askQuestion();
    }
});

document.querySelectorAll('#langGroup .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
        document.querySelectorAll('#langGroup .chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        selectedLang = chip.getAttribute('data-lang') || 'Auto';
    });
});

document.querySelectorAll('#modeGroup .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
        document.querySelectorAll('#modeGroup .chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        selectedMode = chip.getAttribute('data-mode') || 'explain';
    });
});

document.querySelectorAll('.nav-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
        const view = tab.getAttribute('data-view');
        if (view) switchView(view);
    });
});

document.querySelectorAll('.starter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
        const prompt = btn.getAttribute('data-prompt');
        if (!prompt) return;
        questionInput.value = prompt;
        switchView('workbench');
        askQuestion();
    });
});

copyResponseBtn.addEventListener('click', async () => {
    const text = lastRawAnswer || outputArea.innerText;
    if (!text) return;
    try {
        await navigator.clipboard.writeText(text);
        copyResponseBtn.textContent = 'Copied ✓';
        setTimeout(() => { copyResponseBtn.textContent = 'Copy Markdown'; }, 1500);
    } catch {
        // Ignore clipboard errors
    }
});

clearHistoryBtn.addEventListener('click', () => {
    localStorage.removeItem(HISTORY_KEY);
    updateHistoryUI();
});

function applyTheme(isInk) {
    document.body.classList.toggle('ink-mode', isInk);
    themeText.textContent = isInk ? 'Paper Mode' : 'Ink Mode';
}

themeToggleBtn.addEventListener('click', () => {
    const nextInk = !document.body.classList.contains('ink-mode');
    localStorage.setItem(THEME_KEY, nextInk ? 'ink' : 'paper');
    applyTheme(nextInk);
});

applyTheme(localStorage.getItem(THEME_KEY) === 'ink');
updateHistoryUI();
