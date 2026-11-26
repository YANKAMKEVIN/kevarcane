// Convertit les illustrations sources (art-src/*.png, 1024–1536 px) en WebP
// optimisées pour le mobile, puis écrit public/assets/manifest.json.
// Usage : npm run assets
import { readdirSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join, basename } from "node:path";
import sharp from "sharp";

const SRC = "art-src";
const OUT = "public/assets";
mkdirSync(OUT, { recursive: true });

/** Taille maximale (px, plus grand côté) par famille d'images. */
function sizeFor(id) {
  if (id.startsWith("fond_")) return 1080;
  if (id === "logo") return 1000;
  if (id.startsWith("c_")) return 384;
  if (id.startsWith("t_") || id.startsWith("n_")) return 192;
  if (id.startsWith("heroine")) return 560;
  return 640; // ennemis
}

const files = existsSync(SRC) ? readdirSync(SRC).filter((f) => f.endsWith(".png")) : [];
const ids = [];
let total = 0;
for (const f of files) {
  const id = basename(f, ".png");
  const max = sizeFor(id);
  const img = sharp(join(SRC, f)).resize({ width: max, height: max, fit: "inside", withoutEnlargement: true });
  // les images détourées gardent leur transparence ; les décors sont plus compressés
  const info = await img.webp({ quality: id.startsWith("fond_") ? 72 : 80, alphaQuality: 90, effort: 5 }).toFile(join(OUT, `${id}.webp`));
  total += info.size;
  ids.push(id);
}
ids.sort();
writeFileSync(join(OUT, "manifest.json"), JSON.stringify(ids));
console.log(`${ids.length} images, ${(total / 1024 / 1024).toFixed(2)} Mo`);
