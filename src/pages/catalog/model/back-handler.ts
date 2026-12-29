export interface CatalogBackState {
  platformOs: string;
  filtered: boolean;
  filtersOpen: boolean;
}

export interface CatalogBackHandlerParams extends CatalogBackState {
  onReset: () => void;
}

export function shouldConsumeCatalogBackPress(
  state: CatalogBackState,
): boolean {
  return (
    state.platformOs === 'android' && (state.filtered || state.filtersOpen)
  );
}

export function createCatalogBackHandler({
  platformOs,
  filtered,
  filtersOpen,
  onReset,
}: CatalogBackHandlerParams): () => boolean {
  return () => {
    if (!shouldConsumeCatalogBackPress({ platformOs, filtered, filtersOpen })) {
      return false;
    }
    onReset();
    return true;
  };
}
