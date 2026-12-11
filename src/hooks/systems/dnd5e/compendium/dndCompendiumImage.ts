import { supabase } from "@/lib/supabase";

const IMAGE_BUCKET = "compendium";

/**
 * Téléverse une illustration du compendium D&D dans le bucket `compendium`,
 * sous `dnd/<folder>/`, et renvoie son URL publique.
 */
export async function uploadDndCompendiumImage(file: File, folder: "equipements" | "especes" | "classes" | "bestiaire" | "pnj" | "pj"): Promise<string> {
  const ext = file.name.split(".").pop()?.toLowerCase() || "png";
  const path = `dnd/${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, file, { contentType: file.type });
  if (error) throw new Error(`Téléversement de l'image impossible : ${error.message}`);
  return supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path).data.publicUrl;
}
