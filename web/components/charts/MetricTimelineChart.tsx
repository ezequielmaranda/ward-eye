"use client";

import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import {
  formatMetric,
  mean,
  METRIC_LIST,
  METRICS,
  movingAverage,
  movingWindow,
  values,
  type MetricId,
} from "@/lib/metrics";
import type { Game } from "@/lib/types";
import EChart from "../EChart";
import { baseOption, categoryAxis, valueAxis, tooltip, MUTED, TEXT, WIN, LOSS, SECONDARY } from "./theme";

/**
 * Una métrica a elección, partida por partida: puntos coloreados por resultado
 * y la media móvil encima. Una sola medida por vez, así nunca hace falta un
 * segundo eje.
 */
export default function MetricTimelineChart({ games }: { games: Game[] }) {
  const [id, setId] = useState<MetricId>("kda");
  // El winrate por partida es 0/100: tiene su propio gráfico de media móvil.
  const options = useMemo(
    () => METRIC_LIST.filter((m) => m.id !== "winrate" && values(games, m).length > 0),
    [games],
  );
  const metric = options.some((m) => m.id === id) ? METRICS[id] : METRICS.kda;

  const option = useMemo<EChartsOption>(() => {
    const rows = [...games].reverse();
    const series = rows.map(metric.get);
    const size = movingWindow(rows.length);
    const average = movingAverage(series, size);
    const overall = mean(values(rows, metric));
    const points = (win: boolean) =>
      rows.map((g, i) => (g.win === win ? series[i] : null));
    const lineName = `Media de ${size} partidas`;
    return {
      ...baseOption,
      legend: { data: ["Victoria", "Derrota", lineName], textStyle: { color: MUTED }, top: 0 },
      tooltip: {
        ...tooltip("axis"),
        formatter: (p: unknown) => {
          const i = (p as { dataIndex: number }[])[0]?.dataIndex;
          const g = rows[i];
          if (!g) return "";
          return [
            `<b>${g.champion_name}</b>${g.duel ? ` vs ${g.duel.enemy_champion}` : ""}`,
            `${g.game_date} · ${g.win ? "Victoria" : "Derrota"} · ${g.kills}/${g.deaths}/${g.assists}`,
            `${metric.label}: <b>${formatMetric(metric, series[i])}</b>`,
            ...(average[i] !== null ? [`${lineName}: ${formatMetric(metric, average[i])}`] : []),
          ].join("<br/>");
        },
      },
      xAxis: {
        ...categoryAxis(),
        data: rows.map((g) => g.game_date.slice(5)),
        axisLabel: { color: MUTED, fontSize: 11, hideOverlap: true },
      },
      yAxis: valueAxis(undefined, { scale: true }),
      series: [
        { name: "Victoria", type: "scatter", symbolSize: 7, data: points(true), itemStyle: { color: WIN, opacity: 0.75 } },
        { name: "Derrota", type: "scatter", symbolSize: 7, data: points(false), itemStyle: { color: LOSS, opacity: 0.75 } },
        {
          name: lineName,
          type: "line",
          showSymbol: false,
          connectNulls: true,
          data: average,
          itemStyle: { color: SECONDARY },
          lineStyle: { color: SECONDARY, width: 2.5 },
          markLine: {
            silent: true,
            symbol: "none",
            data: overall === null ? [] : [{ yAxis: overall }],
            lineStyle: { color: MUTED, type: "dashed", width: 1 },
            label: {
              color: TEXT,
              position: "insideStartTop",
              formatter: `Promedio ${formatMetric(metric, overall)}`,
            },
          },
        },
      ],
    };
  }, [games, metric]);

  return (
    <>
      <label className="mb-2 flex items-center gap-2 text-sm text-muted">
        Métrica
        <select
          value={metric.id}
          onChange={(e) => setId(e.target.value as MetricId)}
          className="rounded border border-line bg-ink px-2 py-1.5 text-sm text-fg"
        >
          {options.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
      </label>
      <EChart option={option} label={`${metric.label} por partida`} />
    </>
  );
}
