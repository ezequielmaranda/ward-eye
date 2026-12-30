import {
  formatMetric,
  isImprovement,
  mean,
  METRICS,
  MIN_SIDE_SAMPLE,
  values,
  type MetricId,
} from "@/lib/metrics";
import type { Game } from "@/lib/types";

const SHOWN: MetricId[] = [
  "winrate", "kda", "deaths", "earlyDeaths", "kp", "damage",
  "cs", "gold", "goldDiff15", "invade", "epicTakedowns", "vision",
];

function Kpi({ id, games, previous }: { id: MetricId; games: Game[]; previous: Game[] }) {
  const metric = METRICS[id];
  const now = mean(values(games, metric));
  const beforeValues = values(previous, metric);
  const before = beforeValues.length >= MIN_SIDE_SAMPLE ? mean(beforeValues) : null;
  const delta = now !== null && before !== null ? now - before : null;
  const good = delta === null ? null : isImprovement(metric, delta);

  return (
    <div className="surface-card rounded-lg p-4">
      <dt className="text-xs text-muted">{metric.label}</dt>
      <dd className="mt-1 text-2xl font-bold tabular-nums text-fg">
        {formatMetric(metric, now)}
      </dd>
      {id === "winrate" && (
        <dd className="text-xs text-muted">
          {games.filter((g) => g.win).length}V / {games.filter((g) => !g.win).length}D
        </dd>
      )}
      {delta !== null && (
        <dd
          className={`mt-0.5 text-xs tabular-nums ${
            good === null ? "text-muted" : good ? "text-primary" : "text-danger"
          }`}
          title={`Antes: ${formatMetric(metric, before)}`}
        >
          {good === null ? "" : good ? "Mejor: " : "Peor: "}
          {/* La diferencia entre dos porcentajes son puntos, no un porcentaje. */}
          {formatMetric(metric, delta, true).replace("%", " pts")}
        </dd>
      )}
    </div>
  );
}

export function Kpis({ games, previous }: { games: Game[]; previous: Game[] }) {
  if (games.length === 0) return null;
  return (
    <>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {SHOWN.map((id) => (
          <Kpi key={id} id={id} games={games} previous={previous} />
        ))}
      </dl>
      {previous.length >= MIN_SIDE_SAMPLE && (
        <p className="mt-2 text-xs text-muted">
          Los cambios comparan contra las {previous.length} partidas anteriores a estas.
        </p>
      )}
    </>
  );
}
