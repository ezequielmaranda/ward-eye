import type { Game } from "./types";

/**
 * Catálogo de métricas por partida: única definición que usan las tarjetas, la
 * tabla de victorias vs derrotas y el gráfico de evolución.
 */
export type Metric = {
  id: string;
  label: string;
  digits: number;
  suffix?: string;
  /** Muestra el signo: es un diferencial contra el rival. */
  signed?: boolean;
  /** Qué dirección es mejor; null si depende del contexto. */
  better: "high" | "low" | null;
  /** null = no aplica a esa partida; se excluye del promedio. */
  get: (g: Game) => number | null;
};

const DEFINITIONS = {
  winrate: { label: "Winrate", digits: 1, suffix: "%", better: "high", get: (g) => (g.win ? 100 : 0) },
  kda: { label: "KDA", digits: 2, better: "high", get: (g) => g.kda_ratio },
  deaths: { label: "Muertes", digits: 1, better: "low", get: (g) => g.deaths },
  earlyDeaths: { label: "Muertes ≤15m", digits: 1, better: "low", get: (g) => g.early?.early_deaths ?? null },
  soloDeaths: { label: "Muertes en duelo", digits: 1, better: "low", get: (g) => g.duel?.deaths_solo ?? null },
  kp: { label: "Participación en kills", digits: 0, suffix: "%", better: "high", get: (g) => g.kill_participation * 100 },
  earlyTakedowns: { label: "Derribos tempranos", digits: 1, better: "high", get: (g) => g.details?.early_takedowns ?? null },
  laneGanks: { label: "Kills tempranas a líneas", digits: 1, better: "high", get: (g) => g.details?.kills_on_laners_early ?? null },
  soloKills: { label: "Kills en solitario", digits: 1, better: "high", get: (g) => g.solo_kills },
  damage: { label: "Daño / min", digits: 0, better: "high", get: (g) => g.damage_per_min },
  damageShare: { label: "Daño del equipo", digits: 0, suffix: "%", better: "high", get: (g) => g.damage_share * 100 },
  tankShare: {
    label: "Daño recibido del equipo", digits: 0, suffix: "%", better: null,
    get: (g) => (g.details?.damage_taken_share != null ? g.details.damage_taken_share * 100 : null),
  },
  cs: { label: "CS / min", digits: 2, better: "high", get: (g) => g.cs_per_min },
  cs10: { label: "CS / min @10", digits: 2, better: "high", get: (g) => g.early?.cs_per_min_at_10 ?? null },
  gold: { label: "Oro / min", digits: 0, better: "high", get: (g) => g.gold_per_min },
  goldDiff15: { label: "Oro vs jungla rival @15", digits: 0, signed: true, better: "high", get: (g) => g.duel?.gold_diff_at_15 ?? null },
  campDiff15: { label: "CS de jungla vs rival @15", digits: 1, signed: true, better: "high", get: (g) => g.duel?.camp_diff_at_15 ?? null },
  jungleCs10: { label: "CS de jungla @10", digits: 1, better: "high", get: (g) => g.duel && (g.details?.jungle_cs_before_10min ?? null) },
  invade: {
    // Por 10 min: el conteo crudo crece solo con la duración de la partida.
    label: "Jungla rival robada / 10 min", digits: 1, better: "high",
    get: (g) =>
      g.duel && g.details?.enemy_jungle_monster_kills != null
        ? (g.details.enemy_jungle_monster_kills / g.game_duration_min) * 10
        : null,
  },
  scuttles: { label: "Escurridizos", digits: 1, better: "high", get: (g) => g.duel && (g.details?.scuttle_crab_kills ?? null) },
  epicTakedowns: {
    label: "Dragones, heraldos y barones", digits: 1, better: "high",
    get: (g) =>
      g.details
        ? (g.details.dragon_takedowns ?? 0) + (g.details.herald_takedowns ?? 0) + (g.details.baron_takedowns ?? 0)
        : null,
  },
  vision: { label: "Visión / min", digits: 2, better: "high", get: (g) => g.vision_per_min },
  controlWards: { label: "Control wards", digits: 1, better: "high", get: (g) => g.control_wards_bought },
  wardTakedowns: { label: "Wards destruidas", digits: 1, better: "high", get: (g) => g.details?.ward_takedowns ?? null },
  wardDiff: { label: "Wards vs jungla rival", digits: 1, signed: true, better: "high", get: (g) => g.duel?.ward_diff ?? null },
} satisfies Record<string, Omit<Metric, "id">>;

export type MetricId = keyof typeof DEFINITIONS;

export const METRICS = Object.fromEntries(
  Object.entries(DEFINITIONS).map(([id, m]) => [id, { id, ...m }]),
) as Record<MetricId, Metric>;

export const METRIC_LIST: Metric[] = Object.values(METRICS);

/** Valores presentes de una métrica (descarta las partidas donde no aplica). */
export function values(games: Game[], metric: Metric): number[] {
  return games.map(metric.get).filter((v): v is number => v !== null && Number.isFinite(v));
}

export function mean(nums: number[]): number | null {
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
}

export function formatMetric(metric: Metric, value: number | null, signed = metric.signed): string {
  if (value === null) return "—";
  const text = value.toFixed(metric.digits);
  const isZero = Number(text) === 0;
  return `${signed && value > 0 && !isZero ? "+" : ""}${isZero ? text.replace("-", "") : text}${metric.suffix ?? ""}`;
}

/** ¿Es buena esta diferencia? null si es cero al redondear o no tiene dirección. */
export function isImprovement(metric: Metric, delta: number): boolean | null {
  if (!metric.better || Number(delta.toFixed(metric.digits)) === 0) return null;
  return metric.better === "high" ? delta > 0 : delta < 0;
}

export type WinLossRow = {
  metric: Metric;
  win: number;
  loss: number;
  /** Diferencia en desvíos estándar (d de Cohen): permite comparar entre métricas. */
  effect: number;
};

/** Con menos partidas de un lado, el promedio es casi una anécdota. */
export const MIN_SIDE_SAMPLE = 5;

function variance(nums: number[], avg: number): number {
  return nums.reduce((a, n) => a + (n - avg) ** 2, 0) / (nums.length - 1);
}

/** Qué separa victorias de derrotas, de mayor a menor diferencia. */
export function winLossRows(games: Game[]): WinLossRow[] {
  const won = games.filter((g) => g.win);
  const lost = games.filter((g) => !g.win);
  const rows: WinLossRow[] = [];
  for (const metric of METRIC_LIST) {
    if (metric.id === "winrate") continue;
    const w = values(won, metric);
    const l = values(lost, metric);
    if (w.length < MIN_SIDE_SAMPLE || l.length < MIN_SIDE_SAMPLE) continue;
    const win = mean(w)!;
    const loss = mean(l)!;
    const pooled = Math.sqrt(
      ((w.length - 1) * variance(w, win) + (l.length - 1) * variance(l, loss)) /
        (w.length + l.length - 2),
    );
    if (pooled > 0) rows.push({ metric, win, loss, effect: (win - loss) / pooled });
  }
  return rows.sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect));
}

/** Media móvil; null hasta juntar `size` valores presentes. */
export function movingAverage(series: (number | null)[], size: number): (number | null)[] {
  const recent: number[] = [];
  return series.map((v) => {
    if (v === null) return null;
    recent.push(v);
    if (recent.length > size) recent.shift();
    return recent.length === size ? mean(recent) : null;
  });
}

/** Ventana de la media móvil según cuántas partidas haya en pantalla. */
export function movingWindow(games: number): number {
  return games >= 100 ? 20 : games >= 30 ? 10 : 5;
}
