import {mountPortrait} from "./portrait.mjs";
import {parseScript, resolveCast, origin} from "./engine.mjs";
const el = id => document.getElementById(id);
const castURL = origin + "/#/g/bd2/c/glacia?skin=066907";
let game, actor, scene, beat, generation = 0, ready = false, reading = false;
let demoScript, activeScript, portrait;
const decisions = [];
const unlocked = new Set();
function report(message="") { el("error").textContent=message; }
function startState(){ el("start").disabled=!ready || reading; }
function updatePreview(){
  const header = el("source").value.match(/^\s*# (.+)/);
  el("poster-title").textContent = header?.[1].trim() || fallback();
  el("premise").hidden = el("source").value !== demoScript;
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
function clearStage() {
  portrait?.dispose();
  portrait = undefined;
  el("touch").disabled = true;
  el("stage").replaceChildren();
}
function react(){
  const reply = portrait?.react();
  if (reply) el("reaction").textContent = reply;
}
el("touch").onclick = react;
function mountPortraitStage(){
  clearStage();
  el("costume").textContent=actor.name+" ／ "+actor.costume;
  el("external").href=castURL;
  el("performance").hidden = el("text-only").checked;
  if (el("performance").hidden) return;
  portrait = mountPortrait(el("stage"), actor, {
    onTouch: react,
    onReady: ready => { el("touch").disabled = !ready; },
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches
  });
}
function action(text,run){
  const b=document.createElement("button");b.textContent=text;b.onclick=run;el("actions").append(b);
  return b;
}
function go(id){scene=game.byId.get(id);beat=0;render();}
function restart(){
  decisions.length = 0;
  go(game.scenes[0].id);
}
el("rewind").onclick=()=>{
  const previous = decisions.pop();
  if (!previous) return;
  ({scene, beat} = previous);
  render();
};
el("endings").onclick=()=>{
  el("ending-list").replaceChildren(...game.endings.map(ending=>{
    const item = document.createElement("li");
    item.textContent = unlocked.has(ending.id) ? ending.name : "尚未發現的結局";
    return item;
  }));
  el("gallery").showModal();
};
function render(){
  const line=scene.lines[beat];el("where").textContent=scene.name;el("page").textContent=(beat+1)+" / "+scene.lines.length;
  const last = beat === scene.lines.length - 1;
  const choice = last && scene.choices.length > 0;
  el("play").dataset.phase = last && scene.end ? scene.end : choice ? "choice" : "dialogue";
  el("speaker").textContent=line.speaker==="角色"?actor.name:line.speaker;
  el("line").textContent=line.text;el("actions").replaceChildren();
  el("reaction").textContent = "點擊立繪，看看她此刻的反應。";
  portrait?.line(line.mood ?? "neutral", line.speaker === "角色");
  el("rewind").disabled = !decisions.length;
  if(!last)action("下一句 →",()=>{beat++;render()}).dataset.advance="";
  else if(choice) {
    for(const c of scene.choices)action(c.label,()=>{
      if (scene.choices.length > 1) decisions.push({scene, beat});
      go(c.target);
    });
  }
  else if(scene.next)action("下一幕 →",()=>go(scene.next)).dataset.advance="";
  else {
    unlocked.add(scene.id);
    el("page").textContent = scene.end === "win" ? "通關結局" : "普通結局";
    if (scene.end === "win") {
      if (actor.rewardURL) {
        const link = document.createElement("a");
        link.className = "reward-link";
        link.href = actor.rewardURL;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "前往有緣之客 ↗";
        el("actions").append(link);
      }
    }
    action("從頭再演", restart);
  }
  el("endings").textContent = `結局圖鑑 ${unlocked.size} / ${game.endings.length}`;
  el("line").focus({preventScroll:true});
}
document.addEventListener("keydown", event=>{
  if (el("play").hidden || el("gallery").open || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.target !== el("line") && event.target !== document.body) return;
  const advance = el("actions").querySelector("[data-advance]");
  if (advance && (event.key === " " || event.key === "Enter")) {
    event.preventDefault();
    advance.click();
  } else if (el("play").dataset.phase === "choice" && /^[1-9]$/.test(event.key)) {
    el("actions").children[Number(event.key) - 1]?.click();
  }
});
el("setup-form").onsubmit=e=>{
  e.preventDefault();if(!ready || reading)return;report();
  const source = el("source").value;
  try{game=parseScript(source,fallback());}
  catch(err){report(err.message);return}
  if (source !== activeScript) unlocked.clear();
  activeScript = source;
  el("setup").hidden=true;el("play").hidden=false;el("play-title").textContent=game.title;mountPortraitStage();restart();window.scrollTo(0,0);
};
el("back").onclick=()=>{clearStage();el("play").hidden=true;el("setup").hidden=false;el("start").focus();};
async function load(path){const r=await fetch(path);if(!r.ok)throw Error("讀取失敗："+path);return r;}
try{
  const [index,demo]=await Promise.all([load("./cast.json").then(r=>r.json()),load("./demo.txt").then(r=>r.text())]);
  actor = resolveCast(castURL, index);
  demoScript = demo;
  if(!generation&&!el("source").value)el("source").value=demo;
  ready=true;startState();updatePreview();
}catch(err){report(err.message+"，請重新整理。");}
