(() => {
  'use strict';
  const APP_VERSION = '1.0';
  const STORAGE_KEY = 'lifeMessage.v1.draft';
  const MAX_CHARS = 500;
  const $ = (s) => document.querySelector(s);
  const editor = $('#editor');
  const card = $('#messageCard');
  const charCount = $('#charCount');
  const statusEl = $('#status');
  const shareBtn = $('#shareBtn');
  const saveBtn = $('#saveBtn');
  const popovers = [...document.querySelectorAll('.popover')];
  let savedRange = null;
  let mode = 'normal';
  let saveTimer = 0;
  let statusTimer = 0;

  const highlightColours = [
    ['yellow','#fff1a8','Yellow'],['pink','#ffd9df','Soft pink'],['green','#d9f2df','Soft green'],['blue','#d8eaff','Soft blue'],['orange','#ffe1c2','Soft orange'],['none','#fff','Remove highlight']
  ];
  const textColours = [
    ['navy','#102a43','Navy'],['charcoal','#17212b','Charcoal'],['red','#b4232f','Red'],['blue','#195aa6','Blue'],['green','#237a3b','Green'],['orange','#b35b00','Orange']
  ];

  function buildPalette(target, items, type) {
    items.forEach(([key, colour, label]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.title = label; b.setAttribute('aria-label', label); b.dataset[type] = key;
      b.style.background = colour;
      if (key === 'none') b.className = 'swatch-none';
      target.appendChild(b);
    });
  }
  buildPalette($('#highlightPopover'), highlightColours, 'highlight');
  buildPalette($('#colourPopover'), textColours, 'colour');

  function visibleText() { return editor.innerText.replace(/\u200B/g,'').replace(/\n$/,''); }
  function updateCount() {
    const n = [...visibleText()].length;
    charCount.textContent = `${n} / ${MAX_CHARS}`;
    charCount.className = 'char-count' + (n >= MAX_CHARS ? ' limit' : n >= 450 ? ' warn' : '');
    return n;
  }
  function showStatus(message, type = '') {
    clearTimeout(statusTimer); statusEl.textContent = message; statusEl.className = `status ${type}`;
    if (message) statusTimer = setTimeout(() => { statusEl.textContent=''; statusEl.className='status'; }, 4200);
  }
  function cleanHTML(html) {
    const tpl = document.createElement('template'); tpl.innerHTML = html;
    const allowed = new Set(['DIV','P','BR','B','STRONG','I','EM','U','SPAN']);
    const allowedClasses = /^(lm-size-(s|m|l|xl)|lm-colour-(navy|charcoal|red|blue|green|orange)|lm-highlight-(yellow|pink|green|blue|orange|none))$/;
    const walk = (node) => {
      [...node.childNodes].forEach(child => {
        if (child.nodeType === Node.ELEMENT_NODE) {
          if (!allowed.has(child.tagName)) { child.replaceWith(document.createTextNode(child.textContent || '')); return; }
          const priorClass = child.getAttribute('class') || '';
          const priorAlign = (child.style && child.style.textAlign) || '';
          [...child.attributes].forEach(a => child.removeAttribute(a.name));
          const classes = priorClass.split(/\s+/).filter(c => allowedClasses.test(c));
          if (classes.length) child.className = classes.join(' ');
          if (['left','center','right'].includes(priorAlign)) child.style.textAlign = priorAlign;
          walk(child);
        }
      });
    };
    walk(tpl.content); return tpl.innerHTML;
  }
  function saveDraftNow() {
    clearTimeout(saveTimer);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({schemaVersion:1,appVersion:APP_VERSION,mode,html:cleanHTML(editor.innerHTML),updatedAt:new Date().toISOString()})); } catch (_) {}
  }
  function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(saveDraftNow, 350); }
  function restoreDraft() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY); if (!raw) return;
      const d = JSON.parse(raw); if (d.schemaVersion !== 1 || typeof d.html !== 'string') return;
      editor.innerHTML = cleanHTML(d.html); setMode(d.mode === 'important' ? 'important' : 'normal', false);
    } catch (_) { localStorage.removeItem(STORAGE_KEY); }
  }
  function setMode(next, persist = true) {
    mode = next; card.classList.toggle('important', mode === 'important'); card.classList.toggle('normal', mode === 'normal');
    document.querySelectorAll('.mode-btn').forEach(b => { const on = b.dataset.mode === mode; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
    if (persist) saveDraftNow();
  }
  function selectionInEditor() {
    const sel = window.getSelection(); if (!sel || !sel.rangeCount) return false;
    const r = sel.getRangeAt(0); return editor.contains(r.commonAncestorContainer);
  }
  function storeSelection() {
    const sel = window.getSelection();
    if (sel && sel.rangeCount && editor.contains(sel.getRangeAt(0).commonAncestorContainer)) savedRange = sel.getRangeAt(0).cloneRange();
  }
  function restoreSelection() {
    if (!savedRange || !document.contains(savedRange.commonAncestorContainer)) return false;
    const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(savedRange); return true;
  }
  function requireSelection() {
    restoreSelection(); const sel = window.getSelection();
    if (!sel || !sel.rangeCount || sel.isCollapsed || !editor.contains(sel.getRangeAt(0).commonAncestorContainer)) { showStatus('Select some text first.', 'error'); editor.focus({preventScroll:true}); return null; }
    return sel.getRangeAt(0);
  }
  function wrapSelection(className) {
    const range = requireSelection(); if (!range) return;
    const span = document.createElement('span'); span.className = className;
    try { span.appendChild(range.extractContents()); range.insertNode(span); range.selectNodeContents(span); const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);savedRange=range.cloneRange(); }
    catch (_) { showStatus('That selection could not be formatted. Try a smaller selection.', 'error'); }
    editor.normalize(); scheduleSave(); updateToolbar();
  }
  function command(name) {
    restoreSelection(); editor.focus({preventScroll:true}); document.execCommand(name, false, null); storeSelection(); scheduleSave(); updateToolbar();
  }
  function align(value) { command(value === 'center' ? 'justifyCenter' : value === 'right' ? 'justifyRight' : 'justifyLeft'); }
  function updateToolbar() {
    ['bold','italic','underline'].forEach(cmd => { const b=document.querySelector(`[data-command="${cmd}"]`); let on=false; try{on=document.queryCommandState(cmd)}catch(_){} b.setAttribute('aria-pressed',String(on)); });
  }
  function closePopovers() { popovers.forEach(p => p.hidden = true); }
  function togglePopover(pop, anchor) {
    const wasHidden = pop.hidden; closePopovers(); if (!wasHidden) return;
    pop.hidden = false; const main=$('.app-main'); const a=anchor.getBoundingClientRect(), m=main.getBoundingClientRect();
    pop.style.top = `${Math.min(main.scrollTop + a.bottom - m.top + 6, main.scrollTop + main.clientHeight - pop.offsetHeight - 8)}px`;
    pop.style.left = `${Math.max(4, Math.min(a.left - m.left, main.clientWidth - pop.offsetWidth - 4))}px`;
  }

  editor.addEventListener('beforeinput', e => {
    const n = [...visibleText()].length;
    if (n >= MAX_CHARS && e.inputType.startsWith('insert') && !e.inputType.includes('Replacement')) { e.preventDefault(); showStatus('Maximum 500 characters.', 'error'); }
  });
  editor.addEventListener('input', () => {
    const chars=[...visibleText()]; if(chars.length>MAX_CHARS){ editor.innerText=chars.slice(0,MAX_CHARS).join(''); placeCaretEnd(); showStatus('Message limited to 500 characters.','error'); }
    updateCount(); scheduleSave(); storeSelection();
  });
  editor.addEventListener('paste', e => {
    e.preventDefault(); const text=(e.clipboardData||window.clipboardData).getData('text/plain'); const room=MAX_CHARS-[...visibleText()].length; const clipped=[...text].slice(0,Math.max(0,room)).join('');
    document.execCommand('insertText',false,clipped); if([...text].length>room) showStatus('Pasted text was trimmed to 500 characters.','error');
  });
  ['keyup','mouseup','touchend','focus'].forEach(ev=>editor.addEventListener(ev,()=>{storeSelection();updateToolbar();}));
  document.addEventListener('selectionchange',()=>{if(selectionInEditor()){storeSelection();updateToolbar();}});
  document.querySelectorAll('.text-tool').forEach(b=>{b.addEventListener('pointerdown',e=>e.preventDefault());b.addEventListener('click',()=>command(b.dataset.command));});
  document.querySelectorAll('.mode-btn').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.mode)));
  $('#sizeBtn').addEventListener('pointerdown',storeSelection); $('#highlightBtn').addEventListener('pointerdown',storeSelection); $('#colourBtn').addEventListener('pointerdown',storeSelection); $('#alignBtn').addEventListener('pointerdown',storeSelection);
  $('#sizeBtn').addEventListener('click',e=>togglePopover($('#sizePopover'),e.currentTarget));
  $('#highlightBtn').addEventListener('click',e=>togglePopover($('#highlightPopover'),e.currentTarget));
  $('#colourBtn').addEventListener('click',e=>togglePopover($('#colourPopover'),e.currentTarget));
  $('#alignBtn').addEventListener('click',e=>togglePopover($('#alignPopover'),e.currentTarget));
  $('#sizePopover').addEventListener('click',e=>{const b=e.target.closest('[data-size]');if(!b)return;wrapSelection(`lm-size-${b.dataset.size}`);$('#sizeLabel').textContent=b.dataset.size.toUpperCase();closePopovers();});
  $('#highlightPopover').addEventListener('click',e=>{const b=e.target.closest('[data-highlight]');if(!b)return;wrapSelection(`lm-highlight-${b.dataset.highlight}`);closePopovers();});
  $('#colourPopover').addEventListener('click',e=>{const b=e.target.closest('[data-colour]');if(!b)return;wrapSelection(`lm-colour-${b.dataset.colour}`);closePopovers();});
  $('#alignPopover').addEventListener('click',e=>{const b=e.target.closest('[data-align]');if(!b)return;align(b.dataset.align);closePopovers();});
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.popover,.tool-btn'))closePopovers();});

  function placeCaretEnd(){editor.focus({preventScroll:true});const r=document.createRange();r.selectNodeContents(editor);r.collapse(false);const s=window.getSelection();s.removeAllRanges();s.addRange(r);storeSelection();}
  function resetMessage(){editor.innerHTML='';setMode('normal',false);$('#sizeLabel').textContent='M';updateCount();saveDraftNow();$('#confirmDialog').hidden=true;placeCaretEnd();showStatus('New message ready.','ok');}
  $('#newBtn').addEventListener('click',()=>{if(visibleText().trim()){$('#confirmDialog').hidden=false;$('#cancelNew').focus();}else resetMessage();});
  $('#cancelNew').addEventListener('click',()=>{$('#confirmDialog').hidden=true;$('#newBtn').focus();});
  $('#confirmNew').addEventListener('click',resetMessage);
  $('#confirmDialog').addEventListener('click',e=>{if(e.target.id==='confirmDialog'){$('#confirmDialog').hidden=true;}});

  function exportCSS(){return `
    *{box-sizing:border-box} .export-card{position:relative;width:1080px;height:1350px;overflow:hidden;background:#fff;color:#102a43;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;padding:151px 92px 95px;display:flex;flex-direction:column}
    .export-card.important{background:#fff9e8}.accent{position:absolute;inset:0 0 auto;height:25px;background:#102a43}.important .accent{background:#d89b16}.important-label{display:none;position:absolute;top:66px;left:92px;font-size:27px;letter-spacing:.16em;font-weight:900;color:#986900}.important .important-label{display:block}
    .content{flex:1;min-height:0;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.35;color:#102a43;font-size:54px}.content p,.content div{margin:0 0 .45em}.content p:last-child,.content div:last-child{margin-bottom:0}
    .lm-size-s{font-size:43px}.lm-size-m{font-size:54px}.lm-size-l{font-size:70px}.lm-size-xl{font-size:92px}.lm-colour-navy{color:#102a43}.lm-colour-charcoal{color:#17212b}.lm-colour-red{color:#b4232f}.lm-colour-blue{color:#195aa6}.lm-colour-green{color:#237a3b}.lm-colour-orange{color:#b35b00}.lm-highlight-yellow{background:#fff1a8}.lm-highlight-pink{background:#ffd9df}.lm-highlight-green{background:#d9f2df}.lm-highlight-blue{background:#d8eaff}.lm-highlight-orange{background:#ffe1c2}.lm-highlight-none{background:transparent}
    .brand{font-size:24px;letter-spacing:.13em;color:#8191a0;font-weight:750;margin-top:38px;display:flex;align-items:center;gap:14px}.mark{display:flex;align-items:center;justify-content:center;width:41px;height:41px;border-radius:13px;background:#102a43;color:#fff;font-size:24px}.important .mark{background:#9e7111}`;}
  function svgString(){
    const safe=cleanHTML(editor.innerHTML).replace(/&nbsp;/g,'&#160;').replace(/<br>/g,'<br/>');
    const body=`<div xmlns="http://www.w3.org/1999/xhtml" class="export-card ${mode}"><div class="accent"></div><div class="important-label">IMPORTANT</div><div class="content">${safe}</div><div class="brand"><span class="mark">L</span>LIFE MESSAGE</div></div>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350"><foreignObject width="1080" height="1350"><style xmlns="http://www.w3.org/1999/xhtml">${exportCSS()}</style>${body}</foreignObject></svg>`;
  }
  async function createImageBlob(){
    saveDraftNow(); if(!visibleText().trim()) throw new Error('EMPTY');
    if(editor.scrollHeight > editor.clientHeight + 3) throw new Error('OVERFLOW');
    const svg=new Blob([svgString()],{type:'image/svg+xml;charset=utf-8'});const url=URL.createObjectURL(svg);
    try{const img=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=url;});const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1350;const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);return await new Promise((res,rej)=>canvas.toBlob(b=>b?res(b):rej(new Error('BLOB')),'image/png'));}finally{URL.revokeObjectURL(url);}
  }
  function filename(){const d=new Date();const p=n=>String(n).padStart(2,'0');return `life-message-${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.png`;}
  function setBusy(on,type){shareBtn.disabled=saveBtn.disabled=on;shareBtn.querySelector('span').textContent=on&&type==='share'?'PREPARING…':'SHARE';saveBtn.querySelector('span').textContent=on&&type==='save'?'PREPARING…':'SAVE';}
  function handleError(err){if(err.message==='EMPTY')showStatus('Write a message first.','error');else if(err.message==='OVERFLOW')showStatus('Message is too long for the card. Shorten it or reduce some text sizes.','error');else{console.error(err);showStatus("Couldn't create the image. Your message is still safe.",'error');}}
  async function saveImage(){setBusy(true,'save');try{const blob=await createImageBlob();const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename();document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);showStatus('Image saved.','ok');}catch(e){handleError(e)}finally{setBusy(false)}}
  async function shareImage(){setBusy(true,'share');try{const blob=await createImageBlob();const file=new File([blob],filename(),{type:'image/png'});if(navigator.share&&(!navigator.canShare||navigator.canShare({files:[file]}))){try{await navigator.share({files:[file],title:'Life Message'});}catch(e){if(e.name!=='AbortError')throw e;}}else{const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);showStatus('Image ready. Save it and share it from WhatsApp.','ok');}}catch(e){handleError(e)}finally{setBusy(false)}}
  saveBtn.addEventListener('click',saveImage);shareBtn.addEventListener('click',shareImage);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')saveDraftNow();});window.addEventListener('pagehide',saveDraftNow);

  restoreDraft(); updateCount();
  if('serviceWorker' in navigator) window.addEventListener('load',()=>navigator.serviceWorker.register('./service-worker.js').catch(()=>{}));
})();
