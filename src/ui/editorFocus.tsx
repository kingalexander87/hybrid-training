import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

interface EditorFocusValue {
  activeId: string | null;
  setActiveId: (id: string) => void;
}

const EditorFocusContext = createContext<EditorFocusValue>({
  activeId: null,
  setActiveId: () => undefined,
});

export function EditorFocusProvider({ date, children }: { date: string; children: ReactNode }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [forDate, setForDate] = useState(date);
  if (forDate !== date) {
    setForDate(date);
    setActiveId(null);
  }
  return <EditorFocusContext.Provider value={{ activeId, setActiveId }}>{children}</EditorFocusContext.Provider>;
}

export function useEditorFocus(): EditorFocusValue {
  return useContext(EditorFocusContext);
}

/** Folding while a set field is focused keeps that editor on screen. */
export function useKeepEditorOnFold(onFoldWithFocus: () => void) {
  useEffect(() => {
    const query = window.matchMedia('(min-width: 600px) and (min-height: 520px)');
    const onChange = () => {
      if (query.matches) return;
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && focused.closest('[data-editor]')) onFoldWithFocus();
    };
    query.addEventListener('change', onChange);
    window.addEventListener('resize', onChange);
    return () => {
      query.removeEventListener('change', onChange);
      window.removeEventListener('resize', onChange);
    };
  }, [onFoldWithFocus]);
}
