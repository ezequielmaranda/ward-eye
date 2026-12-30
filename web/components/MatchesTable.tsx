"use client";

import { useState } from "react";
import { formatMetric, METRICS, type MetricId } from "@/lib/metrics";
import type { Game } from "@/lib/types";

const PAGE = 20;

const COLUMNS: { id: MetricId; header: string }[] = [
  { id: "kp", header: "KP" },
  { id: "cs", header: "CS/min" },
  { id: "damage", header: "Daño/min" },
  { id: "vision", header: "Visión/min" },
  { id: "earlyDeaths", header: "Muertes ≤15m" },
  { id: "goldDiff15", header: "Oro vs rival @15" },
];

const POSITION: Record<string, string> = {
  TOP: "Top", JUNGLE: "Jungla", MIDDLE: "Mid", BOTTOM: "ADC", UTILITY: "Support",
};

export function MatchesTable({ games }: { games: Game[] }) {
  const [visible, setVisible] = useState(PAGE);
  const rows = games.slice(0, visible);
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="text-xs text-muted">
            <tr className="border-b border-line">
              <th className="py-2 pr-4 font-medium">Fecha</th>
              <th className="py-2 pr-4 font-medium">Resultado</th>
              <th className="py-2 pr-4 font-medium">Campeón</th>
              <th className="py-2 pr-4 font-medium">Rival</th>
              <th className="py-2 pr-4 font-medium">Posición</th>
              <th className="py-2 pr-4 font-medium">K/D/A</th>
              <th className="py-2 pr-4 text-right font-medium">Duración</th>
              {COLUMNS.map((c) => (
                <th key={c.id} className="py-2 pr-4 text-right font-medium">
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="tabular-nums text-muted">
            {rows.map((g) => (
              <tr key={g.match_id} className="border-b border-line/60 hover:bg-primary/5">
                <td className="py-2 pr-4">{g.game_date}</td>
                <td className={`py-2 pr-4 font-medium ${g.win ? "text-primary" : "text-danger"}`}>
                  {g.win ? "Victoria" : "Derrota"}
                </td>
                <td className="py-2 pr-4 font-medium text-fg">{g.champion_name}</td>
                <td className="py-2 pr-4">{g.duel?.enemy_champion ?? "—"}</td>
                <td className="py-2 pr-4">
                  {g.team_position ? (POSITION[g.team_position] ?? g.team_position) : "—"}
                </td>
                <td className="py-2 pr-4">
                  {g.kills}/{g.deaths}/{g.assists}{" "}
                  <span className="text-muted/70">({g.kda_ratio.toFixed(2)})</span>
                </td>
                <td className="py-2 pr-4 text-right">{Math.round(g.game_duration_min)} min</td>
                {COLUMNS.map((c) => (
                  <td key={c.id} className="py-2 pr-4 text-right">
                    {c.id === "earlyDeaths"
                      ? (g.early?.early_deaths ?? "—")
                      : formatMetric(METRICS[c.id], METRICS[c.id].get(g))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {visible < games.length && (
        <button
          type="button"
          onClick={() => setVisible((v) => v + PAGE)}
          className="mt-3 rounded border border-line px-3 py-1.5 text-sm text-fg transition-colors hover:border-primary"
        >
          Ver más ({games.length - visible} restantes)
        </button>
      )}
    </>
  );
}
