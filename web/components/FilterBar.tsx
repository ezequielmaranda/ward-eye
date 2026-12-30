"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { filterQuery, LIMIT_PRESETS, MAX_LIMIT, type MatchFilter } from "@/lib/filters";
import type { ChampionOption } from "@/lib/types";

const CONTROL =
  "rounded border border-line bg-ink px-2 py-1.5 text-sm text-fg focus-visible:outline-2 focus-visible:outline-primary";

/**
 * Filtros globales. No guarda el filtro: lo escribe en la URL y el page
 * (Server Component) re-consulta la DB. El page le pone `key` por filtro para
 * que el input de cantidad arranque siempre del valor vigente.
 */
export function FilterBar({
  filter,
  champions,
  shown,
  dateFrom,
  dateTo,
}: {
  filter: MatchFilter;
  champions: ChampionOption[];
  shown: number;
  dateFrom: string | null;
  dateTo: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const { champion, limit } = filter;
  const isPreset = limit === null || LIMIT_PRESETS.some((p) => p === limit);
  const [custom, setCustom] = useState(isPreset ? "" : String(limit));

  function apply(next: Partial<MatchFilter>) {
    const qs = filterQuery({ ...filter, ...next });
    startTransition(() => {
      router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  }

  const total = champions.reduce((n, c) => n + c.games, 0);
  const available = champion
    ? (champions.find((c) => c.id === champion)?.games ?? 0)
    : total;
  const name = champions.find((c) => c.id === champion)?.label ?? champion;

  return (
    <div
      aria-busy={isPending}
      className="top-0 z-20 -mx-4 mb-6 border-b border-line bg-ink/95 px-4 py-3 backdrop-blur sm:sticky sm:-mx-6 sm:px-6"
    >
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span id="limit-label" className="text-sm text-muted">
            Últimas
          </span>
          <div role="group" aria-labelledby="limit-label" className="flex rounded border border-line">
            {[...LIMIT_PRESETS, null].map((p) => (
              <button
                key={p ?? "all"}
                type="button"
                aria-pressed={limit === p}
                onClick={() => apply({ limit: p })}
                className={`px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-primary ${
                  limit === p
                    ? "bg-primary font-medium text-ink"
                    : "text-muted hover:bg-surface hover:text-fg"
                }`}
              >
                {p ?? "Todas"}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const n = Number(custom);
              if (Number.isInteger(n) && n > 0) apply({ limit: n });
            }}
          >
            <input
              type="number"
              min={1}
              max={MAX_LIMIT}
              step={1}
              required
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder="Otra"
              aria-label="Otra cantidad de partidas (Enter para aplicar)"
              title="Escribí una cantidad y apretá Enter"
              className={`w-20 ${CONTROL} ${isPreset ? "" : "border-primary"}`}
            />
          </form>
        </div>

        <label className="flex items-center gap-2 text-sm text-muted">
          Campeón
          <select
            value={champion ?? "all"}
            onChange={(e) =>
              apply({ champion: e.target.value === "all" ? null : e.target.value })
            }
            className={`${CONTROL} ${champion ? "border-primary" : ""}`}
          >
            <option value="all">Todos ({total})</option>
            {champions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label} ({c.games})
              </option>
            ))}
          </select>
        </label>

        <p className="text-sm text-muted sm:ml-auto" role="status">
          {isPending ? (
            "Actualizando…"
          ) : (
            <>
              <strong className="font-medium text-fg">
                {shown} de {available}
              </strong>{" "}
              partidas{champion ? ` con ${name}` : ""}
              {dateFrom && dateTo ? `, del ${dateFrom} al ${dateTo}` : ""}
            </>
          )}
        </p>
      </div>
    </div>
  );
}
