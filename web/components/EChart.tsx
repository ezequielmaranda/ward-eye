"use client";

import { useEffect, useRef } from "react";
import type { EChartsOption } from "echarts";

type EChartsInstance = import("echarts").ECharts;

/**
 * Wrapper liviano sobre Apache ECharts.
 * `echarts` se importa dinámicamente dentro de useEffect, así nunca toca
 * `window` durante el SSR y queda fuera del bundle del servidor.
 */
export default function EChart({
  option,
  className,
  height = 320,
  label,
}: {
  option: EChartsOption;
  className?: string;
  height?: number;
  /** Descripción para lectores de pantalla: el canvas no expone nada. */
  label?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<EChartsInstance | null>(null);

  // La carga de echarts es asíncrona: si la opción cambia antes de que termine,
  // el init tiene que usar la última y no la del primer render.
  const optionRef = useRef(option);
  useEffect(() => {
    optionRef.current = option;
    chartRef.current?.setOption(option, { notMerge: true });
  }, [option]);

  // init + dispose (una sola vez)
  useEffect(() => {
    let disposed = false;
    let observer: ResizeObserver | undefined;

    void import("echarts").then((echarts) => {
      const el = containerRef.current;
      if (disposed || !el) return;
      const chart = echarts.init(el, undefined, { renderer: "canvas" });
      chartRef.current = chart;
      chart.setOption(optionRef.current);
      observer = new ResizeObserver(() => chart.resize());
      observer.observe(el);
    });

    return () => {
      disposed = true;
      observer?.disconnect();
      chartRef.current?.dispose();
      chartRef.current = null;
    };
  }, []);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={label}
      className={className}
      style={{ width: "100%", height }}
    />
  );
}
