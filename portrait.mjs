const playerBase = "https://cdn.jsdelivr.net/npm/@esotericsoftware/spine-player@4.2.120/dist/";
const assetBase = "https://raw.githubusercontent.com/myssal/Brown-Dust-2-Asset/32fe9481f230a581a5e5c5e012136d4935f30398/spine/char/";
let runtime;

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

export function loadRuntime() {
  runtime ??= Promise.all([
    load("script", "iife/spine-player.min.js", "o/YsRtgy66GymAtJHiA61knO2OS0P1ugiHfeq4pHJT0zVvYffvq3eWKMJ7n1pNLV"),
    load("link", "spine-player.min.css", "54g0P4CfVQH2R7kc3FlnOuCeJsEShfT2kE7XLD4eSFa1/R3OKzaYKrq9PUF3DdVc")
  ]).catch(error => {
    runtime = undefined;
    throw error;
  });
  return runtime;
}

export function mountPortrait(stage, actor) {
  const panel = document.createElement("div");
  panel.className = "local-portrait";
  panel.setAttribute("aria-label", actor.name + "・角色立繪");
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  status.textContent = "載入立繪中…";
  const host = document.createElement("div");
  panel.append(host, status);
  stage.replaceChildren(panel);
  let player, retryMount;
  function fail() {
    if (!panel.isConnected) return;
    status.textContent = "立繪載入失敗。";
    const retry = document.createElement("button");
    retry.textContent = "重新載入";
    retry.onclick = () => {
      dispose();
      retryMount = mountPortrait(stage, actor);
    };
    status.append(" ", retry);
  }
  function dispose() {
    const previous = player;
    player = undefined;
    previous?.dispose();
  }
  loadRuntime().then(() => {
    if (!panel.isConnected) return;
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
      success(loaded) {
        const animations = loaded.skeleton.data.animations;
        const idle = animations.find(animation => /^idle$/i.test(animation.name)) || animations[0];
        if (idle) loaded.setAnimation(idle.name);
        status.hidden = true;
      },
      error: fail
    });
  }).catch(fail);
  return () => {
    dispose();
    retryMount?.();
  };
}
