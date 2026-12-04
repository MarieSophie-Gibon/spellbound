import { describe, expect, it } from "vitest";
import { canEditGlobalContent, normalizeUserRole } from "@/lib/roles";

describe("roles", () => {
  it("reconnaît les rôles connus et ignore le reste", () => {
    expect(normalizeUserRole("super_admin")).toBe("super_admin");
    expect(normalizeUserRole(" Redacteur ")).toBe("redacteur");
    expect(normalizeUserRole("mj")).toBeNull();
    expect(normalizeUserRole(null)).toBeNull();
  });

  it("le super admin et le rédacteur écrivent le contenu général", () => {
    expect(canEditGlobalContent("super_admin")).toBe(true);
    expect(canEditGlobalContent("redacteur")).toBe(true);
    expect(canEditGlobalContent(null)).toBe(false);
  });
});
