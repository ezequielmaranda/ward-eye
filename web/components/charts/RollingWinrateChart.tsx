"use client";

import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import { METRICS, movingAverage, movingWindow } from "@/lib/metrics";
import type { Game } from "@/lib/types";
import EChart from "../EChart";
import { baseOption, categoryAxis, valueAxis, tooltip, MUTED, WIN } from "./theme";

/** Winrate móvil: la forma actual, sin el ruido de partida a partida. */
export default function RollingWinrateChart({ games }: { games: Game[] }) {
  const size = movingWindow(games.length);
  const option = useMemo<EChartsOption>(() => {
    const rows = [...games].reverse();
    const average = movingAverage(rows.map(METRICS.winrate.get), size);
    // Recién hay valor cuando se junta la primera ventana completa.
    const from = size - 1;
    return {
      ...baseOption,
      legend: { show: false },
      grid: { left: 16, right: 24, top: 24, bottom: 16, containLabel: true },
      tooltip: {
        ...tooltip("axis"),
        valueFormatter: (v: unknown) => (typeof v === "number" ? `${Math.round(v)}%` : "—"),
      },
      xAxis: {
        ...categoryAxis(),
        data: rows.slice(from).map((g) => g.game_date.slice(5)),
        axisLabel: { color: MUTED, fontSize: 11, hideOverlap: true },
      },
      yAxis: valueAxis(undefined, {
        min: 0,
        max: 100,
        axisLabel: { color: MUTED, formatter: "{value}%" },
      }),
      series: [
        {
          name: `Winrate de las últimas ${size}`,
          type: "line",
          showSymbol: rows.length - from < 3,
          data: average.slice(from),
          itemStyle: { color: WIN },
          lineStyle: { color: WIN, width: 2.5 },
          markLine: {
            silent: true,
            symbol: "none",
            data: [{ yAxis: 50 }],
            lineStyle: { color: MUTED, type: "dashed", width: 1 },
            label: { show: false },
          },
        },
      ],
    };
  }, [games, size]);

  if (games.length < size) {
    return (
      <p className="text-sm text-muted">
        Hacen falta al menos {size} partidas para calcular la forma.
      </p>
    );
  }
  return <EChart option={option} label={`Winrate móvil de ${size} partidas`} />;
}
