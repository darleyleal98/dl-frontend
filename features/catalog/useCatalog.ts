"use client";

import { useSyncExternalStore } from "react";
import {
  getCatalogState,
  getInitialCatalogState,
  subscribeCatalog,
  type CatalogState,
} from "@/features/catalog/queries";

/** Estado do catálogo da API. O componente renderiza de novo quando o catálogo muda. */
export function useCatalog(): CatalogState {
  return useSyncExternalStore(subscribeCatalog, getCatalogState, getInitialCatalogState);
}
