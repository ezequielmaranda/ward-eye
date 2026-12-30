"use client";

import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import type { RankContext } from "@/lib/types";
import EChart from "../EChart";
import { baseOption, categoryAxis, valueAxis, tooltip, MUTED, WIN } from "./theme";

const TIERS = ["Hierro", "Bronce", "Plata", "Oro", "Platino", "Esmeralda", "Diamante"];
const DIVISIONS = ["IV", "III", "II", "I"];

/** rank_score (400 por tier, 100 por división) → "Plata II". */
function rankName(score: number): string {
  const tier = Math.floor(score / 400);
  if (tier >= TIERS.length) return `Master+ ${score - 2800} LP`;
  return `${TIERS[tier]} ${DIVISIONS[Math.floor((score % 400) / 100)]}`;
}

/** Rango propio después de cada partida con snapshot. */
export default function RankChart({ ranks }: { ranks: RankContext[] }) {
  const option = useMemo<EChartsOption>(() => {
    const rows = ranks.filter((r) => r.my_rank_score !== null).reverse();
    const scores = rows.map((r) => r.my_rank_score!);
    return {
      ...baseOption,
      legend: { show: false },
      grid: { left: 16, right: 24, top: 24, bottom: 16, containLabel: true },
      tooltip: {
        ...tooltip("axis"),
        formatter: (p: unknown) => {
          const r = rows[(p as { dataIndex: number }[])[0]?.dataIndex];
          if (!r) return "";
          return `${r.game_date} · ${r.win ? "Victoria" : "Derrota"} con ${r.my_champion}<br/><b>${rankName(r.my_rank_score!)}</b> · ${r.my_lp ?? 0} LP`;
        },
      },
      xAxis: {
        ...categoryAxis(),
        data: rows.map((r) => r.game_date.slice(5)),
        axisLabel: { color: MUTED, fontSize: 11, hideOverlap: true },
      },
      yAxis: valueAxis(undefined, {
        min: Math.floor(Math.min(...scores) / 100) * 100,
        max: Math.ceil((Math.max(...scores) + 1) / 100) * 100,
        interval: 100,
        axisLabel: { color: MUTED, formatter: rankName },
      }),
      series: [
        {
          name: "Rango",
          type: "line",
          step: "end",
          showSymbol: rows.length < 3,
          data: scores,
          itemStyle: { color: WIN },
          lineStyle: { color: WIN, width: 2 },
        },
      ],
    };
  }, [ranks]);

  return <EChart option={option} height={280} label="Evolución de tu rango" />;
}
