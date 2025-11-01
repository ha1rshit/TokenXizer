// Logic for the dedicated tools page
(function() {
    document.addEventListener('DOMContentLoaded', () => {
        const $ = id => document.getElementById(id);
        const textArea = $('tools-text-area');
        const clearBtn = $('tools-clear-btn');
        const copyBtn = $('tools-copy-btn');
        const toolsCategories = document.querySelector('.tools-categories');

        if (!textArea || !toolsCategories) {
            console.error('Tools page is missing required elements.');
            return;
        }

        const toolHandlers = {
            countWords: () => alert(`${(textArea.value || '').trim().split(/\s+/).filter(Boolean).length} words`),
            countChars: () => alert(`${(textArea.value || '').length} characters`),
            countLines: () => alert(`${(textArea.value || '').split(/\r?\n/).length} lines`),
            topTokens: () => {
                const words = (textArea.value || '').toLowerCase().match(/\b(\w+)\b/g) || [];
                const map = {};
                words.forEach(w => map[w] = (map[w] || 0) + 1);
                const arr = Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k}: ${v}`);
                alert(`Top 10 words:\n${arr.join('\n')}`);
            },
            freqMap: () => {
                const words = (textArea.value || '').toLowerCase().match(/\b(\w+)\b/g) || [];
                const map = {};
                words.forEach(w => map[w] = (map[w] || 0) + 1);
                alert(JSON.stringify(map, null, 2));
            },
            highlightLong: () => {
                const len = parseInt(prompt('Highlight words longer than (n) characters:', '8') || '8', 10);
                const regex = new RegExp(`\\b(\\w{${len},})\\b`, 'g');
                const highlighted = (textArea.value || '').replace(regex, '<mark>$1</mark>');
                const tempDiv = document.createElement('div');
                tempDiv.innerHTML = highlighted;
                alert('This tool is visual. For now, imagine words are highlighted!');
            },
            upper: () => textArea.value = (textArea.value || '').toUpperCase(),
            lower: () => textArea.value = (textArea.value || '').toLowerCase(),
            title: () => textArea.value = (textArea.value || '').replace(/\w\S*/g, w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()),
            sentence: () => textArea.value = (textArea.value || '').replace(/([^.!?]\s*|^)([a-z])/g, (m, p, c) => p + c.toUpperCase()),
            toggleCase: () => textArea.value = (textArea.value || '').split('').map(c => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join(''),
            removePunct: () => textArea.value = (textArea.value || '').replace(/[\p{P}$+<>=~`^\[\]{}()@#%&*\/\\:,;"'?-]/gu, ''),
            removeNumbers: () => textArea.value = (textArea.value || '').replace(/\d+/g, ''),
            trimSpaces: () => textArea.value = (textArea.value || '').trim(),
            normSpaces: () => textArea.value = (textArea.value || '').replace(/\s+/g, ' '),
            dedupeLines: () => textArea.value = Array.from(new Set((textArea.value || '').split(/\r?\n/))).join('\n'),
            sortAlpha: () => textArea.value = (textArea.value || '').split(/\r?\n/).sort((a, b) => a.localeCompare(b)).join('\n'),
            sortAlphaRev: () => textArea.value = (textArea.value || '').split(/\r?\n/).sort((a, b) => b.localeCompare(a)).join('\n'),
            shuffle: () => {
                let lines = (textArea.value || '').split(/\r?\n/);
                for (let i = lines.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [lines[i], lines[j]] = [lines[j], lines[i]];
                }
                textArea.value = lines.join('\n');
            },
            reverseTokens: () => textArea.value = (textArea.value || '').split('').reverse().join(''),
            b64Encode: () => { try { textArea.value = btoa(unescape(encodeURIComponent(textArea.value))); } catch (e) { alert('Error encoding text.'); } },
            b64Decode: () => { try { textArea.value = decodeURIComponent(escape(atob(textArea.value))); } catch (e) { alert('Invalid Base64 string.'); } },
            urlEncode: () => textArea.value = encodeURIComponent(textArea.value),
            urlDecode: () => { try { textArea.value = decodeURIComponent(textArea.value); } catch (e) { alert('Invalid URL-encoded string.'); } },
            jsonEscape: () => textArea.value = JSON.stringify(textArea.value),
            obfuscate: () => textArea.value = (textArea.value || '').replace(/[A-Za-z]/g, c => String.fromCharCode((c <= 'Z' ? 65 : 97) + ((c.charCodeAt(0) - (c <= 'Z' ? 65 : 97) + 13) % 26))),
            exportCSV: () => App.download('export.csv', (textArea.value || '').replace(/,/g, ';')),
            exportJSON: () => App.download('export.json', JSON.stringify({ content: textArea.value }, null, 2)),
            readAloud: () => {
                if (speechSynthesis.speaking) {
                    speechSynthesis.cancel();
                } else {
                    const utterance = new SpeechSynthesisUtterance(textArea.value || 'Nothing to read.');
                    speechSynthesis.speak(utterance);
                }
            },
            lorem: () => {
                const n = parseInt(prompt('Paragraphs of lorem ipsum:', '1') || '1', 10);
                const p = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. ';
                textArea.value = Array.from({ length: n }, () => p).join('\n\n');
            },
            randPrompt: () => {
                const prompts = ['Summarize the following text for a 5th grader.', 'Extract all named entities (people, places, organizations).', 'Rewrite this to be more persuasive.', 'What are the key arguments in this text?'];
                textArea.value = prompts[Math.floor(Math.random() * prompts.length)];
            },
            themeToggle: () => {
                const currentTheme = document.documentElement.dataset.theme;
                document.documentElement.dataset.theme = currentTheme === 'dark' ? 'light' : 'dark';
            },
            fontInc: () => {
                const currentSize = parseFloat(getComputedStyle(document.documentElement).fontSize);
                document.documentElement.style.fontSize = `${currentSize + 1}px`;
            },
            fontDec: () => {
                const currentSize = parseFloat(getComputedStyle(document.documentElement).fontSize);
                document.documentElement.style.fontSize = `${Math.max(12, currentSize - 1)}px`;
            }
        };

        toolsCategories.addEventListener('click', (e) => {
            const btn = e.target.closest('button[data-tool]');
            if (!btn) return;

            console.log('Button clicked:', btn.dataset.tool); // Debug log

            const toolKey = btn.dataset.tool;
            const handler = toolHandlers[toolKey];

            if (typeof handler === 'function') {
                try {
                    handler();
                    console.log('Tool executed successfully:', toolKey); // Debug log
                } catch (err) {
                    console.error(`Tool error [${toolKey}]:`, err);
                    alert(`An error occurred with the "${toolKey}" tool.`);
                }
            } else {
                console.warn('Tool not implemented:', toolKey); // Debug log
                alert(`Tool "${toolKey}" is not yet implemented.`);
            }
        });

        clearBtn.addEventListener('click', () => textArea.value = '');
        copyBtn.addEventListener('click', () => App.copyToClipboard(textArea.value).then(() => alert('Copied to clipboard!')));
    });
    App.initHamburgerMenu();
})();
