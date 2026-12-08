import {loadRuntime} from "./portrait.mjs";
import models from "./reward-models.mjs";
import {enableRewardZoom} from "./reward-zoom.mjs";

const modelBase = "https://raw.githubusercontent.com/Zormolo/Brown-Dust-2-Assets/9b859e8e30e6cbb5ce81e8f83a4512b1ddb615b7/assets/spine/interaction/";

export function mountReward(stage, actor) {
  const paths = models[actor.skin] || [];
  const panel = document.createElement("div");
  panel.className = "inline-reward";
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  const viewport = document.createElement("div");
  viewport.className = "reward-viewport";
  const host = document.createElement("div");
  host.className = "reward-model";
  viewport.append(host);
  const controls = document.createElement("div");
  controls.className = "reward-controls";
  const scene = document.createElement("select");
  scene.setAttribute("aria-label", "互動畫面");
  paths.forEach((_, index) => scene.add(new Option("畫面 " + (index + 1), index)));
  scene.hidden = paths.length < 2;
  const moves = document.createElement("select");
  moves.setAttribute("aria-label", "互動動作");
  moves.hidden = true;
  const play = document.createElement("button");
  play.textContent = "播放動作";
  play.disabled = true;
  const resetZoom = document.createElement("button");
  resetZoom.textContent = "還原縮放";
  const resetView = enableRewardZoom(viewport, host, resetZoom);
  controls.append(scene, moves, play, resetZoom);
  panel.append(viewport, status, controls);
  stage.replaceChildren(panel);

  let player, version = 0;
  function disposePlayer() {
    player?.dispose();
    player = undefined;
    host.replaceChildren();
  }
  function loadScene(index) {
    const current = ++version;
    disposePlayer();
    resetView();
    play.disabled = true;
    moves.hidden = true;
    status.textContent = "載入有緣之客…";
    const ready = () => current === version && panel.isConnected;
    function fail() {
      if (!ready()) return;
      status.textContent = "互動畫面載入失敗。";
      const retry = document.createElement("button");
      retry.textContent = "重新載入";
      retry.onclick = () => loadScene(index);
      status.append(" ", retry);
    }
    if (!paths[index]) { fail(); return; }
    loadRuntime().then(() => {
      if (!ready()) return;
      const prefix = modelBase + paths[index];
      player = new window.spine.SpinePlayer(host, {
        skeleton: prefix + ".skel",
        atlas: prefix + ".atlas",
        alpha: true,
        backgroundColor: "#00000000",
        showControls: false,
        interactive: false,
        success(loaded) {
          if (!ready()) return;
          const animations = loaded.skeleton.data.animations;
          const idle = animations.find(animation => /^idle1?$/i.test(animation.name)) || animations[0];
          if (!idle) { fail(); return; }
          loaded.setAnimation(idle.name);
          const actions = animations.filter(animation => animation.name !== idle.name && animation.duration > 0);
          moves.replaceChildren();
          actions.forEach((animation, i) => {
            const label = /^idle\d*$/i.test(animation.name) ? "待機 " + (animation.name.slice(4) || "1") : "動作 " + (i + 1);
            moves.add(new Option(label, animation.name));
          });
          const firstMove = actions.find(animation => !/^idle\d*$/i.test(animation.name));
          if (firstMove) moves.value = firstMove.name;
          moves.hidden = !actions.length;
          play.disabled = !actions.length;
          play.onclick = () => {
            loaded.animationState.setAnimation(0, moves.value, false);
            loaded.animationState.addAnimation(0, idle.name, true, 0);
          };
          host.onclick = () => play.click();
          status.textContent = actions.length ? "點一下畫面播放動作。用雙指縮放，放大後可拖曳。" : "";
        },
        error: fail
      });
    }).catch(fail);
  }
  scene.onchange = () => loadScene(scene.selectedIndex);
  loadScene(0);
  return () => {
    version++;
    disposePlayer();
  };
}
