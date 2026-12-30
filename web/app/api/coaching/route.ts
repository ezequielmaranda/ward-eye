import { NextResponse } from "next/server";
import { generateCoaching } from "@/lib/coach";
import { getCoachingData } from "@/lib/queries";
import type { Provider } from "@/lib/providers";
import { championLabel } from "@/lib/champions";
import { parseChampion, parseLimit } from "@/lib/filters";
import type { CoachMeta, MatchPerformance } from "@/lib/types";

function isProvider(value: unknown): value is Provider {
  return value === "groq" || value === "gemini";
}

// Siempre en runtime: consulta DB + LLM, nunca prerenderizar.
export const dynamic = "force-dynamic";

/** Metadata de contexto para el encabezado del informe / PDF. */
function buildMeta(
  matches: MatchPerformance[],
  champion: string | null,
  availableGames: number,
): CoachMeta {
  const name = process.env.SUMMONER_NAME?.trim();
  const tag = process.env.SUMMONER_TAG?.trim();
  const player = name ? (tag ? `${name}#${tag}` : name) : null;
  const region = process.env.RIOT_REGION?.trim().toUpperCase() || null;

  // rol principal = posición más frecuente
  const counts = new Map<string, number>();
  for (const m of matches) {
    const r = m.team_position || "UNKNOWN";
    counts.set(r, (counts.get(r) ?? 0) + 1);
  }
  let mainRole: string | null = null;
  let bestN = -1;
  for (const [r, n] of counts) {
    if (n > bestN) {
      mainRole = r;
      bestN = n;
    }
  }

  const dates = matches.map((m) => m.game_date).sort();

  return {
    player,
    region,
    mainRole,
    champion,
    totalGames: availableGames,
    analyzedGames: matches.length,
    dateFrom: dates[0] ?? null,
    dateTo: dates[dates.length - 1] ?? null,
    winratePct: matches.length
      ? Math.round((matches.filter((m) => m.win).length / matches.length) * 1000) / 10
      : null,
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const provider: Provider = isProvider(body?.provider) ? body.provider : "groq";
    const filter = {
      champion: parseChampion(body?.champion),
      limit: parseLimit(body?.limit),
    };
    const champion = filter.champion && championLabel(filter.champion);

    const data = await getCoachingData(filter);
    const result = await generateCoaching({ ...data, champion }, provider);
    const meta = buildMeta(data.matches, champion, data.availableGames);
    return NextResponse.json({ ...result, meta });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Error generando el coaching.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
