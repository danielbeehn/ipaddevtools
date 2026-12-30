(() => {
  const ID = "__mini_responsive_devtools__";
  document.getElementById(ID)?.remove();

  const host = document.createElement("div");
  host.id = ID;
  host.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `
    <style>
      *{box-sizing:border-box}
      #preview{position:fixed;inset:0 auto 0 0;width:75vw;height:100%;border:0;background:#fff;z-index:1;pointer-events:auto}
      #edge{position:fixed;top:0;left:calc(75vw - 8px);width:16px;height:100%;z-index:3;cursor:col-resize;touch-action:none;pointer-events:auto}
      #edge:after{content:"";position:absolute;left:6px;top:45%;height:52px;border-left:1px solid #8d99a8;border-right:1px solid #8d99a8;width:3px}
      #bar{position:fixed;top:10px;left:10px;z-index:5;display:flex;align-items:center;gap:7px;padding:7px;background:#20242b;color:#eef2f7;border:1px solid #4b5563;border-radius:8px;box-shadow:0 3px 15px #0005;font:13px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;pointer-events:auto}
      button{font:inherit;color:inherit;background:#303641;border:1px solid #505b6a;border-radius:5px;padding:8px 11px;cursor:pointer;touch-action:manipulation}
      button.active{background:#4b5d75;border-color:#9ab0cb}
      #dims{font-size:11px;color:#c2cad5;white-space:nowrap}
      #status{position:fixed;left:10px;bottom:10px;z-index:5;padding:7px 10px;background:#20242b;color:#d4dbe5;border:1px solid #4b5563;border-radius:6px;font:11px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;pointer-events:none}
      #modal{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(480px,calc(100vw - 24px));height:min(650px,calc(100vh - 70px));min-width:270px;min-height:220px;max-width:calc(100vw - 8px);max-height:calc(100vh - 8px);display:none;flex-direction:column;resize:both;overflow:hidden;z-index:10;background:#1b1e24;color:#e7eaf0;border:1px solid #566171;border-radius:9px;box-shadow:0 12px 45px #0009;font:13px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;pointer-events:auto}
      #modal.open{display:flex}
      #mh{min-height:44px;flex-shrink:0;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 9px;background:#252a32;border-bottom:1px solid #414854;cursor:move;touch-action:none;user-select:none}
      #title{font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      #body{overflow:auto;overscroll-behavior:contain;flex:1;min-height:0;padding:10px}
      .heading{font-weight:700;color:#dce4ee;margin:12px 0 7px}
      .rule{border:1px solid #3d444f;border-radius:5px;background:#20242b;padding:9px;margin:8px 0;overflow-wrap:anywhere}
      .selector{color:#91ceff;margin-bottom:5px;overflow-wrap:anywhere}
      .source{font-size:11px;color:#9ca7b6;margin-bottom:6px;overflow-wrap:anywhere}
      .decl{display:flex;gap:6px;flex-wrap:wrap;padding:4px 0 4px 8px}
      .prop{color:#c6a8ef}.val{color:#b9d99c;cursor:pointer}.val:hover{text-decoration:underline}
      .muted,.note{color:#9ba4b2}.note{font-size:11px;line-height:1.5;margin-top:12px}
      .box{border:1px solid #596474;background:#252a32;padding:9px;margin:8px 0;text-align:center;border-radius:5px;font-size:11px}
      .margin{background:#594b32;padding:9px}.border{background:#6a5b3b;padding:8px}.padding{background:#365c4b;padding:8px}.content{background:#344c68;padding:11px;color:white}
      .grid{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin:8px 0}.cell{padding:7px;background:#252a32;border-radius:4px;overflow-wrap:anywhere}.cell span{display:block;color:#9ca7b6;font-size:10px;margin-bottom:3px}
      .small{font-size:11px;padding:6px 8px;margin:4px 4px 0 0}.empty{padding:12px;color:#aab2bf}
    </style>
    <iframe id="preview" title="Responsive page preview"></iframe>
    <div id="edge" title="Drag to resize page viewport"></div>
    <div id="bar"><button id="select">Select</button><button id="reload" title="Reload preview">↻</button><span id="dims"></span><button id="quit">×</button></div>
    <div id="status">Starting preview…</div>
    <section id="modal"><header id="mh"><span id="title">CSS Inspector</span><span><button id="copy">Copy CSS</button> <button id="hide">×</button></span></header><div id="body"><div class="empty">Select an element to inspect its CSS.</div></div></section>
  `;

  const $ = s => root.querySelector(s);
  const frame = $("#preview"), edge = $("#edge"), modal = $("#modal"), body = $("#body");
  let width = Math.round(innerWidth * .75), doc = null, win = null, selected = null;
  let picking = false, resizing = false, dragging = false, dx = 0, dy = 0;
  let hoverEl = null, priorOutline = "";

  function status(s) { $("#status").textContent = s; }
  function resize() {
    width = Math.max(120, Math.min(innerWidth, width));
    frame.style.width = width + "px";
    frame.style.height = innerHeight + "px";
    edge.style.left = (width - 8) + "px";
    $("#dims").textContent = Math.round(frame.clientWidth) + " × " + Math.round(frame.clientHeight);
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
  function label(el) { return el.localName + (el.id ? "#" + el.id : "") + (el.classList?.length ? "." + [...el.classList].slice(0,3).join(".") : ""); }
  function clearHover() { if (hoverEl) hoverEl.style.outline = priorOutline; hoverEl = null; }
  function highlight(el) { clearHover(); hoverEl = el; priorOutline = el.style.outline; el.style.outline = "2px solid #e9b949"; }

  function splitSelectors(s) {
    const out=[]; let part="", depth=0, quote="", escNext=false;
    for (const ch of s) {
      if (escNext) { part+=ch; escNext=false; continue; }
      if (ch==="\\") { part+=ch; escNext=true; continue; }
      if (quote) { part+=ch; if(ch===quote) quote=""; continue; }
      if(ch==='"'||ch==="'"){quote=ch;part+=ch;continue;}
      if(ch==="("||ch==="[") depth++;
      if(ch===")"||ch==="]") depth--;
      if(ch===","&&depth===0){out.push(part.trim());part="";} else part+=ch;
    }
    if(part.trim()) out.push(part.trim()); return out;
  }

  function getRules(el) {
    const out=[], visited=new Set();
    function sheetWalk(sheet, source) {
      if(!sheet||visited.has(sheet)) return; visited.add(sheet);
      let rules;
      try { if(sheet.disabled) return; rules=sheet.cssRules; }
      catch(e){out.push({blocked:true,source:source||sheet.href||"External stylesheet",reason:e.message});return;}
      ruleWalk(rules,source,[]);
    }
    function ruleWalk(rules,source,conditions) {
      if(!rules) return;
      for(const rule of Array.from(rules)) {
        if(rule.type===win.CSSRule.IMPORT_RULE && rule.styleSheet){sheetWalk(rule.styleSheet,rule.href||rule.styleSheet.href||source);continue;}
        if(rule.selectorText && rule.style) {
          const matches=splitSelectors(rule.selectorText).filter(s=>{try{return el.matches(s)}catch(_){return false}});
          if(matches.length) out.push({rule,source,conditions:conditions.slice(),matches});
          continue;
        }
        if(rule.cssRules) {
          let active=true, condition="";
          if(rule.type===win.CSSRule.MEDIA_RULE){condition="@media "+rule.conditionText;try{active=win.matchMedia(rule.conditionText).matches}catch(_){active=false}}
          else if(rule.type===win.CSSRule.SUPPORTS_RULE){condition="@supports "+rule.conditionText;try{active=win.CSS.supports(rule.conditionText)}catch(_){}}
          else if(rule.conditionText) condition="@condition "+rule.conditionText;
          else if(rule.name) condition="@"+rule.name;
          if(active) ruleWalk(rule.cssRules,source,condition?conditions.concat(condition):conditions);
        }
      }
    }
    for(const sheet of Array.from(doc.styleSheets)) sheetWalk(sheet,sheet.href||"Inline <style>");
    try { Array.from(doc.adoptedStyleSheets||[]).forEach((s,i)=>sheetWalk(s,"Adopted stylesheet "+(i+1))); } catch(_){}
    return out;
  }

  function boxHTML(el) {
    const cs=win.getComputedStyle(el), r=el.getBoundingClientRect(), sides=["Top","Right","Bottom","Left"];
    const vals=t=>sides.map(x=>cs[t+x]);
    const m=vals("margin"), p=vals("padding"), b=sides.map(x=>cs["border"+x+"Width"]), n=x=>parseFloat(x)||0;
    const cw=cs.boxSizing==="border-box"?Math.max(0,r.width-n(p[1])-n(p[3])-n(b[1])-n(b[3])):n(cs.width);
    const ch=cs.boxSizing==="border-box"?Math.max(0,r.height-n(p[0])-n(p[2])-n(b[0])-n(b[2])):n(cs.height);
    return `<div class="grid"><div class="cell"><span>Rendered size</span>${Math.round(r.width)} × ${Math.round(r.height)} px</div><div class="cell"><span>Box sizing</span>${esc(cs.boxSizing)}</div><div class="cell"><span>Content</span>${Math.round(cw)} × ${Math.round(ch)} px</div><div class="cell"><span>Display</span>${esc(cs.display)}</div></div><div class="box"><div class="margin">Margin: ${m.map(esc).join(" / ")}<div class="border">Border: ${b.map(esc).join(" / ")}<div class="padding">Padding: ${p.map(esc).join(" / ")}<div class="content">${Math.round(cw)} × ${Math.round(ch)} px</div></div></div></div></div>`;
  }

  function editDecl(style, prop, el) {
    const row=document.createElement("div"); row.className="decl";
    const name=document.createElement("span"); name.className="prop"; name.textContent=prop+":";
    const value=document.createElement("span"); value.className="val"; value.textContent=" "+style.getPropertyValue(prop)+(style.getPropertyPriority(prop)?" !important":"")+";";
    value.title="Tap to edit";
    value.addEventListener("click",()=>{const v=prompt("Edit "+prop,style.getPropertyValue(prop));if(v===null)return;try{if(v.trim())style.setProperty(prop,v.trim());else style.removeProperty(prop);render(el);status("Updated "+prop)}catch(e){status("CSS edit failed: "+e.message)}});
    row.append(name,value);return row;
  }
  function addDecl(style, el) {
    const p=prompt("CSS property name:"); if(!p)return; const v=prompt("CSS value:");if(v===null)return;
    try{style.setProperty(p.trim(),v.trim());render(el)}catch(e){status("CSS edit failed: "+e.message)}
  }

  function render(el) {
    selected=el; $("#title").textContent=label(el); body.innerHTML="";
    const boxHead=document.createElement("div");boxHead.className="heading";boxHead.textContent="Box model";body.append(boxHead);
    const box=document.createElement("div");box.innerHTML=boxHTML(el);body.append(box);
    const inlineHead=document.createElement("div");inlineHead.className="heading";inlineHead.textContent="Inline styles";body.append(inlineHead);
    const inline=document.createElement("div");inline.className="rule";
    if(el.style.length) Array.from(el.style).forEach(p=>inline.append(editDecl(el.style,p,el)));
    else {const n=document.createElement("div");n.className="muted";n.textContent="No inline declarations.";inline.append(n)}
    const addInline=document.createElement("button");addInline.className="small";addInline.textContent="+ Add property";addInline.addEventListener("click",()=>addDecl(el.style,el));inline.append(addInline);body.append(inline);
    const head=document.createElement("div");head.className="heading";head.textContent="Matching CSS rules";body.append(head);
    const rules=getRules(el);let count=0,blocked=0;
    for(const item of rules){
      if(item.blocked){blocked++;const w=document.createElement("div");w.className="rule muted";w.textContent="Inaccessible stylesheet: "+item.source+(item.reason?" — "+item.reason:"");body.append(w);continue;}
      count++;const card=document.createElement("div");card.className="rule";
      const sel=document.createElement("div");sel.className="selector";sel.textContent=item.rule.selectorText;card.append(sel);
      const matched=document.createElement("div");matched.className="source";matched.textContent="Matching branch: "+item.matches.join(", ");card.append(matched);
      const src=document.createElement("div");src.className="source";src.textContent=item.source+(item.conditions.length?" · "+item.conditions.join(" / "):"");card.append(src);
      if(item.rule.style.length) Array.from(item.rule.style).forEach(p=>card.append(editDecl(item.rule.style,p,el)));
      else {const none=document.createElement("div");none.className="muted";none.textContent="No declarations in this rule.";card.append(none)}
      const add=document.createElement("button");add.className="small";add.textContent="+ Add property";add.addEventListener("click",()=>addDecl(item.rule.style,el));card.append(add);
      const change=document.createElement("button");change.className="small";change.textContent="Edit selector";change.addEventListener("click",()=>{const v=prompt("Edit selector:",item.rule.selectorText);if(!v)return;try{item.rule.selectorText=v;render(el)}catch(e){status("Selector edit failed: "+e.message)}});card.append(change);
      body.append(card);
    }
    if(!count&&!blocked){const none=document.createElement("div");none.className="empty";none.textContent="No readable matching stylesheet rules found.";body.append(none)}
    const note=document.createElement("div");note.className="note";note.textContent=count+" matching CSS rule(s)."+(blocked?" "+blocked+" stylesheet(s) inaccessible.":"")+" Changes are temporary and affect the iframe preview.";body.append(note);
    modal.classList.add("open");
  }

  function stopPicking(){picking=false;$("#select").classList.remove("active");$("#select").textContent="Select";clearHover();}
  function initFrame(){
    try{doc=frame.contentDocument;win=frame.contentWindow;if(!doc?.documentElement)throw new Error("Document unavailable");
      doc.addEventListener("pointerover",e=>{if(picking&&e.target?.nodeType===1)highlight(e.target)},true);
      doc.addEventListener("click",e=>{if(!picking)return;e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();stopPicking();render(e.target);status("Inspecting "+label(e.target))},true);
      resize();status("Preview ready · "+frame.clientWidth+" × "+frame.clientHeight);
    }catch(e){doc=null;win=null;status("Preview blocked or unavailable (iframe/CORS policy).")}
  }

  function onResize(){resize();}
  function close(){window.removeEventListener("resize",onResize);window.removeEventListener("keydown",onKey);host.remove();}
  function onKey(e){if(e.key==="Escape"){if(modal.classList.contains("open"))modal.classList.remove("open");else if(picking)stopPicking();}}

  (document.documentElement||document.body).appendChild(host);
  resize();window.addEventListener("resize",onResize);window.addEventListener("keydown",onKey);
  frame.addEventListener("load",initFrame);frame.src=location.href;

  $("#select").addEventListener("click",()=>{if(!doc){status("Preview is not available to inspect.");return;}picking=!picking;$("#select").classList.toggle("active",picking);$("#select").textContent=picking?"Cancel":"Select";status(picking?"Tap an element in the preview.":"Selection cancelled.")});
  edge.addEventListener("pointerdown",e=>{e.preventDefault();resizing=true;edge.setPointerCapture(e.pointerId)});
  edge.addEventListener("pointermove",e=>{if(resizing){width=e.clientX;resize()}});
  const endResize=()=>{resizing=false};edge.addEventListener("pointerup",endResize);edge.addEventListener("pointercancel",endResize);

  $("#mh").addEventListener("pointerdown",e=>{if(e.target.closest("button"))return;dragging=true;const r=modal.getBoundingClientRect();dx=e.clientX-r.left;dy=e.clientY-r.top;modal.style.transform="none";modal.style.left=r.left+"px";modal.style.top=r.top+"px";$("#mh").setPointerCapture(e.pointerId)});
  $("#mh").addEventListener("pointermove",e=>{if(!dragging)return;modal.style.left=Math.max(0,Math.min(innerWidth-modal.offsetWidth,e.clientX-dx))+"px";modal.style.top=Math.max(0,Math.min(innerHeight-modal.offsetHeight,e.clientY-dy))+"px"});
  const endDrag=()=>{dragging=false};$("#mh").addEventListener("pointerup",endDrag);$("#mh").addEventListener("pointercancel",endDrag);
  $("#hide").addEventListener("click",()=>modal.classList.remove("open"));
  $("#reload").addEventListener("click",()=>{modal.classList.remove("open");frame.src=frame.src;status("Reloading preview…")});
  $("#quit").addEventListener("click",close);
  $("#copy").addEventListener("click",async()=>{
    if(!selected)return status("Select an element first.");
    let text="/* Inline styles */\n"+(selected.getAttribute("style")||"")+"\n\n";
    getRules(selected).forEach(x=>{if(x.blocked){text+="/* Inaccessible: "+x.source+" */\n";return;}text+=x.rule.selectorText+" {\n";Array.from(x.rule.style).forEach(p=>text+="  "+p+": "+x.rule.style.getPropertyValue(p)+(x.rule.style.getPropertyPriority(p)?" !important":"")+";\n");text+="}\n\n"});
    try{await navigator.clipboard.writeText(text);status("CSS copied.")}catch(_){const t=document.createElement("textarea");t.value=text;root.append(t);t.select();document.execCommand("copy");t.remove();status("CSS copied.")}
  });
})();