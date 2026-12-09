export const moods = new Set(["neutral", "wary", "sad", "surprise", "anger", "smile"]);

export function parseScript(raw, fallback = "未命名劇本") {
  const lines = raw.replace(/^\uFEFF/, "").split(/\r\n?|\n/);
  let title = fallback, scene;
  const scenes = [], byId = new Map();
  const fail = (i, msg) => { throw new Error(`第 ${i + 1} 行：${msg}`); };
  function add(id, name, i) {
    if (byId.has(id)) fail(i, "場景代號重複：" + id);
    scene = {id, name, lines: [], choices: [], end: "", at: i};
    scenes.push(scene); byId.set(id, scene);
  }
  for (const [i, original] of lines.entries()) {
    const s = original.trim(); if (!s) continue;
    if (!scene && s.startsWith("# ")) { title = s.slice(2).trim() || fallback; continue; }
    if (s.startsWith("[")) {
      const m = /^\[([^\s\]|]+)(?:\s*\|\s*([^\]]+))?\]$/.exec(s);
      if (!m) fail(i, "場景格式為 [代號 | 場景名稱]");
      add(m[1], m[2]?.trim() || m[1], i); continue;
    }
    if (!scene) add("start", title, i);
    if (scene.end) fail(i, "結尾之後請另開場景");
    if (s.startsWith("*")) {
      const m = /^\*\s*(.+?)\s*->\s*([^\s]+)$/.exec(s);
      if (!m) fail(i, "選項格式為 * 文字 -> 場景代號");
      scene.choices.push({label:m[1], target:m[2], at:i}); continue;
    }
    if (s.startsWith("@")) {
      if (!["@通關","@結束"].includes(s) || scene.choices.length) fail(i, "場景最後可放選項、@通關 或 @結束");
      scene.end = s === "@通關" ? "win" : "end"; continue;
    }
    if (scene.choices.length) fail(i, "台詞放在選項之前");
    const m = /^([^：:]{1,24})[：:]\s*(.+)$/.exec(s);
    const speaker = m?.[1].trim() || "旁白";
    const expression = /^(角色|旁白)\{([^{}]*)\}$/.exec(speaker);
    if (expression && !moods.has(expression[2])) fail(i, "找不到表情：" + expression[2]);
    const line = {speaker: expression?.[1] ?? speaker, text:m?.[2] || s};
    if (expression) line.mood = expression[2];
    scene.lines.push(line);
  }
  if (!scenes.length) throw new Error("劇本是空的。請加入至少一句台詞。");
  for (const [i, s] of scenes.entries()) {
    if (!s.lines.length) fail(s.at, "這一幕需要至少一句台詞");
    for (const c of s.choices) if (!byId.has(c.target)) fail(c.at, "找不到場景 " + c.target);
    if (!s.end && !s.choices.length) {
      if (scenes[i+1]) s.next = scenes[i+1].id;
      else s.end = "win";
    }
  }
  const seen = new Set(), queue = [scenes[0]];
  while (queue.length) {
    const s = queue.pop(); if (seen.has(s.id)) continue; seen.add(s.id);
    for (const id of s.choices.map(c=>c.target).concat(s.next || [])) queue.push(byId.get(id));
  }
  if (!scenes.some(s=>seen.has(s.id) && s.end==="win")) throw new Error("從第一幕走不到通關結局，請加上可達的 @通關 場景。");
  return {title, scenes, byId, endings: scenes.filter(s => seen.has(s.id) && s.end)};
}

export const origin = "https://l2dviewer-k7q2.pages.dev";
export function resolveCast(input, cast) {
  let u; try { u = new URL(input.trim()); } catch {}
  if (u?.origin !== origin || u.pathname !== "/" || u.username || u.password)
    throw new Error("請貼上 L2D 檢視器中《棕色塵埃 2》的角色造型連結。");
  const [route, query] = u.hash.slice(1).split("?");
  const parts = route.split("/");
  let char, skin;
  if (parts[1]==="g" && parts[2]==="bd2" && parts[3]==="c") {
    char = parts[4]; skin = new URLSearchParams(query).get("skin");
  } else if(parts[1]==="v" && parts[2]==="bd2") { char=parts[3]; skin=parts[4]; }
  try { if (char) char = decodeURIComponent(char); }
  catch { throw new Error("角色連結的編碼有誤。"); }
  if (parts[1] === "v" && skin) {
    try { skin = decodeURIComponent(skin); }
    catch { throw new Error("造型連結的編碼有誤。"); }
  }
  if (!char || !skin) throw new Error("請先選擇一套造型，再複製包含造型編號的連結。");
  const item = cast.find(x=>x.character===char && x.skin===skin);
  if (!item) throw new Error("找不到這套造型的可播放立繪。請從造型清單選擇。");
  const base = origin+"/#/v/bd2/"+encodeURIComponent(char)+"/"+encodeURIComponent(skin)+"/";
  return {...item, portraitURL:base+item.portrait, rewardURL:item.reward ? base+item.reward : null};
}
