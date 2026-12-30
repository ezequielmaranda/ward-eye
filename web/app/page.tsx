import { getDashboardData } from "@/lib/queries";
import { championLabel } from "@/lib/champions";
import { filterQuery, parseChampion, parseLimit, type MatchFilter } from "@/lib/filters";
import { getProviderModel } from "@/lib/coach";
import { PROVIDER_IDS, providerName } from "@/lib/providers";
import type { ChampionStat, JungleMatchup, RankContext } from "@/lib/types";
import { Card, Section } from "@/components/Card";
import { CoachingPanel } from "@/components/CoachingPanel";
import { FilterBar } from "@/components/FilterBar";
import { Kpis } from "@/components/Kpis";
import { MatchesTable } from "@/components/MatchesTable";
import { WinLossTable } from "@/components/WinLossTable";
import { WinrateTable, type WinrateRow } from "@/components/WinrateTable";
import EarlyDeathsChart from "@/components/charts/EarlyDeathsChart";
import ImpactScatterChart from "@/components/charts/ImpactScatterChart";
import JungleMatchupChart from "@/components/charts/JungleMatchupChart";
import MetricTimelineChart from "@/components/charts/MetricTimelineChart";
import ObjectivesChart from "@/components/charts/ObjectivesChart";
import RankChart from "@/components/charts/RankChart";
import RollingWinrateChart from "@/components/charts/RollingWinrateChart";
import TrendsChart from "@/components/charts/TrendsChart";

// Consulta DB en cada request; nunca prerenderizar con datos viejos.
export const dynamic = "force-dynamic";

const GRID = "grid grid-cols-1 gap-4 lg:grid-cols-2";

function championRows(champions: ChampionStat[]): WinrateRow[] {
  return champions.map((c) => ({
    name: c.champion_name,
    games: c.games_played,
    wins: c.wins,
    extra: [
      c.avg_kda.toFixed(2),
      c.avg_cs_per_min.toFixed(1),
      String(Math.round(c.avg_damage_per_min)),
      `${Math.round(c.avg_kill_participation * 100)}%`,
    ],
  }));
}

/** Resultado contra cada campeón rival, de los más enfrentados a los menos. */
function rivalRows(matchup: JungleMatchup[]): WinrateRow[] {
  const byRival = new Map<string, JungleMatchup[]>();
  for (const m of matchup) {
    byRival.set(m.enemy_champion, [...(byRival.get(m.enemy_champion) ?? []), m]);
  }
  return [...byRival]
    .map(([name, rows]) => {
      const gold = rows.flatMap((r) => (r.gold_diff_at_15 === null ? [] : [r.gold_diff_at_15]));
      const avg = gold.length ? Math.round(gold.reduce((a, b) => a + b, 0) / gold.length) : null;
      return {
        name,
        games: rows.length,
        wins: rows.filter((r) => r.win).length,
        extra: [avg === null ? "—" : avg > 0 ? `+${avg}` : String(avg)],
      };
    })
    .sort((a, b) => b.games - a.games || a.name.localeCompare(b.name));
}

const DIFFICULTY = [
  ["harder", "Más alta que tu rango"],
  ["even", "Pareja"],
  ["easier", "Más baja que tu rango"],
] as const;

function difficultyRows(ranks: RankContext[]): WinrateRow[] {
  return DIFFICULTY.flatMap(([key, name]) => {
    const rows = ranks.filter((r) => r.lobby_difficulty === key);
    return rows.length
      ? [{ name, games: rows.length, wins: rows.filter((r) => r.win).length, extra: [] }]
      : [];
  });
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const filter: MatchFilter = {
    champion: parseChampion(first(sp.champion)),
    limit: parseLimit(first(sp.n)),
  };

  const data = await getDashboardData(filter);
  const { games } = data;
  const champion = filter.champion && championLabel(filter.champion);
  const ranked = data.rankContext.filter((r) => r.my_rank_score !== null);
  // Remonta los componentes con estado propio al cambiar de filtro.
  const filterKey = filterQuery(filter);

  return (
    <main className="min-h-screen">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <header className="mb-4">
          <h1 className="text-3xl font-bold tracking-tight text-primary">WardEye</h1>
          <p className="mt-1 text-sm text-muted">
            Tus partidas de League of Legends, con coaching automático
          </p>
        </header>

        {data.error && (
          <div className="mb-6 rounded-lg border border-danger/50 bg-danger/10 p-4 text-sm">
            <p className="font-semibold text-danger">No se pudieron cargar los datos.</p>
            <p className="mt-1 text-muted">{data.error}</p>
            <p className="mt-1 text-xs text-muted">
              Si el pipeline está corriendo, esperá a que termine y recargá. Si no,
              verificá que exista <code className="text-primary">warddata.duckdb</code> y,
              si lo moviste, la variable <code className="text-primary">DUCKDB_PATH</code>{" "}
              en <code className="text-primary">web/.env.local</code>.
            </p>
          </div>
        )}

        {data.championList.length > 0 && (
          <FilterBar
            key={filterKey}
            filter={filter}
            champions={data.championList}
            shown={games.length}
            dateFrom={games.at(-1)?.game_date ?? null}
            dateTo={games[0]?.game_date ?? null}
          />
        )}

        {!data.error && games.length === 0 && (
          <div className="surface-card rounded-lg p-4 text-sm text-muted">
            {champion
              ? `No hay partidas registradas con ${champion}. Elegí otro campeón o volvé a "Todos".`
              : "No hay partidas en los marts todavía. Corré el pipeline (dlt + dbt) para poblarlos."}
          </div>
        )}

        {games.length > 0 && (
          <>
            <Kpis games={games} previous={data.previousGames} />

            <Card
              className="mt-6"
              title="Coaching"
              subtitle="Informe generado por un modelo de lenguaje"
            >
              <CoachingPanel
                key={filterKey}
                filter={filter}
                sample={`${games.length} ${games.length === 1 ? "partida" : "partidas"}${champion ? ` con ${champion}` : ""}`}
                providerOptions={PROVIDER_IDS.map((id) => ({
                  id,
                  label: `${providerName(id)} · ${getProviderModel(id)}`,
                }))}
              />
            </Card>

            <Section title="Qué define tus partidas">
              <div className={GRID}>
                <Card
                  title="Victorias vs derrotas"
                  subtitle="Lo que más cambia entre unas y otras. Es asociación, no necesariamente la causa"
                >
                  <WinLossTable games={games} />
                </Card>
                <div>
                  <Card title="Muertes tempranas" subtitle="Winrate según tus muertes antes del 15">
                    <EarlyDeathsChart games={games} />
                  </Card>
                </div>
              </div>
            </Section>

            <Section title="Evolución">
              <Card
                className="mb-4"
                title="Partida por partida"
                subtitle="Elegí una métrica para ver cada partida y su tendencia"
              >
                <MetricTimelineChart games={games} />
              </Card>
              <div className={GRID}>
                <Card title="Forma" subtitle="Winrate móvil; la línea punteada es 50%">
                  <RollingWinrateChart games={games} />
                </Card>
                <Card title="Por semana" subtitle="Promedio semanal y cantidad de partidas (p)">
                  <TrendsChart trends={data.trends} />
                </Card>
              </div>
            </Section>

            <Section title="Mapa y peleas">
              {data.jungleMatchup.length > 0 && (
                <Card
                  className="mb-4"
                  title="Duelo contra el jungla rival"
                  subtitle="Diferencia de CS de jungla al minuto 15; arriba de 0 vas ganando"
                >
                  <JungleMatchupChart matchup={data.jungleMatchup} />
                </Card>
              )}
              <div className={GRID}>
                <Card title="Objetivos" subtitle="Winrate según qué equipo se los llevó">
                  <ObjectivesChart objectives={data.objectives} />
                </Card>
                <Card title="Impacto" subtitle="Tu parte del daño y de las kills del equipo">
                  <ImpactScatterChart games={games} />
                </Card>
              </div>
            </Section>

            <Section title="Campeones">
              <div className={champion ? "" : GRID}>
                {!champion && (
                  <Card title="Con quién jugás">
                    <WinrateTable
                      nameHeader="Campeón"
                      extraHeaders={["KDA", "CS/min", "Daño/min", "KP"]}
                      rows={championRows(data.champions)}
                    />
                  </Card>
                )}
                {data.jungleMatchup.length > 0 && (
                  <Card
                    title="Contra quién jugás"
                    subtitle="Junglas rivales; con pocas partidas el winrate dice poco"
                  >
                    <WinrateTable
                      nameHeader="Rival"
                      extraHeaders={["Oro @15"]}
                      rows={rivalRows(data.jungleMatchup)}
                    />
                  </Card>
                )}
              </div>
            </Section>

            {ranked.length > 0 && (
              <Section title="Rango">
                <div className={GRID}>
                  <Card
                    title="Tu progreso"
                    subtitle={`${ranked.length} de ${games.length} partidas tienen el rango registrado`}
                  >
                    <RankChart ranks={ranked} />
                  </Card>
                  <Card
                    title="Según el nivel de la partida"
                    subtitle="Rango promedio de los otros 9 jugadores contra el tuyo"
                  >
                    <WinrateTable nameHeader="Nivel" extraHeaders={[]} rows={difficultyRows(ranked)} />
                  </Card>
                </div>
              </Section>
            )}

            <Section title="Partidas">
              <Card>
                <MatchesTable key={filterKey} games={games} />
              </Card>
            </Section>
          </>
        )}
      </div>
    </main>
  );
}
