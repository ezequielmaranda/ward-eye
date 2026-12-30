import { formatMetric, isImprovement, MIN_SIDE_SAMPLE, winLossRows } from "@/lib/metrics";
import type { Game } from "@/lib/types";

const MAX_ROWS = 10;

function strength(effect: number): string {
  const e = Math.abs(effect);
  return e >= 0.8 ? "Grande" : e >= 0.5 ? "Media" : e >= 0.2 ? "Chica" : "Casi nula";
}

export function WinLossTable({ games }: { games: Game[] }) {
  const rows = winLossRows(games).slice(0, MAX_ROWS);
  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted">
        Hacen falta al menos {MIN_SIDE_SAMPLE} victorias y {MIN_SIDE_SAMPLE} derrotas
        para comparar. Ampliá la cantidad de partidas.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-xs text-muted">
          <tr className="border-b border-line">
            <th className="py-2 pr-3 font-medium">Métrica</th>
            <th className="py-2 pr-3 text-right font-medium">Victorias</th>
            <th className="py-2 pr-3 text-right font-medium">Derrotas</th>
            <th className="py-2 font-medium">Diferencia</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ metric, win, loss, effect }) => {
            // Rojo = en tus victorias esta métrica es peor que en tus derrotas.
            const good = isImprovement(metric, win - loss);
            return (
              <tr key={metric.id} className="border-b border-line/60">
                <td className="py-2 pr-3 text-fg">{metric.label}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{formatMetric(metric, win)}</td>
                <td className="py-2 pr-3 text-right tabular-nums text-muted">
                  {formatMetric(metric, loss)}
                </td>
                <td className="py-2">
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-16 shrink-0 rounded-full bg-line">
                      <div
                        className={`h-full rounded-full ${
                          good === null ? "bg-muted" : good ? "bg-primary" : "bg-danger"
                        }`}
                        style={{ width: `${Math.min(Math.abs(effect) / 1.5, 1) * 100}%` }}
                      />
                    </div>
                    <span className="text-xs whitespace-nowrap text-muted">{strength(effect)}</span>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
