import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

export const ALBUM_BUCKET = "campaign-album";
export const ALBUM_MAX_FILE_BYTES = 10 * 1024 * 1024;
export const ALBUM_ACCEPT = "image/jpeg,image/png,image/webp,image/gif,image/avif";

export interface AlbumPhoto {
  id: string;
  campaign_id: string;
  uploaded_by: string | null;
  storage_path: string;
  image_url: string;
  description: string | null;
  created_at: string;
}

export interface AlbumData {
  photos: AlbumPhoto[];
  /** Pseudos des auteurs, par id d'utilisateur. */
  pseudos: Record<string, string>;
}

/** Message d'erreur si le fichier ne peut pas aller dans l'album, sinon null. */
export function albumFileError(file: File): string | null {
  if (!file.type.startsWith("image/")) return "Ce fichier n'est pas une image.";
  if (file.size > ALBUM_MAX_FILE_BYTES) return "Image trop lourde (10 Mo maximum).";
  return null;
}

const albumKey = (campaignId: string) => ["campaignAlbum", campaignId] as const;

export function useCampaignAlbum(campaignId: string) {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: albumKey(campaignId) });

  const query = useQuery({
    queryKey: albumKey(campaignId),
    enabled: !!campaignId,
    queryFn: async (): Promise<AlbumData> => {
      const { data, error } = await supabase
        .from("campaign_album_photos")
        .select("*")
        .eq("campaign_id", campaignId)
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);

      const photos = (data ?? []) as AlbumPhoto[];
      const userIds = [...new Set(photos.map((p) => p.uploaded_by).filter((id): id is string => !!id))];
      const pseudos: Record<string, string> = {};
      if (userIds.length) {
        const { data: users } = await supabase.from("utilisateurs").select("id, pseudo").in("id", userIds);
        for (const user of users ?? []) if (user?.id) pseudos[user.id] = user.pseudo ?? "Aventurier";
      }
      return { photos, pseudos };
    },
  });

  const addPhoto = useMutation({
    mutationFn: async ({ file, description }: { file: File; description: string }) => {
      const fileError = albumFileError(file);
      if (fileError) throw new Error(fileError);
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Connexion requise.");

      const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const path = `${campaignId}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from(ALBUM_BUCKET).upload(path, file, { contentType: file.type });
      if (uploadError) throw new Error(uploadError.message);
      const { data: urlData } = supabase.storage.from(ALBUM_BUCKET).getPublicUrl(path);

      const { error } = await supabase.from("campaign_album_photos").insert({
        campaign_id: campaignId,
        uploaded_by: auth.user.id,
        storage_path: path,
        image_url: urlData.publicUrl,
        description: description.trim() || null,
      });
      if (error) {
        // Pas d'image orpheline dans le stockage si l'enregistrement échoue.
        await supabase.storage.from(ALBUM_BUCKET).remove([path]);
        throw new Error(error.message);
      }
    },
    onSuccess: invalidate,
  });

  const updateDescription = useMutation({
    mutationFn: async ({ id, description }: { id: string; description: string }) => {
      const { error } = await supabase
        .from("campaign_album_photos")
        .update({ description: description.trim() || null })
        .eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: invalidate,
  });

  const deletePhoto = useMutation({
    mutationFn: async (photo: AlbumPhoto) => {
      const { error } = await supabase.from("campaign_album_photos").delete().eq("id", photo.id);
      if (error) throw new Error(error.message);
      await supabase.storage.from(ALBUM_BUCKET).remove([photo.storage_path]);
    },
    onSuccess: invalidate,
  });

  return { ...query, addPhoto, updateDescription, deletePhoto };
}
