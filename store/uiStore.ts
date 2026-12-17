import { create } from 'zustand';

export type Toast = { key: number; message: string; actionLabel?: string; onAction?: () => void };

type UiStore = {
  toast: Toast | null;
  showToast: (message: string, actionLabel?: string, onAction?: () => void) => void;
  hideToast: (key?: number) => void;
};

let counter = 0;

export const useUiStore = create<UiStore>((set, get) => ({
  toast: null,
  showToast: (message, actionLabel, onAction) => {
    counter += 1;
    const key = counter;
    set({ toast: { key, message, actionLabel, onAction } });
    setTimeout(() => get().hideToast(key), 5000);
  },
  hideToast: (key) => {
    const current = get().toast;
    if (!current || (key !== undefined && current.key !== key)) return;
    set({ toast: null });
  },
}));
