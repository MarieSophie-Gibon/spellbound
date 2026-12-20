import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { CampaignNotificationsBell } from "@/components/campaign/notifications/CampaignNotificationsBell";

vi.mock("@/hooks/campaign/useCampaignNotifications", () => ({
  useCampaignNotifications: () => ({
    notifications: [],
    isLoading: false,
    deleteNotification: { mutate: vi.fn() },
    clearNotifications: { mutate: vi.fn(), isPending: false },
  }),
}));

function LocationProbe() {
  const location = useLocation();
  return <span data-testid="location">{location.pathname + location.search}</span>;
}

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <CampaignNotificationsBell campaignId="c1" />
      <LocationProbe />
    </MemoryRouter>,
  );
}

describe("CampaignNotificationsBell", () => {
  it("reste fermée par défaut", () => {
    renderAt("/campaign");
    expect(screen.getByRole("button", { name: "Notifications" }).getAttribute("aria-expanded")).toBe("false");
  });

  it("s'ouvre avec ?notifications=open (raccourci de l'icône) puis nettoie l'URL", () => {
    renderAt("/campaign?notifications=open");
    expect(screen.getByRole("button", { name: "Notifications" }).getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByTestId("location").textContent).toBe("/campaign");
  });
});
