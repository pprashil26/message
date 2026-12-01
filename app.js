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

  const EXPORT = {
    width:1080,maxHeight:1800,heights:[720,900,1080,1350,1620,1800],padX:92,padTop:151,padBottom:95,brandHeight:79,safetyReserve:28,lineHeight:1.35,
    sizes:{s:43,m:54,l:70,xl:92},
    colours:{navy:'#102a43',charcoal:'#17212b',red:'#b4232f',blue:'#195aa6',green:'#237a3b',orange:'#b35b00'},
    highlights:{yellow:'#fff1a8',pink:'#ffd9df',green:'#d9f2df',blue:'#d8eaff',orange:'#ffe1c2',none:null}
  };
  function styleFor(node,parent={size:'m',colour:'navy',highlight:null,bold:false,italic:false,underline:false}){
    const out={...parent}; if(node.nodeType!==1)return out; const el=node;
    if(el.tagName==='B'||el.tagName==='STRONG')out.bold=true;if(el.tagName==='I'||el.tagName==='EM')out.italic=true;if(el.tagName==='U')out.underline=true;
    for(const c of el.classList){let m;if((m=c.match(/^lm-size-(s|m|l|xl)$/)))out.size=m[1];else if((m=c.match(/^lm-colour-(navy|charcoal|red|blue|green|orange)$/)))out.colour=m[1];else if((m=c.match(/^lm-highlight-(yellow|pink|green|blue|orange|none)$/)))out.highlight=m[1]==='none'?null:m[1];}
    return out;
  }
  function extractBlocks(){
    const blocks=[]; const base={size:'m',colour:'navy',highlight:null,bold:false,italic:false,underline:false};
    const addBlock=(root)=>{const runs=[];const walk=(n,st)=>{if(n.nodeType===3){if(n.nodeValue)runs.push({text:n.nodeValue,style:st});return;}if(n.nodeType!==1)return;const next=styleFor(n,st);if(n.tagName==='BR'){runs.push({text:'\n',style:next});return;}[...n.childNodes].forEach(ch=>walk(ch,next));};walk(root,styleFor(root,base));const align=(root.style&&root.style.textAlign)||'left';blocks.push({runs,align:['center','right'].includes(align)?align:'left'});};
    let inline=[]; const flush=()=>{if(inline.length){const holder=document.createElement('span');inline.forEach(n=>holder.appendChild(n.cloneNode(true)));addBlock(holder);inline=[];}};
    [...editor.childNodes].forEach(n=>{if(n.nodeType===1&&['DIV','P'].includes(n.tagName)){flush();addBlock(n);}else if(n.nodeType===1&&n.tagName==='BR'){flush();blocks.push({runs:[],align:'left'});}else inline.push(n);});flush();return blocks.length?blocks:[{runs:[],align:'left'}];
  }
  function fontFor(st){const px=EXPORT.sizes[st.size]||EXPORT.sizes.m;return `${st.italic?'italic ':''}${st.bold?'700 ':'400 '}${px}px "Helvetica Neue", Helvetica, Arial, sans-serif`;}
  function graphemes(text){
    if(typeof Intl!=='undefined'&&Intl.Segmenter){const segmenter=new Intl.Segmenter(undefined,{granularity:'grapheme'});return Array.from(segmenter.segment(text),part=>part.segment);}
    return Array.from(text);
  }
  function layoutExport(ctx){
    const maxW=EXPORT.width-EXPORT.padX*2;const lines=[];let y=EXPORT.padTop;const epsilon=.25;
    for(const block of extractBlocks()){
      let line={segments:[],width:0,height:0,align:block.align};
      const pushLine=(force=false)=>{if(line.segments.length||force){line.height=Math.max(line.height,EXPORT.sizes.m*EXPORT.lineHeight);lines.push({...line,y});y+=line.height;}line={segments:[],width:0,height:0,align:block.align};};
      const measure=(text,style)=>{ctx.font=fontFor(style);return ctx.measureText(text).width;};
      const append=(text,style)=>{if(!text)return;const width=measure(text,style);const h=(EXPORT.sizes[style.size]||54)*EXPORT.lineHeight;const last=line.segments[line.segments.length-1];if(last&&last.style===style){last.text+=text;last.width=measure(last.text,style);}else line.segments.push({text,width,style});line.width=line.segments.reduce((sum,segment)=>sum+segment.width,0);line.height=Math.max(line.height,h);};
      const unitWidth=(parts)=>parts.reduce((sum,part)=>sum+measure(part.text,part.style),0);
      const appendParts=(parts)=>parts.forEach(part=>append(part.text,part.style));
      const splitOversizedWord=(parts)=>{
        for(const part of parts){for(const glyph of graphemes(part.text)){
          const glyphWidth=measure(glyph,part.style);
          if(line.segments.length&&line.width+glyphWidth>maxW+epsilon)pushLine();
          append(glyph,part.style);
          if(line.width>maxW+epsilon)throw new Error('HORIZONTAL_OVERFLOW');
        }}
      };
      const units=[];let currentWord=[];
      const flushWord=()=>{if(currentWord.length){units.push({type:'word',parts:currentWord});currentWord=[];}};
      for(const run of block.runs){for(const glyph of graphemes(run.text)){
        if(glyph==='\n'){flushWord();units.push({type:'newline'});continue;}
        if(/^\s$/u.test(glyph)){flushWord();const last=units[units.length-1];if(last&&last.type==='space'&&last.parts[last.parts.length-1].style===run.style)last.parts[last.parts.length-1].text+=glyph;else units.push({type:'space',parts:[{text:glyph,style:run.style}]});continue;}
        const last=currentWord[currentWord.length-1];if(last&&last.style===run.style)last.text+=glyph;else currentWord.push({text:glyph,style:run.style});
      }}
      flushWord();
      for(let index=0;index<units.length;index++){
        const unit=units[index];
        if(unit.type==='newline'){pushLine(true);continue;}
        if(unit.type==='space'){
          if(!line.segments.length)continue;
          const next=units[index+1];
          if(next&&next.type==='word'){
            const combined=unitWidth(unit.parts)+unitWidth(next.parts);
            if(line.width+combined>maxW+epsilon){pushLine();continue;}
          }
          appendParts(unit.parts);continue;
        }
        const width=unitWidth(unit.parts);
        if(width<=maxW+epsilon){if(line.segments.length&&line.width+width>maxW+epsilon)pushLine();appendParts(unit.parts);continue;}
        if(line.segments.length)pushLine();splitOversizedWord(unit.parts);
      }
      pushLine(true);y+=18;
    }
    for(const line of lines){if(line.width>maxW+1)throw new Error('HORIZONTAL_OVERFLOW');}
    return {lines,height:y-18};
  }
  function roundedRect(ctx,x,y,w,h,r,fill){r=Math.min(r,w/2,h/2);ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
  function selectExportHeight(layoutHeight){
    const required=layoutHeight+EXPORT.padBottom+EXPORT.brandHeight+EXPORT.safetyReserve;
    const selected=EXPORT.heights.find(height=>required<=height);
    if(!selected)throw new Error('OVERFLOW');
    return selected;
  }
  function drawExportCanvas(){
    const measureCanvas=document.createElement('canvas');measureCanvas.width=EXPORT.width;measureCanvas.height=EXPORT.maxHeight;const measureCtx=measureCanvas.getContext('2d',{alpha:false});if(!measureCtx)throw new Error('CANVAS');
    const layout=layoutExport(measureCtx);const exportHeight=selectExportHeight(layout.height);
    const canvas=document.createElement('canvas');canvas.width=EXPORT.width;canvas.height=exportHeight;const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw new Error('CANVAS');
    const contentBottom=exportHeight-EXPORT.padBottom-EXPORT.brandHeight-EXPORT.safetyReserve;if(layout.height>contentBottom)throw new Error('OVERFLOW');
    ctx.fillStyle=mode==='important'?'#fff9e8':'#ffffff';ctx.fillRect(0,0,EXPORT.width,exportHeight);ctx.fillStyle=mode==='important'?'#d89b16':'#102a43';ctx.fillRect(0,0,EXPORT.width,25);
    if(mode==='important'){ctx.font='900 27px -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif';ctx.fillStyle='#986900';ctx.fillText('I M P O R T A N T',EXPORT.padX,88);}
    const maxW=EXPORT.width-EXPORT.padX*2;
    for(const line of layout.lines){let x=EXPORT.padX;if(line.align==='center')x+=(maxW-line.width)/2;else if(line.align==='right')x+=maxW-line.width;const baseline=line.y+line.height*.78;
      for(const seg of line.segments){const st=seg.style;ctx.font=fontFor(st);const fontPx=EXPORT.sizes[st.size]||54;const top=baseline-fontPx*.84;if(st.highlight){const colour=EXPORT.highlights[st.highlight];if(colour)roundedRect(ctx,x-2,top-3,seg.width+4,fontPx*1.12,6,colour);}ctx.fillStyle=EXPORT.colours[st.colour]||EXPORT.colours.navy;ctx.fillText(seg.text,x,baseline);if(st.underline&&!/^\s+$/.test(seg.text)){ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=Math.max(2,fontPx/24);ctx.beginPath();ctx.moveTo(x,baseline+fontPx*.10);ctx.lineTo(x+seg.width,baseline+fontPx*.10);ctx.stroke();}x+=seg.width;}
    }
    const by=exportHeight-EXPORT.padBottom-41;roundedRect(ctx,EXPORT.padX,by,41,41,13,mode==='important'?'#9e7111':'#102a43');ctx.fillStyle='#fff';ctx.font='700 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif';ctx.textAlign='center';ctx.fillText('L',EXPORT.padX+20.5,by+29);ctx.textAlign='left';ctx.fillStyle='#8191a0';ctx.font='750 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif';ctx.fillText('LIFE MESSAGE',EXPORT.padX+55,by+29);
    return canvas;
  }
  function canvasToBlob(canvas){return new Promise((resolve,reject)=>{if(canvas.toBlob){canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('BLOB')),'image/png');return;}try{const data=canvas.toDataURL('image/png');const parts=data.split(',');const bin=atob(parts[1]);const bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);resolve(new Blob([bytes],{type:'image/png'}));}catch(e){reject(e);}});}
  async function createImageBlob(){
    saveDraftNow();if(!visibleText().trim())throw new Error('EMPTY');if(document.fonts&&document.fonts.ready)await document.fonts.ready;
    const canvas=drawExportCanvas();return canvasToBlob(canvas);
  }
  function filename(){const d=new Date();const p=n=>String(n).padStart(2,'0');return `life-message-${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.png`;}
  function setBusy(on,type){shareBtn.disabled=saveBtn.disabled=on;shareBtn.querySelector('span').textContent=on&&type==='share'?'PREPARING…':'SHARE';saveBtn.querySelector('span').textContent=on&&type==='save'?'PREPARING…':'SAVE';}
  function handleError(err){if(err.message==='EMPTY')showStatus('Write a message first.','error');else if(err.message==='OVERFLOW')showStatus('Message is too long for the card. Shorten it or reduce some text sizes.','error');else if(err.message==='HORIZONTAL_OVERFLOW')showStatus("Couldn't wrap this text safely. Your message is still safe.",'error');else{console.error(err);showStatus("Couldn't create the image. Your message is still safe.",'error');}}
  async function saveImage(){setBusy(true,'save');try{const blob=await createImageBlob();const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename();document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);showStatus('Image saved.','ok');}catch(e){handleError(e)}finally{setBusy(false)}}
  async function shareImage(){setBusy(true,'share');try{const blob=await createImageBlob();const file=new File([blob],filename(),{type:'image/png'});if(navigator.share&&(!navigator.canShare||navigator.canShare({files:[file]}))){try{await navigator.share({files:[file]});}catch(e){if(e.name!=='AbortError')throw e;}}else{const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);showStatus('Image ready. Save it and share it from WhatsApp.','ok');}}catch(e){handleError(e)}finally{setBusy(false)}}
  saveBtn.addEventListener('click',saveImage);shareBtn.addEventListener('click',shareImage);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')saveDraftNow();});window.addEventListener('pagehide',saveDraftNow);


  let fullViewportHeight=Math.max(window.innerHeight,window.visualViewport?window.visualViewport.height:0);
  function syncVisualViewport(){
    const vv=window.visualViewport;
    const height=vv?Math.round(vv.height):window.innerHeight;
    const top=vv?Math.max(0,Math.round(vv.offsetTop)):0;
    const editorActive=document.activeElement===editor||editor.contains(document.activeElement);
    const keyboardReduction=Math.max(0,fullViewportHeight-height);
    const keyboardOpen=editorActive&&keyboardReduction>=120;
    if(!keyboardOpen&&height>fullViewportHeight-80)fullViewportHeight=Math.max(fullViewportHeight,height);
    document.documentElement.style.setProperty('--app-height',`${height}px`);
    document.documentElement.style.setProperty('--app-top',`${top}px`);
    document.documentElement.classList.toggle('keyboard-editing',keyboardOpen);
    document.documentElement.style.setProperty('--keyboard-reduction',`${keyboardReduction}px`);
  }
  let viewportFrame=0;
  function queueViewportSync(){cancelAnimationFrame(viewportFrame);viewportFrame=requestAnimationFrame(syncVisualViewport);}
  syncVisualViewport();
  window.addEventListener('resize',queueViewportSync,{passive:true});
  window.addEventListener('orientationchange',()=>setTimeout(queueViewportSync,80),{passive:true});
  if(window.visualViewport){visualViewport.addEventListener('resize',queueViewportSync,{passive:true});visualViewport.addEventListener('scroll',queueViewportSync,{passive:true});}
  editor.addEventListener('focus',()=>{queueViewportSync();setTimeout(queueViewportSync,80);setTimeout(queueViewportSync,320);});
  editor.addEventListener('blur',()=>{document.documentElement.classList.remove('keyboard-editing');queueViewportSync();setTimeout(queueViewportSync,320);});

  restoreDraft(); updateCount();
  if('serviceWorker' in navigator) window.addEventListener('load',()=>navigator.serviceWorker.register('./service-worker.js').catch(()=>{}));
})();
