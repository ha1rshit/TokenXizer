// Tokenizer UI logic with many working features
// Wrap everything to run after DOM is ready and add diagnostics
(function(){
  document.addEventListener('DOMContentLoaded', () => {
    // Basic tokenizers (heuristic) — similar to earlier but packaged with features
    function tryLibraryTokenize(text, model){
    try{
      if(window.tiktoken && typeof window.tiktoken.get_encoding==='function'){
        const map={'gpt-3.5-turbo':'cl100k_base','gpt-4':'cl100k_base','gpt-4-turbo':'cl100k_base'};
        const enc = window.tiktoken.get_encoding(map[model]||'cl100k_base');
        const ids = enc.encode(text);
        return ids.map(id=>`#${id}`);
      }
    }catch(e){return null}
    return null;
  }

  function encodeCl100kBase(text){
    const raw = text.match(/\w+|[^\w\s]/g) || [];
    const tokens=[];
    raw.forEach(tok=>{
      if(tok.length<=6) tokens.push(tok.toLowerCase());
      else for(let i=0;i<tok.length;i+=4) tokens.push(tok.slice(i,i+4).toLowerCase());
    });
    return tokens;
  }

  function encodeClaude(text){
    const raw = text.match(/\w+|[^\w\s]/g) || [];
    const tokens=[];
    raw.forEach(tok=>{
      if(tok.length<=4) tokens.push(tok.toLowerCase());
      else for(let i=0;i<tok.length;i+=3) tokens.push(tok.slice(i,i+3).toLowerCase());
    });
    return tokens;
  }

  function tokenizeLlama(text,preserveSpaces){
    const tokens=[]; const words=text.split(/(\s+)/);
    words.forEach(w=>{
      if(/^\s+$/.test(w)){
        if(preserveSpaces) tokens.push(' ');
        return;
      }
      if(w.length<=2) tokens.push(w);
      else for(let i=0;i<w.length;i+=2) tokens.push(w.slice(i,i+2));
    });
    return tokens;
  }

  function encodeMistral(text){
    const tokens=[]; const words=text.split(/\s+/);
    words.forEach(w=>{ if(w.length<=3) tokens.push(w); else for(let i=0;i<w.length;i+=3) tokens.push(w.slice(i,i+3)); });
    return tokens;
  }

  function encodeGemma(text){ return text.match(/\w+|[^\w\s]/g) || []; }

  function tokenizeForModel(text,model,opts={preserveSpaces:false}){
    const lib=tryLibraryTokenize(text,model);
    if(Array.isArray(lib)) return lib;
    if(model.startsWith('gpt-')||model.startsWith('gpt4')) return encodeCl100kBase(text);
    if(model.startsWith('claude-')) return encodeClaude(text);
    if(model.startsWith('llama-')) return tokenizeLlama(text,opts.preserveSpaces);
    if(model==='mistral-7b') return encodeMistral(text);
    if(model==='gemma-7b') return encodeGemma(text);
    return encodeCl100kBase(text);
  }

    // UI wiring
    const $ = id=>document.getElementById(id);
    const textInput = $('text-input');
    const modelSelect = $('model-select');
    const tokenizeBtn = $('tokenize-btn');
    const tokensDisplay = $('tokens-display');
    const tokenCountEl = $('token-count');
    const chunkBtn = $('chunk-btn');
    const chunkSizeInput = $('chunk-size');
    const chunkCountEl = $('chunk-count');
    const exportBtn = $('export-btn');
    const downloadBtn = $('download-btn');
    const copyBtn = $('copy-btn');
    const fileInput = $('file-input');
    const clearBtn = $('clear-btn');
    const presets = $('presets');
    const showIds = $('show-ids');
    const preserveSpaces = $('preserve-spaces');
    const costEstimate = $('cost-estimate');
    const historyBtn = $('history-btn');

    const state = {lastTokens:[],history:[]};

    // defensive: ensure required elements exist
    const required = {textInput,modelSelect,tokenizeBtn,tokensDisplay,tokenCountEl};
    const missing = Object.entries(required).filter(([,v])=>!v).map(([k])=>k);
    if(missing.length){
      console.error('Tokenizer: missing DOM elements:', missing);
      // show a small banner on the page if possible
      try{
        const banner = document.createElement('div');
        banner.style.position='fixed'; banner.style.left='12px'; banner.style.right='12px'; banner.style.bottom='12px';
        banner.style.padding='12px'; banner.style.background='#ffefef'; banner.style.border='2px solid #b33'; banner.style.zIndex=9999;
        banner.textContent = 'Tokenizer: missing elements in the page — check console for details.';
        document.body.appendChild(banner);
      }catch(e){}
      return; // abort setup
    }

  function renderTokens(tokens){
    tokensDisplay.innerHTML='';
    tokens.forEach((t,i)=>{
      const sp=document.createElement('span'); sp.className='token'; sp.textContent=t; tokensDisplay.appendChild(sp);
    });
    tokenCountEl.textContent = tokens.length;
    state.lastTokens = tokens;
  }

  function estimateCost(tokens,model){
    // crude estimates per 1k tokens in USD by model family (fictional but reasonable)
    const rates = { 'gpt-3.5-turbo':0.002, 'gpt-4':0.06, 'gpt-4-turbo':0.03, 'claude-3-opus':0.05, 'llama-2-7b':0.001, 'mistral-7b':0.0025, 'gemma-7b':0.0015 };
    const rate = rates[model] || 0.002;
    const cost = (tokens.length/1000)*rate;
    costEstimate.textContent = '$'+cost.toFixed(6);
  }

    tokenizeBtn.addEventListener('click',()=>{
    const txt=textInput.value||''; const model=modelSelect.value; const opts={preserveSpaces:preserveSpaces.checked};
    if(!txt.trim()){alert('Enter text to tokenize'); return}
    const tokens = tokenizeForModel(txt,model,opts);
    renderTokens(tokens);
    estimateCost(tokens,model);
    chunkCountEl.textContent='0';
    // save history
    state.history.unshift({time:Date.now(),model,text:txt,tokens:tokens.length});
    if(state.history.length>50) state.history.pop();
  });

  // real-time as optional
  textInput.addEventListener('input',()=>{
    const txt=textInput.value; if(!txt.trim()) return; const model=modelSelect.value; const opts={preserveSpaces:preserveSpaces.checked};
    const tokens = tokenizeForModel(txt,model,opts); renderTokens(tokens); estimateCost(tokens,model);
  });

  chunkBtn.addEventListener('click',()=>{
    const size = Math.max(1,parseInt(chunkSizeInput.value||512,10));
    const tokens = state.lastTokens || [];
    if(!tokens.length){alert('No tokens to chunk — tokenize first'); return}
    const chunks = [];
    for(let i=0;i<tokens.length;i+=size) chunks.push(tokens.slice(i,i+size));
    chunkCountEl.textContent = chunks.length;
    // show first chunk
    renderTokens(chunks[0]||[]);
  });

  exportBtn.addEventListener('click',()=>{
    const out = {text:textInput.value,model:modelSelect.value,tokens:state.lastTokens,ts:new Date().toISOString()};
    App.download('tokenxizer-export.json',JSON.stringify(out,null,2));
  });

  downloadBtn.addEventListener('click',()=>{
    const content = state.lastTokens.join(' ');
    App.download('tokens.txt',content);
  });

  copyBtn.addEventListener('click',()=>{
    const txt = state.lastTokens.join(' ');
    App.copyToClipboard(txt).then(()=>alert('Tokens copied to clipboard')); 
  });

  fileInput.addEventListener('change',e=>{
    const f=e.target.files[0]; if(!f) return; const reader=new FileReader();
    reader.onload = () => { textInput.value = reader.result; tokenizeBtn.click(); };
    reader.readAsText(f,'utf-8');
  });

  clearBtn.addEventListener('click',()=>{ textInput.value=''; tokensDisplay.innerHTML=''; tokenCountEl.textContent='0'; chunkCountEl.textContent='0'; costEstimate.textContent='—'; });

  presets.addEventListener('change',()=>{
    const v=presets.value; if(v==='short_prompt') textInput.value='Write a concise summary of the following text:';
    if(v==='long_prompt') textInput.value='You are a helpful assistant. Given the following long document, produce a structured summary with sections and bullet points. Include key facts, dates, and named entities.';
  });

  historyBtn.addEventListener('click',()=>{
    const h=state.history.slice(0,20).map(item=>`${new Date(item.time).toLocaleString()} — ${item.model} — ${item.tokens} tokens`).join('\n');
    alert(h || 'No history yet');
  });

    // Tools grid wiring
    const toolsGrid = $('tools-grid');
    function getTokenArray(){
      // prefer lastTokens if present, otherwise tokenize current text
      if(state.lastTokens && state.lastTokens.length) return state.lastTokens.slice();
      const txt = textInput.value || '';
      if(!txt) return [];
      return tokenizeForModel(txt, modelSelect.value, {preserveSpaces: preserveSpaces && preserveSpaces.checked});
    }

    function setTextFromTokens(tokens){
      textInput.value = tokens.join(' ');
      renderTokens(tokens);
      estimateCost(tokens, modelSelect.value);
    }

    function countWords(){ alert((textInput.value||'').trim().split(/\s+/).filter(Boolean).length + ' words'); }
    function countChars(){ alert((textInput.value||'').length + ' characters'); }
    function countLines(){ alert((textInput.value||'').split(/\r?\n/).length + ' lines'); }
    function transformText(fn){ const t=textInput.value||''; textInput.value = fn(t); tokenizeBtn.click(); }

    const toolHandlers = {
      countWords, countChars, countLines,
      upper: ()=>transformText(s=>s.toUpperCase()),
      lower: ()=>transformText(s=>s.toLowerCase()),
      title: ()=>transformText(s=>s.replace(/\w\S*/g, w=>w.charAt(0).toUpperCase()+w.slice(1).toLowerCase())),
      sentence: ()=>transformText(s=>s.replace(/([^.!?]\s*|^)([a-z])/g,(m,p,c)=>p+c.toUpperCase())),
      toggleCase: ()=>transformText(s=>s.split('').map(c=>c===c.toUpperCase()?c.toLowerCase():c.toUpperCase()).join('')),
      removePunct: ()=>transformText(s=>s.replace(/[\p{P}$+<>=~`^\[\]{}()@#%&*\/\\:,;"'?-]/gu,'')),
      removeNumbers: ()=>transformText(s=>s.replace(/\d+/g,'')),
      trimSpaces: ()=>transformText(s=>s.trim()),
      normSpaces: ()=>transformText(s=>s.replace(/\s+/g,' ')),
      dedupeLines: ()=>transformText(s=>Array.from(new Set(s.split(/\r?\n/))).join('\n')),
      uniqueTokens: ()=>{ const t=getTokenArray(); setTextFromTokens(Array.from(new Set(t))); },
      sortAlpha: ()=>{ const t=getTokenArray().sort((a,b)=>a.localeCompare(b)); setTextFromTokens(t); },
      sortAlphaRev: ()=>{ const t=getTokenArray().sort((a,b)=>b.localeCompare(a)); setTextFromTokens(t); },
      sortByLen: ()=>{ const t=getTokenArray().sort((a,b)=>a.length-b.length); setTextFromTokens(t); },
      shuffle: ()=>{ const t=getTokenArray(); for(let i=t.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1)); [t[i],t[j]]=[t[j],t[i]] } setTextFromTokens(t); },
      reverseTokens: ()=>{ const t=getTokenArray().reverse(); setTextFromTokens(t); },
      joinSpace: ()=>{ setTextFromTokens(getTokenArray().join(' ')); },
      joinComma: ()=>{ setTextFromTokens(getTokenArray().join(',')); },
      splitTokens: ()=>{ const t=textInput.value.split(/\s+/).filter(Boolean); renderTokens(t); },
      topTokens: ()=>{ const t=getTokenArray(); const map={}; t.forEach(tok=>map[tok]=(map[tok]||0)+1); const arr=Object.entries(map).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([k,v])=>`${k}: ${v}`); alert(arr.join('\n')); },
      freqMap: ()=>{ const t=getTokenArray(); const map={}; t.forEach(tok=>map[tok]=(map[tok]||0)+1); alert(JSON.stringify(map,null,2)); },
      filterRegex: ()=>{ const re=prompt('Enter regex to keep (e.g. ^a):'); if(!re) return; const r=new RegExp(re); const t=getTokenArray().filter(x=>r.test(x)); setTextFromTokens(t); },
      replaceRegex: ()=>{ const re=prompt('Regex (flags allowed) e.g. (foo)'); if(!re) return; const repl=prompt('Replacement:',''); const r=new RegExp(re); transformText(s=>s.replace(r,repl)); },
      maskTokens: ()=>{ const len=parseInt(prompt('Mask tokens longer than length (number)','8')||'8',10); const t=getTokenArray().map(x=> x.length>len? '*'.repeat(len): x); setTextFromTokens(t); },
      obfuscate: ()=>{ transformText(s=>s.replace(/[A-Za-z]/g,c=>String.fromCharCode((c<='Z'?65:97)+((c.charCodeAt(0)-(c<='Z'?65:97)+13)%26)))); },
      b64Encode: ()=>{ transformText(s=>btoa(unescape(encodeURIComponent(s)))); },
      b64Decode: ()=>{ try{ transformText(s=>decodeURIComponent(escape(atob(s)))); }catch(e){alert('Invalid base64') } },
      urlEncode: ()=>{ transformText(s=>encodeURIComponent(s)); },
      urlDecode: ()=>{ try{ transformText(s=>decodeURIComponent(s)); }catch(e){alert('Invalid URL-encoded string')} },
      jsonEscape: ()=>{ transformText(s=>JSON.stringify(s)); },
      exportCSV: ()=>{ const t=getTokenArray(); App.download('tokens.csv', t.join('\n')); },
      exportJSON: ()=>{ const t=getTokenArray(); App.download('tokens.json', JSON.stringify(t,null,2)); },
      copyTokens: ()=>{ App.copyToClipboard(getTokenArray().join(' ')).then(()=>alert('Tokens copied')); },
      downloadTokens: ()=>{ App.download('tokens.txt', getTokenArray().join(' ')); },
      readAloud: ()=>{ const u=new SpeechSynthesisUtterance(textInput.value||''); speechSynthesis.speak(u); },
      lorem: ()=>{ const n=parseInt(prompt('Paragraphs of lorem','1')||'1',10); const p = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. '; textInput.value = Array.from({length:n},()=>p.repeat(6)).join('\n\n'); tokenizeBtn.click(); },
      randPrompt: ()=>{ const prompts=['Summarize this text.','Extract entities.','Create a bullet list.','Rewrite for clarity.']; textInput.value = prompts[Math.floor(Math.random()*prompts.length)]; tokenizeBtn.click(); },
      chunkByPrompt: ()=>{ const p=prompt('Prompt separator (string)','\n\n'); if(!p) return; const parts=(textInput.value||'').split(p); alert('Chunks: '+parts.length); },
      highlightLong: ()=>{ const len=parseInt(prompt('Mark tokens longer than (n)','8')||'8',10); const spans = tokensDisplay.querySelectorAll('.token'); spans.forEach(s=>{ if(s.textContent.length>len) s.style.outline='3px solid '+(getComputedStyle(document.documentElement).getPropertyValue('--accent')||'#ff6b6b'); }); },
      maskLong: ()=>{ const len=parseInt(prompt('Mask tokens longer than (n)','8')||'8',10); const t=getTokenArray().map(x=> x.length>len? '▢'.repeat(Math.min(6,Math.floor(x.length/2))): x); setTextFromTokens(t); },
      toggleColorize: ()=>{ tokensDisplay.classList.toggle('no-color'); },
      themeToggle: ()=>{ document.documentElement.dataset.theme = document.documentElement.dataset.theme==='dark' ? 'light' : 'dark'; document.documentElement.style.background = document.documentElement.dataset.theme==='dark' ? '#0b0b0d' : ''; },
      fontInc: ()=>{ const cur = parseFloat(getComputedStyle(document.documentElement).fontSize); document.documentElement.style.fontSize = (cur+1)+'px'; },
      fontDec: ()=>{ const cur = parseFloat(getComputedStyle(document.documentElement).fontSize); document.documentElement.style.fontSize = Math.max(10,cur-1)+'px'; }
    };

    if(toolsGrid){
      toolsGrid.addEventListener('click', (e)=>{
        const btn = e.target.closest('button[data-tool]'); if(!btn) return;
        const key = btn.getAttribute('data-tool'); const fn = toolHandlers[key];
        if(typeof fn === 'function'){
          try{ fn(); }catch(err){ console.error('Tool error', key, err); alert('Tool error: '+err.message); }
        }else{
          alert('Tool not implemented: '+key);
        }
      });
    }

  // Keyboard shortcuts
  document.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey) && e.key==='k'){ e.preventDefault(); textInput.focus(); }
    if((e.ctrlKey||e.metaKey) && e.key==='e'){ e.preventDefault(); $('export-btn').click(); }
  });

    // initial UI setup
    tokenCountEl.textContent='0'; chunkCountEl.textContent='0'; costEstimate.textContent='—';

    // Self-test to help debugging: run a small tokenization and show result in console and a banner
    function runSelfTest(){
      try{
        const sample = 'Hello world! This is a test of TokenXizer.';
        const model = modelSelect.value || 'gpt-3.5-turbo';
        const tokens = tokenizeForModel(sample, model, {preserveSpaces: preserveSpaces && preserveSpaces.checked});
        console.log('TokenXizer self-test:', {sample, model, tokenCount: tokens.length, tokens: tokens.slice(0,10)});
        const b = document.createElement('div');
        b.style.position='fixed'; b.style.left='12px'; b.style.top='12px'; b.style.padding='8px 12px';
        b.style.background='rgba(79,70,229,0.95)'; b.style.color='#fff'; b.style.zIndex=9999; b.style.border='3px solid #07060b';
        b.textContent = `Self-test: ${tokens.length} tokens (${model}) — check console for details`;
        document.body.appendChild(b);
        setTimeout(()=>b.remove(),5000);
      }catch(e){ console.warn('Self-test failed', e); }
    }

    // run after short delay so UI finishes rendering
    setTimeout(runSelfTest, 200);
  }); // DOMContentLoaded

  // Tools functionality for tokenizer page
  const textInput = document.getElementById('text-input');
  if (textInput) {
    const toolHandlers = {
      countWords: () => {
        const words = (textInput.value || '').trim().split(/\s+/).filter(Boolean).length;
        alert(`${words} words`);
      },
      countChars: () => alert(`${(textInput.value || '').length} characters`),
      upper: () => textInput.value = (textInput.value || '').toUpperCase(),
      lower: () => textInput.value = (textInput.value || '').toLowerCase(),
      title: () => textInput.value = (textInput.value || '').replace(/\w\S*/g, w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()),
      uniqueTokens: () => {
        const lines = (textInput.value || '').split(/\r?\n/).filter((v, i, a) => a.indexOf(v) === i);
        textInput.value = lines.join('\n');
      },
      sortAlpha: () => textInput.value = (textInput.value || '').split(/\r?\n/).sort((a, b) => a.localeCompare(b)).join('\n'),
      shuffle: () => {
        let lines = (textInput.value || '').split(/\r?\n/);
        for (let i = lines.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [lines[i], lines[j]] = [lines[j], lines[i]];
        }
        textInput.value = lines.join('\n');
      },
      reverseTokens: () => textInput.value = (textInput.value || '').split('').reverse().join(''),
      exportJSON: () => App.download('tokens.json', JSON.stringify({ content: textInput.value }, null, 2))
    };

    const toolsGrid = document.getElementById('tools-grid');
    if (toolsGrid) {
      toolsGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-tool]');
        if (!btn) return;

        const toolKey = btn.dataset.tool;
        const handler = toolHandlers[toolKey];

        if (typeof handler === 'function') {
          try {
            handler();
          } catch (err) {
            console.error(`Tool error [${toolKey}]:`, err);
            alert(`An error occurred with the "${toolKey}" tool.`);
          }
        } else {
          alert(`Tool "${toolKey}" is not yet implemented.`);
        }
      });
    }
  }

  App.initHamburgerMenu();
})();
