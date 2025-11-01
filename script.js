// Improved tokenization: prefer an in-browser tokenizer library when available
// Otherwise use distinct heuristics per model so each model produces different counts

// Try to use popular in-browser tokenizer libraries if loaded via CDN
function tryLibraryTokenize(text, model) {
    try {
        // tiktoken-web / tiktoken.js style: window.tiktoken.get_encoding
        if (window.tiktoken && typeof window.tiktoken.get_encoding === 'function') {
            // Map our model to a likely tiktoken encoding name
            const map = {
                'gpt-3.5-turbo': 'cl100k_base',
                'gpt-4': 'cl100k_base',
                'gpt-4-turbo': 'cl100k_base'
            };
            const encName = map[model] || 'cl100k_base';
            const enc = window.tiktoken.get_encoding(encName);
            const ids = enc.encode(text);
            // Return placeholder tokens as strings of ids so UI can display something meaningful
            return ids.map(id => `#${id}`);
        }

        // gpt-tokenizer (hypothetical global). Many libs expose encode/encodeSync.
        if (window.GPTTokenizer && typeof window.GPTTokenizer.encode === 'function') {
            return window.GPTTokenizer.encode(text, model) || [];
        }
    } catch (e) {
        // library failed or not present; fall back to heuristics
        return null;
    }
    return null;
}

// Heuristic tokenizers for each model family (approximate, intentionally different)
function encodeCl100kBase(text) {
    // Approximate cl100k: split on words and punctuation, then BPE-like split for long tokens
    const raw = text.match(/\w+|[^\w\s]/g) || [];
    const tokens = [];
    raw.forEach(tok => {
        if (tok.length <= 6) {
            tokens.push(tok.toLowerCase());
        } else {
            // split long tokens into sub-tokens of size 4/3 to simulate BPE
            for (let i = 0; i < tok.length; i += 4) {
                tokens.push(tok.slice(i, i + 4).toLowerCase());
            }
        }
    });
    return tokens.filter(Boolean);
}

function encodeClaude(text) {
    // Claude tends to have smaller subword units in practice; simulate with size 3 splits
    const raw = text.match(/\w+|[^\w\s]/g) || [];
    const tokens = [];
    raw.forEach(tok => {
        if (tok.length <= 4) {
            tokens.push(tok.toLowerCase());
        } else {
            for (let i = 0; i < tok.length; i += 3) {
                tokens.push(tok.slice(i, i + 3).toLowerCase());
            }
        }
    });
    return tokens.filter(Boolean);
}

function tokenizeLlama(text) {
    // SentencePiece-like: break words into subwords of ~2 characters for long words
    const tokens = [];
    const words = text.split(/(\s+)/); // keep whitespace tokens to better mimic behavior
    words.forEach(word => {
        if (/^\s+$/.test(word)) {
            // treat each space as its own token
            tokens.push(' ');
            return;
        }
        if (word.length <= 2) {
            tokens.push(word);
        } else {
            for (let i = 0; i < word.length; i += 2) {
                tokens.push(word.slice(i, i + 2));
            }
        }
    });
    return tokens.filter(Boolean);
}

function encodeMistral(text) {
    // Mistral-like heuristic: preserve case, split into 3-char pieces for long words
    const tokens = [];
    const words = text.split(/\s+/);
    words.forEach(word => {
        if (word.length <= 3) tokens.push(word);
        else {
            for (let i = 0; i < word.length; i += 3) tokens.push(word.slice(i, i + 3));
        }
    });
    return tokens;
}

function encodeGemma(text) {
    // Gemma: approximate word-level tokenizer with punctuation preserved
    return text.match(/\w+|[^\w\s]/g) || [];
}

// Central routing: try library tokenizer first, otherwise use heuristics per model
function tokenizeForModel(text, model) {
    const lib = tryLibraryTokenize(text, model);
    if (Array.isArray(lib)) return lib;

    if (model === 'gpt-3.5-turbo' || model === 'gpt-4' || model === 'gpt-4-turbo') {
        return encodeCl100kBase(text);
    }
    if (model.startsWith('claude-')) {
        return encodeClaude(text);
    }
    if (model.startsWith('llama-')) {
        return tokenizeLlama(text);
    }
    if (model === 'mistral-7b') {
        return encodeMistral(text);
    }
    if (model === 'gemma-7b') {
        return encodeGemma(text);
    }

    // default: cl100k-like
    return encodeCl100kBase(text);
}

// Function to display tokens with colors
function displayTokens(tokens) {
    const display = document.getElementById('tokens-display');
    display.innerHTML = '';

    const colors = ['#007bff', '#28a745', '#dc3545', '#ffc107', '#17a2b8', '#6610f2', '#fd7e14', '#20c997', '#e83e8c', '#6f42c1'];

    tokens.forEach((token, index) => {
        const tokenElement = document.createElement('span');
        tokenElement.className = 'token';
        tokenElement.textContent = token;
        tokenElement.style.backgroundColor = colors[index % colors.length];
        tokenElement.style.color = '#fff';
        display.appendChild(tokenElement);
    });

    document.getElementById('token-count').textContent = `Token count: ${tokens.length}`;
}

// Clear display helper
function clearDisplay() {
    document.getElementById('tokens-display').innerHTML = '';
    document.getElementById('token-count').textContent = 'Token count: 0';
}

// Event listener for the tokenize button
document.getElementById('tokenize-btn').addEventListener('click', function () {
    const text = document.getElementById('text-input').value;
    const model = document.getElementById('model-select').value;

    if (text.trim() === '') {
        alert('Please enter some text.');
        return;
    }

    const tokens = tokenizeForModel(text, model);
    displayTokens(tokens);
});

// Optional: Tokenize on text input change (for real-time feedback)
document.getElementById('text-input').addEventListener('input', function () {
    const text = this.value;
    const model = document.getElementById('model-select').value;

    if (text.trim() !== '') {
        const tokens = tokenizeForModel(text, model);
        displayTokens(tokens);
    } else {
        clearDisplay();
    }
});

