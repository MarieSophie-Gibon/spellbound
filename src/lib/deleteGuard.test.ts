import { describe, expect, it } from "vitest";
import { assertDeleted, DELETE_DENIED_MESSAGE } from "@/lib/deleteGuard";

describe("assertDeleted", () => {
  it("accepte une suppression effective", () => {
    expect(() => assertDeleted({ data: [{ id: "a" }], error: null })).not.toThrow();
  });

  it("signale une suppression refusée (0 ligne)", () => {
    expect(() => assertDeleted({ data: [], error: null })).toThrow(DELETE_DENIED_MESSAGE);
    expect(() => assertDeleted({ data: null, error: null })).toThrow(DELETE_DENIED_MESSAGE);
  });

  it("relaie l'erreur de la base", () => {
    expect(() => assertDeleted({ data: null, error: { message: "boom" } })).toThrow("boom");
  });
});
