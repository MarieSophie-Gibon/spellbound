import { useEffect, useState } from "react";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/**
 * Illustration en cours d'édition dans un wizard : fichier choisi (téléversé à l'enregistrement)
 * et aperçu local. `currentUrl` est l'image déjà enregistrée ; `clearCurrent` l'efface du brouillon.
 */
export function useDndImageDraft(currentUrl: string | null, clearCurrent: () => void) {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  useEffect(
    () => () => {
      if (localPreview) URL.revokeObjectURL(localPreview);
    },
    [localPreview],
  );

  const pickImage = (file: File) => {
    if (!file.type.startsWith("image/")) return alert("Choisissez un fichier image.");
    if (file.size > MAX_IMAGE_BYTES) return alert("L'image ne doit pas dépasser 5 Mo.");
    setImageFile(file);
    setLocalPreview(URL.createObjectURL(file));
  };

  const removeImage = () => {
    setImageFile(null);
    setLocalPreview(null);
    clearCurrent();
  };

  return { imageFile, imagePreview: localPreview ?? currentUrl, pickImage, removeImage };
}
