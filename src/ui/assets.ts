/**
 * Accès aux illustrations. Les images (WebP optimisées) vivent dans
 * public/assets/<id>.webp. Si une image manque, l'interface affiche un
 * dégradé de secours aux couleurs du Prisme : le jeu reste jouable.
 */
const manifest: Set<string> = new Set(
  (import.meta.env.VITE_ASSETS ?? "").split(",").filter(Boolean),
);

let loaded = false;
export async function loadManifest(): Promise<void> {
  if (loaded) return;
  loaded = true;
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}assets/manifest.json`);
    if (res.ok) for (const id of (await res.json()) as string[]) manifest.add(id);
  } catch {
    /* pas de manifeste : mode secours */
  }
}

export function hasArt(id: string): boolean {
  return manifest.has(id);
}

export function artUrl(id: string): string | null {
  return manifest.has(id) ? `${import.meta.env.BASE_URL}assets/${id}.webp` : null;
}

/** Précharge une liste d'images (écran de chargement). */
export function preload(ids: string[], onProgress?: (p: number) => void): Promise<void> {
  const list = ids.filter((i) => manifest.has(i));
  if (!list.length) return Promise.resolve();
  let done = 0;
  return Promise.all(
    list.map(
      (id) =>
        new Promise<void>((res) => {
          const img = new Image();
          img.decoding = "async";
          img.onload = img.onerror = () => {
            done++;
            onProgress?.(done / list.length);
            res();
          };
          img.src = artUrl(id)!;
        }),
    ),
  ).then(() => undefined);
}
