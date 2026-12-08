const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

export function enableRewardZoom(viewport, content, resetButton) {
  const pointers = new Map();
  let scale = 1, x = 0, y = 0, dragged = false;

  function draw() {
    const maxX = viewport.clientWidth * (scale - 1) / 2;
    const maxY = viewport.clientHeight * (scale - 1) / 2;
    x = clamp(x, -maxX, maxX);
    y = clamp(y, -maxY, maxY);
    content.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    resetButton.disabled = scale === 1;
  }

  function reset() {
    scale = 1;
    x = 0;
    y = 0;
    draw();
  }

  function geometry() {
    const [first, second] = pointers.values();
    if (second) {
      return {
        x: (first.x + second.x) / 2,
        y: (first.y + second.y) / 2,
        span: Math.hypot(second.x - first.x, second.y - first.y)
      };
    }
    return first;
  }

  viewport.addEventListener("pointerdown", event => {
    if (event.pointerType === "mouse" || pointers.size >= 2) return;
    if (!pointers.size) dragged = false;
    pointers.set(event.pointerId, {x: event.clientX, y: event.clientY});
    if (pointers.size === 2) dragged = true;
  });

  viewport.addEventListener("pointermove", event => {
    const origin = pointers.get(event.pointerId);
    if (!origin) return;
    const before = geometry();
    pointers.set(event.pointerId, {...origin, x: event.clientX, y: event.clientY});
    const after = geometry();
    if (pointers.size === 2 && before.span > 0) {
      const box = viewport.getBoundingClientRect();
      const anchorX = before.x - box.left - box.width / 2;
      const anchorY = before.y - box.top - box.height / 2;
      const next = clamp(scale * after.span / before.span, 1, 4);
      const ratio = next / scale;
      x = (x - anchorX) * ratio + anchorX + after.x - before.x;
      y = (y - anchorY) * ratio + anchorY + after.y - before.y;
      scale = next;
    } else if (scale > 1) {
      const startX = origin.startX ?? origin.x;
      const startY = origin.startY ?? origin.y;
      pointers.get(event.pointerId).startX = startX;
      pointers.get(event.pointerId).startY = startY;
      if (!dragged && Math.hypot(after.x - startX, after.y - startY) < 6) return;
      dragged = true;
      x += after.x - before.x;
      y += after.y - before.y;
    }
    draw();
  });

  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    viewport.addEventListener(type, event => pointers.delete(event.pointerId));
  }
  viewport.addEventListener("click", event => {
    if (!dragged) return;
    dragged = false;
    event.stopImmediatePropagation();
  }, {capture: true});

  resetButton.onclick = reset;
  reset();
  return reset;
}
