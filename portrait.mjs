const playerBase = "https://cdn.jsdelivr.net/npm/@esotericsoftware/spine-player@4.2.120/dist/";
const assetBase = "https://raw.githubusercontent.com/myssal/Brown-Dust-2-Asset/32fe9481f230a581a5e5c5e012136d4935f30398/spine/char/";
let runtime;
const face = {
  neutral: "_face0", wary: "_face1", anger: "_face3", smile: "_face4",
  blush: "_face5", sad: "_face7", surprise: "_face9"
};

function load(tag, path, hash) {
  const element = document.createElement(tag);
  if (tag === "script") element.src = playerBase + path;
  else {
    element.rel = "stylesheet";
    element.href = playerBase + path;
  }
  element.crossOrigin = "anonymous";
  element.integrity = "sha384-" + hash;
  return new Promise((resolve, reject) => {
    element.onload = resolve;
    element.onerror = () => {
      element.remove();
      reject(new Error("無法載入立繪播放器"));
    };
    document.head.append(element);
  });
}

function loadRuntime() {
  runtime ??= Promise.all([
    load("script", "iife/spine-player.min.js", "o/YsRtgy66GymAtJHiA61knO2OS0P1ugiHfeq4pHJT0zVvYffvq3eWKMJ7n1pNLV"),
    load("link", "spine-player.min.css", "54g0P4CfVQH2R7kc3FlnOuCeJsEShfT2kE7XLD4eSFa1/R3OKzaYKrq9PUF3DdVc")
  ]).catch(error => {
    runtime = undefined;
    throw error;
  });
  return runtime;
}

export function mountPortrait(stage, actor, { onTouch, onReady, reducedMotion = false }) {
  const panel = document.createElement("div");
  panel.className = "local-portrait";
  panel.setAttribute("aria-label", actor.name + "・角色立繪");
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  status.textContent = "載入立繪中…";
  const host = document.createElement("div");
  panel.append(host, status);
  stage.replaceChildren(panel);
  let player, loaded, mood = "neutral", talking = false, disposed = false;
  let reactionCount = 0;
  const has = name => loaded?.skeleton.data.findAnimation(name);
  function show(speak = talking) {
    if (!loaded) return;
    const state = loaded.animationState;
    const base = face[mood] ?? face.neutral;
    if (state.getCurrent(0)?.animation.name !== "idle") state.setAnimation(0, "idle", true);
    const talk = base + "_talk";
    if (speak && !reducedMotion && has(talk)) {
      state.setAnimation(1, talk, false);
      state.addAnimation(1, base, true, 0);
    } else if (has(base)) {
      state.setAnimation(1, base, true);
    }
  }
  function react() {
    if (!loaded) return;
    const state = loaded.animationState;
    const first = ++reactionCount % 2 === 1;
    if (!reducedMotion && first && ["neutral", "wary"].includes(mood) && has("motion")) {
      state.clearTrack(1);
      const entry = state.setAnimation(0, "motion", false);
      entry.listener = { complete() {
        if (loaded && state.getCurrent(0) === entry) show(false);
      } };
      return "克蕾西亞一驚，往旁邊讓了半步。";
    }
    const reaction = first
      ? ({ sad: "wary", anger: "surprise", smile: "blush" }[mood] ?? "surprise")
      : ({ anger: "wary", sad: "neutral" }[mood] ?? "smile");
    if (state.getCurrent(0)?.animation.name !== "idle") state.setAnimation(0, "idle", true);
    if (!has(face[reaction])) return;
    state.setAnimation(1, face[reaction], true);
    return ({
      wary: "克蕾西亞抬眼，仔細打量你。",
      neutral: "克蕾西亞深吸一口氣，抬起頭。",
      surprise: "克蕾西亞微微睜大眼睛。",
      blush: "克蕾西亞臉上一紅，仍看著你。",
      smile: "克蕾西亞眼角彎了一下。"
    })[reaction];
  }
  host.addEventListener("click", event => {
    if (event.target instanceof HTMLCanvasElement) onTouch();
  });
  function fail() {
    if (disposed) return;
    loaded = undefined;
    onReady(false);
    status.hidden = false;
    status.textContent = "立繪載入失敗。";
    const retry = document.createElement("button");
    retry.textContent = "重新載入";
    retry.onclick = () => {
      player?.dispose();
      player = undefined;
      status.textContent = "載入立繪中…";
      start();
    };
    status.append(" ", retry);
  }
  function start() {
    loadRuntime().then(() => {
      if (disposed || !panel.isConnected) return;
      const key = "char" + actor.skin;
      const prefix = assetBase + key + "/" + key;
      player = new window.spine.SpinePlayer(host, {
        skeleton: prefix + ".skel",
        atlas: prefix + ".atlas",
        alpha: true,
        backgroundColor: "#00000000",
        premultipliedAlpha: false,
        showControls: false,
        interactive: false,
        success(instance) {
          if (disposed) return;
          loaded = instance;
          instance.setAnimation("idle");
          if (reducedMotion) instance.animationState.getCurrent(0).timeScale = 0;
          show();
          status.hidden = true;
          onReady(true);
        },
        error: fail
      });
    }).catch(fail);
  }
  start();
  return {
    line(expression, speaking) {
      mood = expression;
      talking = speaking;
      reactionCount = 0;
      show();
    },
    react,
    dispose() {
      disposed = true;
      loaded = undefined;
      player?.dispose();
    }
  };
}
