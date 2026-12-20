import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase", () => ({ supabase: {} }));

import { isIosDevice, urlBase64ToUint8Array } from "@/lib/pushNotifications";

describe("urlBase64ToUint8Array", () => {
  it("décode une clé base64 URL sans remplissage", () => {
    // « ->?» en base64 standard : « Pj4/ » ; en base64 URL : « Pj4_ ».
    expect(Array.from(urlBase64ToUint8Array("Pj4_"))).toEqual([0x3e, 0x3e, 0x3f]);
    expect(Array.from(urlBase64ToUint8Array("-_8"))).toEqual([0xfb, 0xff]);
  });

  it("produit les 65 octets d'une clé publique VAPID", () => {
    const key = "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U";
    const bytes = urlBase64ToUint8Array(key);
    expect(bytes.length).toBe(65);
    expect(bytes[0]).toBe(0x04);
  });
});

describe("isIosDevice", () => {
  it("reconnaît l'iPhone et l'iPad, pas Android ni un Mac sans écran tactile", () => {
    expect(isIosDevice({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", maxTouchPoints: 5 })).toBe(true);
    expect(isIosDevice({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", maxTouchPoints: 5 })).toBe(true);
    expect(isIosDevice({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", maxTouchPoints: 0 })).toBe(false);
    expect(isIosDevice({ userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9)", maxTouchPoints: 5 })).toBe(false);
  });
});
