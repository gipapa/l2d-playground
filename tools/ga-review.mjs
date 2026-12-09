import { spawn } from "node:child_process";
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";

const harness = resolve(process.argv[2] ?? join(homedir(), "work/game-anything"));
const snapshot = await mkdtemp(join(tmpdir(), "l2d-ga-review-"));
const files = ["index.html", "app.mjs", "engine.mjs", "portrait.mjs", "style.css", "cast.json", "demo.txt"];

try {
  const game = join(snapshot, "game");
  await mkdir(game);
  await Promise.all(files.map(file => copyFile(new URL("../" + file, import.meta.url), join(game, file))));
  await writeFile(join(snapshot, "ga.json"), JSON.stringify({
    id: "l2d-playground", title: "幕間劇場・第七次黎明", version: "1.0.0",
    entry: "game/index.html", i18n: { locales: ["zh-Hant"], default: "zh-Hant" },
    claims: { knowledge: false, agents: false }
  }));
  const child = spawn(process.execPath, [join(harness, "harness/cli/ga.mjs"), "checkpoint", snapshot, "greybox"], {
    stdio: "inherit"
  });
  const interrupt = () => child.kill("SIGINT");
  process.on("SIGINT", interrupt);
  try {
    process.exitCode = await new Promise((done, fail) => {
      child.once("error", fail);
      child.once("exit", code => done(code ?? 0));
    });
  } finally {
    process.off("SIGINT", interrupt);
  }
} finally {
  await rm(snapshot, { recursive: true, force: true });
}
