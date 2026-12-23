import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

const STORAGE_KEY = 'kutod-studio-saved-colors';
const MAX_SAVED_COLORS = 48;

interface SavedColorsContextValue {
  savedColors: string[];
  saveColor: (hex: string) => boolean;
  removeColor: (hex: string) => void;
  clearSavedColors: () => void;
  isSaved: (hex: string) => boolean;
}

const SavedColorsContext = createContext<SavedColorsContextValue | null>(null);

function normalizeHex(hex: string): string | null {
  const clean = hex.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(clean)) return clean;
  if (/^#[0-9a-f]{3}$/.test(clean)) {
    return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`;
  }
  return null;
}

function loadInitialColors(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of parsed) {
      if (typeof item !== 'string') continue;
      const norm = normalizeHex(item);
      if (norm && !seen.has(norm)) {
        seen.add(norm);
        out.push(norm);
      }
    }
    return out.slice(0, MAX_SAVED_COLORS);
  } catch {
    return [];
  }
}

export function SavedColorsProvider({ children }: { children: ReactNode }) {
  const [savedColors, setSavedColors] = useState<string[]>(() => loadInitialColors());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedColors));
    } catch {
      // ignore storage quota errors
    }
  }, [savedColors]);

  const isSaved = useCallback(
    (hex: string) => {
      const norm = normalizeHex(hex);
      return norm ? savedColors.includes(norm) : false;
    },
    [savedColors]
  );

  const saveColor = useCallback((hex: string) => {
    const norm = normalizeHex(hex);
    if (!norm) return false;
    let added = false;
    setSavedColors((prev) => {
      if (prev.includes(norm)) return prev;
      added = true;
      return [norm, ...prev].slice(0, MAX_SAVED_COLORS);
    });
    return added;
  }, []);

  const removeColor = useCallback((hex: string) => {
    const norm = normalizeHex(hex);
    if (!norm) return;
    setSavedColors((prev) => prev.filter((c) => c !== norm));
  }, []);

  const clearSavedColors = useCallback(() => {
    setSavedColors([]);
  }, []);

  return (
    <SavedColorsContext.Provider
      value={{ savedColors, saveColor, removeColor, clearSavedColors, isSaved }}
    >
      {children}
    </SavedColorsContext.Provider>
  );
}

export function useSavedColors(): SavedColorsContextValue {
  const ctx = useContext(SavedColorsContext);
  if (!ctx) {
    return {
      savedColors: [],
      saveColor: () => false,
      removeColor: () => undefined,
      clearSavedColors: () => undefined,
      isSaved: () => false,
    };
  }
  return ctx;
}
