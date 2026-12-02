import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { normalizeGrid, type BattleMapGrid } from "@/components/scenarios/combat/types";

export const BATTLEMAP_BUCKET = "campaign-battlemaps";
export const BATTLEMAP_MAX_FILE_BYTES = 25 * 1024 * 1024;
export const BATTLEMAP_ACCEPT = "image/jpeg,image/png,image/webp,image/gif,image/avif";

export interface LibraryBattlemap {
  id: string;
  campaign_id: string;
  name: string;
  image_url: string;
  /** Null quand la carte vient d'un combat : l'image n'appartient pas à la bibliothèque. */
  storage_path: string | null;
  /** Grille enregistrée avec la carte, réappliquée quand on la choisit. */
  grid: BattleMapGrid | null;
  created_at: string;
}

type BattlemapRow = Omit<LibraryBattlemap, "grid"> & { grid: unknown };

/** Message d'erreur si le fichier ne peut pas aller dans la bibliothèque, sinon null. */
export function battlemapFileError(file: File): string | null {
  if (!file.type.startsWith("image/")) return "Ce fichier n'est pas une image.";
  if (file.size > BATTLEMAP_MAX_FILE_BYTES) return "Image trop lourde (25 Mo maximum).";
  return null;
}

/** Nom proposé pour un fichier : son nom sans extension, tirets et soulignés en espaces. */
export function battlemapNameFromFile(file: File): string {
  const base = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
  return (base || "Nouvelle carte").slice(0, 120);
}

export const battlemapsKey = (campaignId: string) => ["campaignBattlemaps", campaignId] as const;

export function useCampaignBattlemaps(campaignId: string | undefined) {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: battlemapsKey(campaignId ?? "") });

  const query = useQuery({
    queryKey: battlemapsKey(campaignId ?? ""),
    enabled: !!campaignId,
    queryFn: async (): Promise<LibraryBattlemap[]> => {
      const { data, error } = await supabase
        .from("campaign_battlemaps")
        .select("id, campaign_id, name, image_url, storage_path, grid, created_at")
        .eq("campaign_id", campaignId!)
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return ((data ?? []) as BattlemapRow[]).map((row) => ({
        ...row,
        grid: row.grid ? normalizeGrid(row.grid) : null,
      }));
    },
  });

  /** Envoi d'une nouvelle image dans la bibliothèque. */
  const addBattlemap = useMutation({
    mutationFn: async ({ file, name }: { file: File; name: string }) => {
      if (!campaignId) throw new Error("Aucune campagne active.");
      const fileError = battlemapFileError(file);
      if (fileError) throw new Error(fileError);

      const ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
      const path = `${campaignId}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from(BATTLEMAP_BUCKET).upload(path, file, { contentType: file.type });
      if (uploadError) throw new Error(uploadError.message);
      const { data: urlData } = supabase.storage.from(BATTLEMAP_BUCKET).getPublicUrl(path);

      const { data, error } = await supabase
        .from("campaign_battlemaps")
        .insert({
          campaign_id: campaignId,
          name: name.trim().slice(0, 120) || battlemapNameFromFile(file),
          image_url: urlData.publicUrl,
          storage_path: path,
        })
        .select("id")
        .single();
      if (error) {
        // Pas d'image orpheline dans le stockage si l'enregistrement échoue.
        await supabase.storage.from(BATTLEMAP_BUCKET).remove([path]);
        throw new Error(error.message);
      }
      return { id: data.id as string, imageUrl: urlData.publicUrl };
    },
    onSuccess: invalidate,
  });

  /**
   * Enregistre la carte d'un combat (image déjà stockée) avec sa grille.
   * Si cette image est déjà dans la bibliothèque, seule sa grille est mise à jour.
   */
  const saveFromCombat = useMutation({
    mutationFn: async ({ imageUrl, name, grid }: { imageUrl: string; name: string; grid: BattleMapGrid }) => {
      if (!campaignId) throw new Error("Aucune campagne active.");
      const existing = query.data?.find((map) => map.image_url === imageUrl);
      if (existing) {
        const { error } = await supabase.from("campaign_battlemaps").update({ grid }).eq("id", existing.id);
        if (error) throw new Error(error.message);
        return;
      }
      const { error } = await supabase.from("campaign_battlemaps").insert({
        campaign_id: campaignId,
        name: name.trim().slice(0, 120) || "Carte de combat",
        image_url: imageUrl,
        storage_path: null,
        grid,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: invalidate,
  });

  const renameBattlemap = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const trimmed = name.trim().slice(0, 120);
      if (!trimmed) throw new Error("Le nom ne peut pas être vide.");
      const { error } = await supabase.from("campaign_battlemaps").update({ name: trimmed }).eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: invalidate,
  });

  const deleteBattlemap = useMutation({
    mutationFn: async (map: LibraryBattlemap) => {
      const { error } = await supabase.from("campaign_battlemaps").delete().eq("id", map.id);
      if (error) throw new Error(error.message);
      if (!map.storage_path) return;
      // Un combat qui affiche encore cette carte la garde : l'image n'est supprimée
      // du stockage que si aucun chapitre ne l'utilise.
      const { count } = await supabase
        .from("chapitres")
        .select("id", { count: "exact", head: true })
        .eq("battlemap_url", map.image_url);
      if (count === 0) await supabase.storage.from(BATTLEMAP_BUCKET).remove([map.storage_path]);
    },
    onSuccess: invalidate,
  });

  return { ...query, addBattlemap, saveFromCombat, renameBattlemap, deleteBattlemap };
}
