"use client";

import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import type { Game } from "@/lib/types";
import EChart from "../EChart";
import { baseOption, valueAxis, tooltip, MUTED, WIN, LOSS } from "./theme";

type Point = {
  value: [number, number];
  champion: string;
  kda: number;
};

function points(matches: Game[], win: boolean): Point[] {
  return matches
    .filter((m) => m.win === win)
    .map((m) => ({
      value: [
        Math.round(m.damage_share * 100),
        Math.round(m.kill_participation * 100),
      ],
      champion: m.champion_name,
      kda: m.kda_ratio,
    }));
}

export default function ImpactScatterChart({
  games,
}: {
  games: Game[];
}) {
  const option = useMemo<EChartsOption>(() => {
    return {
      ...baseOption,
      tooltip: {
        ...tooltip("item"),
        formatter: (p: unknown) => {
          const d = p as { data: Point };
          return `${d.data.champion}<br/>Daño: ${d.data.value[0]}% · KP: ${d.data.value[1]}%<br/>KDA: ${d.data.kda.toFixed(2)}`;
        },
      },
      legend: {
        data: ["Victorias", "Derrotas"],
        textStyle: { color: MUTED },
        top: 8,
      },
      xAxis: valueAxis("Daño del equipo %", { min: 0, nameLocation: "middle", nameGap: 28 }),
      yAxis: valueAxis("Participación en kills %", { min: 0, max: 100 }),
      series: [
        {
          name: "Victorias",
          type: "scatter",
          symbolSize: 13,
          data: points(games, true),
          itemStyle: { color: WIN, opacity: 0.8 },
        },
        {
          name: "Derrotas",
          type: "scatter",
          symbolSize: 13,
          data: points(games, false),
          itemStyle: { color: LOSS, opacity: 0.8 },
        },
      ],
    };
  }, [games]);

  return <EChart option={option} label="Daño del equipo contra participación en kills" />;
}
