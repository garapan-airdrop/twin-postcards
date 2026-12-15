// Twin Postcards — entrypoint hand-in.
// Menyiapkan folder output untuk penilaian: menyalin build game beserta
// screenshot-nya, lalu menulis dossier.json yang merangkum isi output.
// Dijalankan langsung dengan Node 22 (TypeScript tanpa build step).

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { buildDossier } from "./vendor/makefun-game.ts";

// Sumber = folder file ini sendiri; output dari env, bawaan /output.
const sourceDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// Kosongkan isi folder tanpa menghapus foldernya, agar sisa output lama
// tidak tercampur dengan salinan terbaru.
function clearContents(dir: string): void {
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

mkdirSync(outputDir, { recursive: true });
clearContents(outputDir);

// Game selalu wajib ada; screenshot disalin hanya bila foldernya tersedia.
cpSync(join(sourceDir, "game"), join(outputDir, "game"), { recursive: true });
const screenshotsDir = join(sourceDir, "screenshots");
if (existsSync(screenshotsDir)) {
  cpSync(screenshotsDir, join(outputDir, "screenshots"), { recursive: true });
}

// Batas ukuran/jumlah berkas sesuai kontrak hand-in make.fun.
const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, "dossier.json"), JSON.stringify(dossier, null, 2) + "\n");

console.log(`Twin Postcards hand-in selesai: ${outputDir}`);
