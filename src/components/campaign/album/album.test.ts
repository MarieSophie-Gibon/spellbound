import { describe, expect, it } from "vitest";
import { albumPhotoFileName, forcedDownloadUrl } from "./albumDownload";
import { ZOOM_IDENTITY, clampPan, zoomAt, type ZoomBox } from "./zoomMath";

// Image de 400×300 centrée dans un écran de 1000×800.
const box: ZoomBox = { centerX: 500, centerY: 400, width: 400, height: 300, viewportWidth: 1000, viewportHeight: 800 };

describe("zoom de l'album", () => {
  it("garde immobile le point visé", () => {
    const zoomed = zoomAt(ZOOM_IDENTITY, 2, 600, 450, box);
    // Le point (600, 450) de l'image reste sous le curseur.
    const px = (600 - box.centerX - zoomed.x) / zoomed.scale;
    expect(px).toBeCloseTo(100);
    expect(zoomed.scale).toBe(2);
  });

  it("borne le zoom entre 100 % et 500 %", () => {
    expect(zoomAt(ZOOM_IDENTITY, 0.3, 500, 400, box)).toEqual(ZOOM_IDENTITY);
    expect(zoomAt(ZOOM_IDENTITY, 12, 500, 400, box).scale).toBe(5);
  });

  it("une image agrandie ne quitte pas l'écran", () => {
    // ×4 : 1600 px de large ; le bord gauche ne dépasse pas 0, le droit pas 1000.
    const panned = clampPan({ scale: 4, x: 5000, y: -5000 }, box);
    expect(500 + panned.x - 800).toBeCloseTo(0);
    expect(400 + panned.y + 600).toBeCloseTo(800);
  });

  it("à 100 %, l'image revient au centre", () => {
    expect(clampPan({ scale: 1, x: 40, y: 20 }, box)).toEqual(ZOOM_IDENTITY);
  });
});

describe("téléchargement", () => {
  const photo = {
    id: "0f8fad5b-d9cb-469f-a165-70867728950e",
    storage_path: "camp/abc.PNG",
    image_url: "https://x.supabase.co/storage/v1/object/public/campaign-album/camp/abc.PNG",
    description: "La taverne du Dragon d'Écume, après la bagarre !",
    created_at: "2026-12-02T20:15:00Z",
  };

  it("nom de fichier lisible : date, description, extension", () => {
    expect(albumPhotoFileName(photo)).toBe("spellbound-2026-12-02-la-taverne-du-dragon-d-ecume-apres-la.png");
    expect(albumPhotoFileName({ ...photo, description: null, storage_path: "camp/x.heic" })).toBe("spellbound-2026-12-02-0f8fad5b.jpg");
  });

  it("lien Supabase qui force le téléchargement", () => {
    expect(forcedDownloadUrl(photo.image_url, "a.png")).toBe(`${photo.image_url}?download=a.png`);
    expect(forcedDownloadUrl("https://ailleurs.fr/a.png", "a.png")).toBe("https://ailleurs.fr/a.png");
  });
});
