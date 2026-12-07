import {parseScript, resolveCast, origin} from "./engine.mjs";
const el = id => document.getElementById(id);
let cast = [], game, actor, scene, beat, generation = 0, ready = false, reading = false;
function report(message="") { el("error").textContent=message; }
function startState(){ el("start").disabled=!ready || reading; }
function updatePreview(){
  const header = el("source").value.match(/^\s*# (.+)/);
  el("poster-title").textContent = header?.[1].trim() || fallback();
  try {
    const c=resolveCast(el("cast-url").value, cast);
    el("poster-cast").textContent=c.name+" ／ "+c.costume;
    el("cast-list").value=c.character+"/"+c.skin;
  } catch { el("poster-cast").textContent="請選擇角色造型"; el("cast-list").value=""; }
}
function fallback(){return el("script-file").files[0]?.name.replace(/\.txt$/i,"") || "我的劇本";}
el("script-file").onchange=async()=>{
  const f=el("script-file").files[0]; if(!f)return;
  const id=++generation; reading=true; startState(); report();
  try{
    if(f.size>2*1024*1024)throw new Error("請選擇小於 2 MB 的 UTF-8 文字檔。");
    const text=new TextDecoder("utf-8",{fatal:true}).decode(await f.arrayBuffer());
    if(id!==generation)return;
    el("source").value=text; el("file-name").textContent=f.name;
  }catch(err){if(id===generation){el("source").value="";el("file-name").textContent="請重新選擇";report(err instanceof TypeError?"檔案無法以 UTF-8 讀取。":err.message);}}
  finally{if(id===generation){reading=false;startState();updatePreview();}}
};
el("source").oninput=()=>{report();updatePreview()};
el("cast-url").oninput=()=>{report();updatePreview()};
el("cast-list").onchange=()=>{
  const [c,s]=el("cast-list").value.split("/");
  if(!s)return;
  el("cast-url").value=origin+"/#/g/bd2/c/"+c+"?skin="+s;
  report();updatePreview();
};
// On WebKit the viewer's iframe can fail when its service worker serves the pack.
const useSeparateViewer = /iPad|iPhone|iPod/.test(navigator.userAgent)
  || (/AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg|OPR/.test(navigator.userAgent));

function mount(url, reward=false){
  const kind = reward ? "有緣之客" : "角色立繪";
  const stage = el("stage");
  const external = el("external");
  external.href = url;
  el("play").classList.toggle("reward", reward);
  el("costume").textContent = actor.name + " ／ " + actor.costume + (reward ? " ／ " + kind : "");

  if (useSeparateViewer) {
    const panel = document.createElement("div");
    panel.className = "viewer-panel";
    const link = external.cloneNode();
    link.removeAttribute("id");
    link.textContent = "在新分頁開啟" + kind + " ↗";
    const hint = document.createElement("p");
    hint.textContent = "看完後切回此分頁，就能接續劇情。";
    panel.append(link, hint);
    stage.replaceChildren(panel);
    return;
  }

  const frame = document.createElement("iframe");
  frame.title = actor.name + "・" + kind;
  frame.referrerPolicy = "no-referrer";
  frame.allow = "fullscreen";
  frame.allowFullscreen = true;
  frame.src = url;
  stage.replaceChildren(frame);
}
function action(text,run){
  const b=document.createElement("button");b.textContent=text;b.onclick=run;el("actions").append(b);
}
function go(id){scene=game.byId.get(id);beat=0;render();}
function render(){
  const line=scene.lines[beat];el("where").textContent=scene.name;el("page").textContent=(beat+1)+" / "+scene.lines.length;
  el("speaker").textContent=line.speaker==="角色"?actor.name:line.speaker;
  el("line").textContent=line.text;el("actions").replaceChildren();
  if(beat<scene.lines.length-1)action("下一句 →",()=>{beat++;render()});
  else if(scene.choices.length)for(const c of scene.choices)action(c.label,()=>go(c.target));
  else if(scene.next)action("下一幕 →",()=>go(scene.next));
  else if(scene.end==="win")action("領取通關獎勵 · 有緣之客",reward);
  else action("再演一次",restart);
  el("line").focus({preventScroll:true});
}
function restart(){if(el("play").classList.contains("reward"))mount(actor.portraitURL);go(game.scenes[0].id);}
function reward(){
  mount(actor.rewardURL,true);
  el("where").textContent=game.title;el("page").textContent="通關";
  el("speaker").textContent="有緣之客";
  el("line").textContent = "從上方開啟互動畫面，與" + actor.name + "見面。";
  el("actions").replaceChildren();action("再演一次",restart);window.scrollTo(0,0);
}
el("setup-form").onsubmit=e=>{
  e.preventDefault();if(!ready || reading)return;report();
  try{game=parseScript(el("source").value,fallback());actor=resolveCast(el("cast-url").value,cast);}
  catch(err){report(err.message);return}
  el("setup").hidden=true;el("play").hidden=false;el("play-title").textContent=game.title;mount(actor.portraitURL);go(game.scenes[0].id);window.scrollTo(0,0);
};
el("back").onclick=()=>{el("stage").replaceChildren();el("play").hidden=true;el("setup").hidden=false;el("start").focus();};
async function load(path){const r=await fetch(path);if(!r.ok)throw Error("讀取失敗："+path);return r;}
try{
  const [index,demo]=await Promise.all([load("./cast.json").then(r=>r.json()),load("./demo.txt").then(r=>r.text())]);
  cast=index;if(!generation&&!el("source").value)el("source").value=demo;
  el("cast-list").add(new Option("選擇角色與造型",""));
  for(const c of cast)el("cast-list").add(new Option(c.name+" ／ "+c.costume,c.character+"/"+c.skin));
  ready=true;startState();updatePreview();
}catch(err){report(err.message+"，請重新整理。");}
