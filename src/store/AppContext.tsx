import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type {
  Filters,
  PersistedState,
  Scored,
  SortKey,
  StageId,
  Supplier,
} from "../types";
import { SUPPLIERS } from "../data/suppliers";
import { defaultState, loadState, saveState } from "../lib/storage";
import {
  filterSuppliers,
  scoreSupplier,
  sortScored,
  type FilterContext,
  type ScorePrefs,
} from "../lib/match";

interface AppContextValue {
  state: PersistedState;
  /** Базовый каталог + карточки, добавленные парсингом. */
  catalog: Supplier[];
  /** Карточки, добавленные последним прогоном парсинга. */
  discovered: Supplier[];
  scored: Scored[];
  stageOf: (id: string) => StageId;
  patch: (patch: Partial<PersistedState>) => void;
  setFilter: <K extends keyof Filters>(key: K, value: Filters[K]) => void;
  toggleCategory: (id: Supplier["categories"][number]) => void;
  toggleCert: (id: Filters["certs"][number]) => void;
  toggleSource: (id: string) => void;
  toggleStage: (id: Filters["stages"][number]) => void;
  toggleCompare: (id: string) => void;
  toggleShortlist: (id: string) => void;
  setStage: (id: string, stage: StageId) => void;
  setNote: (id: string, note: string) => void;
  setWeight: (key: keyof PersistedState["weights"], value: number) => void;
  resetAll: () => void;
  addDiscovered: (suppliers: Supplier[]) => void;
  setCity: (city: string) => void;
  setQuery: (query: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(() => loadState());

  // Держим базовый каталог в ref-константе: данные не меняются, мутируется только "discovered".
  const catalog = useMemo(
    () => [...SUPPLIERS, ...state.discovered],
    [state.discovered],
  );

  // Автосохранение состояния.
  useEffect(() => {
    saveState(state);
  }, [state]);

  // Синхронизация темы с корнем документа.
  useEffect(() => {
    document.documentElement.dataset.theme = state.theme;
  }, [state.theme]);

  const patch = useCallback((p: Partial<PersistedState>) => {
    setState((prev) => ({ ...prev, ...p }));
  }, []);

  const setFilter = useCallback(
    <K extends keyof Filters>(key: K, value: Filters[K]) => {
      setState((prev) => ({
        ...prev,
        filters: { ...prev.filters, [key]: value },
      }));
    },
    [],
  );

  const toggleIn = <T,>(arr: T[], item: T): T[] =>
    arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];

  const toggleCategory: AppContextValue["toggleCategory"] = useCallback(
    (id) => {
      setState((prev) => ({
        ...prev,
        filters: {
          ...prev.filters,
          categories: toggleIn(prev.filters.categories, id),
        },
      }));
    },
    [],
  );

  const toggleCert: AppContextValue["toggleCert"] = useCallback((id) => {
    setState((prev) => ({
      ...prev,
      filters: { ...prev.filters, certs: toggleIn(prev.filters.certs, id) },
    }));
  }, []);

  const toggleSource: AppContextValue["toggleSource"] = useCallback((id) => {
    setState((prev) => ({
      ...prev,
      filters: { ...prev.filters, sources: toggleIn(prev.filters.sources, id) },
    }));
  }, []);

  const toggleStage: AppContextValue["toggleStage"] = useCallback((id) => {
    setState((prev) => ({
      ...prev,
      filters: { ...prev.filters, stages: toggleIn(prev.filters.stages, id) },
    }));
  }, []);

  const toggleCompare = useCallback((id: string) => {
    setState((prev) => {
      const exists = prev.compare.includes(id);
      if (exists)
        return { ...prev, compare: prev.compare.filter((x) => x !== id) };
      if (prev.compare.length >= 4) return prev; // максимум 4 для сравнения
      return { ...prev, compare: [...prev.compare, id] };
    });
  }, []);

  const toggleShortlist = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      shortlist: prev.shortlist.includes(id)
        ? prev.shortlist.filter((x) => x !== id)
        : [...prev.shortlist, id],
    }));
  }, []);

  const setStage = useCallback((id: string, stage: StageId) => {
    setState((prev) => ({ ...prev, stages: { ...prev.stages, [id]: stage } }));
  }, []);

  const setNote = useCallback((id: string, note: string) => {
    setState((prev) => ({ ...prev, notes: { ...prev.notes, [id]: note } }));
  }, []);

  const setWeight = useCallback(
    (key: keyof PersistedState["weights"], value: number) => {
      setState((prev) => ({
        ...prev,
        weights: { ...prev.weights, [key]: value },
      }));
    },
    [],
  );

  const resetAll = useCallback(() => {
    setState(defaultState());
  }, []);

  const addDiscovered = useCallback((suppliers: Supplier[]) => {
    setState((prev) => {
      const known = new Set(prev.discovered.map((s) => s.id));
      const fresh = suppliers.filter((s) => !known.has(s.id));
      if (fresh.length === 0) return prev;
      return { ...prev, discovered: [...prev.discovered, ...fresh] };
    });
  }, []);

  const setCity = useCallback(
    (city: string) => setState((prev) => ({ ...prev, city })),
    [],
  );
  const setQuery = useCallback(
    (query: string) => setState((prev) => ({ ...prev, query })),
    [],
  );

  const stageOf = useCallback(
    (id: string) => state.stages[id] ?? "new",
    [state.stages],
  );

  const scored = useMemo(() => {
    const prefs: ScorePrefs = {
      city: state.city || state.filters.city,
      maxMinOrder: state.filters.maxMinOrder,
      maxPriceLevel: state.filters.maxPriceLevel,
      requireDocs: state.filters.docsOnly,
      requiredCerts: state.filters.certs,
    };
    const ctx: FilterContext = {
      stages: state.stages,
      query: state.query,
      city: state.city,
    };
    const filtered = filterSuppliers(catalog, state.filters, ctx);
    const list = filtered.map((s) => scoreSupplier(s, state.weights, prefs));
    return sortScored(list, state.sort as SortKey);
  }, [
    catalog,
    state.filters,
    state.query,
    state.city,
    state.stages,
    state.weights,
    state.sort,
  ]);

  const value: AppContextValue = {
    state,
    catalog,
    discovered: state.discovered,
    scored,
    stageOf,
    patch,
    setFilter,
    toggleCategory,
    toggleCert,
    toggleSource,
    toggleStage,
    toggleCompare,
    toggleShortlist,
    setStage,
    setNote,
    setWeight,
    resetAll,
    addDiscovered,
    setCity,
    setQuery,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside <AppProvider>");
  return ctx;
}
