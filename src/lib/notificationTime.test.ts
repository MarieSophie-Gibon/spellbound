import { describe, expect, it } from "vitest";
import { formatNotificationTime } from "@/lib/notificationTime";

const now = new Date(2026, 11, 3, 15, 0, 0);
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();

describe("formatNotificationTime", () => {
  it("affiche « à l'instant » sous la minute", () => {
    expect(formatNotificationTime(ago(30_000), now)).toBe("à l'instant");
  });

  it("affiche les minutes puis les heures", () => {
    expect(formatNotificationTime(ago(5 * 60_000), now)).toBe("il y a 5 min");
    expect(formatNotificationTime(ago(3 * 3_600_000), now)).toBe("il y a 3 h");
  });

  it("affiche « hier » pour la veille au-delà de 24 h", () => {
    expect(formatNotificationTime(new Date(2026, 11, 2, 8, 0).toISOString(), new Date(2026, 11, 3, 9, 0))).toBe("hier");
  });

  it("affiche la date au-delà", () => {
    expect(formatNotificationTime(new Date(2026, 10, 20, 10, 0).toISOString(), now)).toMatch(/20 nov/);
    expect(formatNotificationTime(new Date(2025, 10, 20, 10, 0).toISOString(), now)).toMatch(/2025/);
  });

  it("renvoie une chaîne vide pour une date invalide", () => {
    expect(formatNotificationTime("pas une date", now)).toBe("");
  });
});
