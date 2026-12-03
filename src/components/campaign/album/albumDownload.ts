// Téléchargement d'une image de l'album.
//
// - Téléphone / tablette : feuille de partage du système (Web Share API), qui
//   propose « Enregistrer l'image » (Photos sur iPhone, Galerie sur Android).
// - Ordinateur : fichier téléchargé, avec un nom lisible.
// - En dernier recours : lien Supabase `?download=`, qui force le téléchargement.

import type { AlbumPhoto } from "@/hooks/campaign/useCampaignAlbum";

export type AlbumDownloadResult = "shared" | "saved" | "cancelled" | "opened";

const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
};

function extensionOf(photo: Pick<AlbumPhoto, "storage_path" | "image_url">): string {
  const source = photo.storage_path || new URL(photo.image_url, "https://x").pathname;
  const ext = source.split("/").pop()?.split(".").pop()?.toLowerCase() ?? "";
  return MIME_BY_EXT[ext] ? ext : "jpg";
}

/** « spellbound-2026-12-02-la-taverne-du-dragon.jpg » : date, puis début de la description. */
export function albumPhotoFileName(photo: Pick<AlbumPhoto, "id" | "storage_path" | "image_url" | "description" | "created_at">): string {
  const date = /^\d{4}-\d{2}-\d{2}/.exec(photo.created_at ?? "")?.[0];
  const slug = (photo.description ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  // 40 caractères au plus, coupés entre deux mots.
  const short = slug.length <= 40 ? slug : slug.slice(0, 41).replace(/-[^-]*$/, "") || slug.slice(0, 40);
  const parts = ["spellbound", date, short || photo.id.slice(0, 8)].filter(Boolean);
  return `${parts.join("-")}.${extensionOf(photo)}`;
}

/** Lien de stockage Supabase qui force le téléchargement sous ce nom. */
export function forcedDownloadUrl(url: string, fileName: string): string {
  try {
    const parsed = new URL(url);
    if (!parsed.pathname.includes("/storage/v1/object/public/")) return url;
    parsed.searchParams.set("download", fileName);
    return parsed.toString();
  } catch {
    return url;
  }
}

/** Écran tactile avec feuille de partage : on passe par elle pour enregistrer l'image. */
export function prefersShareSheet(): boolean {
  if (typeof window === "undefined" || typeof navigator.share !== "function") return false;
  return window.matchMedia?.("(pointer: coarse)").matches ?? false;
}

export async function fetchAlbumPhotoFile(photo: AlbumPhoto): Promise<File> {
  const response = await fetch(photo.image_url, { mode: "cors" });
  if (!response.ok) throw new Error(`Téléchargement impossible (${response.status}).`);
  const blob = await response.blob();
  const ext = extensionOf(photo);
  return new File([blob], albumPhotoFileName(photo), { type: blob.type || MIME_BY_EXT[ext] });
}

function clickLink(href: string, fileName?: string) {
  const link = document.createElement("a");
  link.href = href;
  if (fileName) link.download = fileName;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function saveFile(file: File) {
  const url = URL.createObjectURL(file);
  clickLink(url, file.name);
  // Laisse au navigateur le temps de lire le fichier avant de libérer la mémoire.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Enregistre l'image. `prefetched` : fichier déjà chargé à l'ouverture de l'image ;
 * sur iPhone, la feuille de partage doit s'ouvrir juste après le geste de l'utilisateur.
 */
export async function downloadAlbumPhoto(photo: AlbumPhoto, prefetched?: File | null): Promise<AlbumDownloadResult> {
  let file = prefetched ?? null;

  if (prefersShareSheet()) {
    try {
      file ??= await fetchAlbumPhotoFile(photo);
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return "shared";
      }
    } catch (error) {
      // Partage fermé sans rien choisir : rien d'autre à faire.
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
      // Sinon (partage refusé, fichier inaccessible) : téléchargement classique.
    }
  }

  try {
    file ??= await fetchAlbumPhotoFile(photo);
    saveFile(file);
    return "saved";
  } catch {
    clickLink(forcedDownloadUrl(photo.image_url, albumPhotoFileName(photo)));
    return "opened";
  }
}
