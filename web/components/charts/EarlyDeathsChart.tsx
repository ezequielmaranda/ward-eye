"use client";

import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import type { Game } from "@/lib/types";
import EChart from "../EChart";
import { baseOption, categoryAxis, valueAxis, tooltip, MUTED, WIN, LOSS } from "./theme";

const BUCKETS = ["0", "1", "2", "3", "4 o más"];

/** Winrate según cuántas veces moriste antes del 15. */
export default function EarlyDeathsChart({ games }: { games: Game[] }) {
  const option = useMemo<EChartsOption>(() => {
    const groups = BUCKETS.map((_, i) =>
      games.filter((g) => g.early && Math.min(g.early.early_deaths, BUCKETS.length - 1) === i),
    );
    const wr = groups.map((g) =>
      g.length ? Math.round((g.filter((x) => x.win).length / g.length) * 100) : null,
    );
    return {
      ...baseOption,
      legend: { show: false },
      grid: { left: 16, right: 24, top: 28, bottom: 28, containLabel: true },
      tooltip: {
        ...tooltip("item"),
        formatter: (p: unknown) => {
          const i = (p as { dataIndex: number }).dataIndex;
          const wins = groups[i].filter((g) => g.win).length;
          return `${BUCKETS[i]} muertes antes del 15<br/>Winrate: <b>${wr[i]}%</b> (${wins}V / ${groups[i].length - wins}D)`;
        },
      },
      xAxis: {
        ...categoryAxis("Muertes antes del minuto 15"),
        nameLocation: "middle",
        nameGap: 28,
        data: BUCKETS,
      },
      yAxis: valueAxis(undefined, {
        min: 0,
        max: 100,
        axisLabel: { color: MUTED, formatter: "{value}%" },
      }),
      series: [
        {
          type: "bar",
          barMaxWidth: 48,
          data: wr.map((v) => ({
            value: v,
            itemStyle: { color: (v ?? 0) >= 50 ? WIN : LOSS, borderRadius: [4, 4, 0, 0] },
          })),
          label: {
            show: true,
            position: "top",
            color: MUTED,
            fontSize: 11,
            formatter: (p: { dataIndex: number }) =>
              groups[p.dataIndex].length ? `${wr[p.dataIndex]}% · ${groups[p.dataIndex].length}p` : "",
          },
        },
      ],
    };
  }, [games]);

  return <EChart option={option} label="Winrate según muertes antes del minuto 15" />;
}
