import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { parseScript } from "../../../../engine.mjs";

const [file, ...extra] = process.argv.slice(2);
if (!file || extra.length) {
  console.error("用法：node check.mjs <劇本文字檔>");
  process.exitCode = 2;
} else {
  try {
    const bytes = readFileSync(file);
    if (bytes.length > 2 * 1024 * 1024) throw new Error("檔案超過播放器的 2 MiB 上限");
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const game = parseScript(text, basename(file));
    console.log(`通過：《${game.title}》，共 ${game.scenes.length} 幕。`);
  } catch (error) {
    console.error(`${file}：${error.message}`);
    process.exitCode = 1;
  }
}
