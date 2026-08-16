import { create } from "zustand";

const STORAGE_KEY = "chat-theme";
const initial = localStorage.getItem(STORAGE_KEY) || "light";
document.documentElement.setAttribute("data-theme", initial);

/**
 * theme = applied (whole app)
 * previewTheme = temporary selection on Settings; null means no pending preview
 */
export const useThemeStore = create((set, get) => ({
  theme: initial,
  previewTheme: null,

  /** Select a theme for the Settings preview panel only. */
  selectPreview: (previewTheme) => set({ previewTheme }),

  /** Commit preview (or current theme) to the whole app. */
  applyTheme: () => {
    const next = get().previewTheme ?? get().theme;
    localStorage.setItem(STORAGE_KEY, next);
    document.documentElement.setAttribute("data-theme", next);
    set({ theme: next, previewTheme: null });
  },

  /** Discard pending preview. */
  cancelPreview: () => set({ previewTheme: null }),
}));
