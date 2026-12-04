import { create } from "zustand";

interface ContactAdminState {
  isOpen: boolean;
  /** Contexte joint au message (ex. la suppression refusée). */
  context: string | null;
  open: (context?: string | null) => void;
  close: () => void;
}

/** Ouvre la fenêtre « Écrire au super admin » depuis n'importe quel écran. */
export const useContactAdminStore = create<ContactAdminState>((set) => ({
  isOpen: false,
  context: null,
  open: (context = null) => set({ isOpen: true, context }),
  close: () => set({ isOpen: false, context: null }),
}));
