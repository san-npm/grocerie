"use client";

import { createContext, useContext, ReactNode } from "react";
import { wines as defaultWines, Wine } from "@/data/wines";

interface DataContextType {
  wines: Wine[];
  loading: boolean;
}

const DataContext = createContext<DataContextType>({
  wines: defaultWines,
  loading: true,
});

export function DataProvider({
  children,
  initialWines,
}: {
  children: ReactNode;
  initialWines?: Wine[];
}) {
  // Seeded server-side by app/cave/layout.tsx with the public fields of the
  // on-sale wines from the shared KV catalogue (bundled list if KV misses).
  const wines = initialWines ?? defaultWines;

  return (
    <DataContext.Provider value={{ wines, loading: false }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  return useContext(DataContext);
}
