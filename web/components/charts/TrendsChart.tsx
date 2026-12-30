"use client";

import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import type { PlayerTrend } from "@/lib/types";
import EChart from "../EChart";
import { baseOption, categoryAxis, valueAxis, tooltip, MUTED, WIN, SECONDARY } from "./theme";

const SERIES = {
  winrate_pct: "Winrate %",
  avg_kda: "KDA",
  avg_cs_per_min: "CS / min",
  avg_gold_per_min: "Oro / min",
  avg_damage_per_min: "Daño / min",
  avg_vision_per_min: "Visión / min",
} as const;
type SeriesId = keyof typeof SERIES;

/** Promedio por semana de una métrica a elección, con el nº de partidas arriba. */
export default function TrendsChart({ trends }: { trends: PlayerTrend[] }) {
  const [id, setId] = useState<SeriesId>("winrate_pct");

  const option = useMemo<EChartsOption>(
    () => ({
      ...baseOption,
      legend: { show: false },
      grid: { left: 16, right: 24, top: 24, bottom: 16, containLabel: true },
      tooltip: {
        ...tooltip("axis"),
        formatter: (p: unknown) => {
          const t = trends[(p as { dataIndex: number }[])[0]?.dataIndex];
          if (!t) return "";
          return `Semana del ${t.week_start}<br/>${SERIES[id]}: <b>${t[id]}</b><br/>${t.wins}V / ${t.games - t.wins}D`;
        },
      },
      xAxis: {
        ...categoryAxis(),
        data: trends.map((t) => t.week_start.slice(5)),
        axisLabel: { color: MUTED, fontSize: 11, hideOverlap: true },
      },
      yAxis: valueAxis(undefined, id === "winrate_pct" ? { min: 0, max: 100 } : {}),
      series: [
        {
          name: SERIES[id],
          type: "bar",
          barMaxWidth: 36,
          data: trends.map((t) => t[id]),
          itemStyle: {
            color: id === "winrate_pct" ? WIN : SECONDARY,
            borderRadius: [3, 3, 0, 0],
          },
          label: {
            show: trends.length <= 16,
            position: "top",
            color: MUTED,
            fontSize: 11,
            formatter: (p: { dataIndex: number }) => `${trends[p.dataIndex].games}p`,
          },
        },
      ],
    }),
    [trends, id],
  );

  return (
    <>
      <label className="mb-2 flex items-center gap-2 text-sm text-muted">
        Métrica
        <select
          value={id}
          onChange={(e) => setId(e.target.value as SeriesId)}
          className="rounded border border-line bg-ink px-2 py-1.5 text-sm text-fg"
        >
          {Object.entries(SERIES).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <EChart option={option} height={280} label={`${SERIES[id]} por semana`} />
    </>
  );
}
