/**
 * Filtros globales del dashboard. Viven en la URL (`?champion=Kindred&n=50`):
 * los lee el page en el server, los escribe `FilterBar` en el cliente y los
 * reenvía `CoachingPanel` a la API. Este módulo es compartido por los tres.
 */

export type MatchFilter = {
  /** Id de campeón de Riot (ej. "MonkeyKing"); null = todos. */
  champion: string | null;
  /** Últimas N partidas; null = todas. */
  limit: number | null;
};

export const LIMIT_PRESETS = [20, 50, 100] as const;
export const DEFAULT_LIMIT = 50;
export const MAX_LIMIT = 5000;

/** Normaliza `n`: "all" = todas; ausente o inválido = default. */
export function parseLimit(value: unknown): number | null {
  if (value === "all") return null;
  const n = typeof value === "string" && value.trim() ? Number(value) : value;
  return typeof n === "number" && Number.isInteger(n) && n > 0
    ? Math.min(n, MAX_LIMIT)
    : DEFAULT_LIMIT;
}

/** Normaliza `champion`: "", "all" y ausente cuentan como "sin filtro". */
export function parseChampion(value: unknown): string | null {
  const c = typeof value === "string" ? value.trim() : "";
  return c && c.toLowerCase() !== "all" ? c : null;
}

/** Query string del filtro; omite los valores default para dejar la URL limpia. */
export function filterQuery({ champion, limit }: MatchFilter): string {
  const params = new URLSearchParams();
  if (champion) params.set("champion", champion);
  if (limit !== DEFAULT_LIMIT) params.set("n", limit === null ? "all" : String(limit));
  return params.toString();
}
