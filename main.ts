// 雾岛求生 — make.fun 提交程序（Node 22+，仅标准库）
// 把本目录的 game/ 与 screenshots/ 复制到 $MAKEFUN_OUTPUT_DIR（默认 /output），
// 再用 kit 自带的 vendor/makefun-game.ts 写出 /output/dossier.json。
// 本地试跑：mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// 评分方在 gate.json 里用的上限：截图最多 4 张、每张 ≤256 KiB；
// game/ 最多 993 个文件、共 ≤48 MiB、单路径 ≤1000 字节；
// dossier 文本 ≤160 KiB；index.html ≤1 MiB。
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`dossier.json written (${dossier.length} bytes) to ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: dossier refused: ${err.message} (limit: ${err.limit ?? 'n/a'})`);
  } else {
    console.error(`main.ts: failed: ${err instanceof Error ? err.message : String(err)}`);
  }
  process.exitCode = 1;
}
