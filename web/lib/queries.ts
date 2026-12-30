import "server-only";
import { championLabel } from "./champions";
import { withRun, type Run } from "./db";
import type { MatchFilter } from "./filters";
import type {
  ChampionOption,
  ChampionStat,
  DashboardData,
  EarlyGame,
  FilteredData,
  Game,
  JungleMatchup,
  MatchDetails,
  MatchPerformance,
  ObjectiveControl,
  PlayerTrend,
  RankContext,
} from "./types";

const MARTS = "lol_marts";

type Scope = { cte: string; params: (string | number)[] };

/**
 * CTE `scope` con los match_id que entran en el filtro. Todas las queries
 * parten de acá, así cada panel cubre exactamente las mismas partidas.
 *
 * El campeón se aplica ANTES que el límite: "50 de Wukong" son las últimas 50
 * jugadas con Wukong, no las de Wukong dentro de las últimas 50.
 *
 * `page` = 1 devuelve la ventana inmediatamente anterior (para comparar).
 */
function buildScope({ champion, limit }: MatchFilter, page = 0): Scope {
  const params: (string | number)[] = [];
  if (champion) params.push(champion);
  if (limit !== null) params.push(limit, limit * page);
  return {
    cte: `with scope as (
      select match_id
      from ${MARTS}.mart_match_performance
      ${champion ? "where champion_name = ?" : ""}
      order by game_start_at desc, match_id desc
      ${limit !== null ? "limit ? offset ?" : ""}
    )`,
    params,
  };
}

/** Mart central, una fila por partida. */
function queryMatches(run: Run, scope: Scope): Promise<MatchPerformance[]> {
  return run<MatchPerformance>(
    `${scope.cte}
    select
      m.match_id,
      game_date::text                       as game_date,
      game_start_at::text                   as game_start_at,
      queue_name,
      champion_name,
      team_position,
      win,
      game_duration_min::double              as game_duration_min,
      kills::int as kills, deaths::int as deaths, assists::int as assists,
      kda_ratio::double                      as kda_ratio,
      total_cs::int                         as total_cs,
      cs_per_min::double                     as cs_per_min,
      vision_score::int                     as vision_score,
      vision_per_min::double                 as vision_per_min,
      damage_per_min::double                 as damage_per_min,
      damage_share::double                   as damage_share,
      kill_participation::double             as kill_participation,
      gold_per_min::double                   as gold_per_min,
      gold_share::double                     as gold_share,
      control_wards_bought::int             as control_wards_bought,
      total_damage_taken::int               as total_damage_taken,
      solo_kills::int                       as solo_kills,
      dragon_kills::int                     as dragon_kills,
      baron_kills::int                      as baron_kills,
      turret_kills::int                     as turret_kills,
      first_blood_kill,
      first_tower_kill
    from scope
    inner join ${MARTS}.mart_match_performance m using (match_id)
    order by m.game_start_at desc, m.match_id desc
  `,
    scope.params,
  );
}

/** Early game por partida. */
function queryEarlyGame(run: Run, scope: Scope): Promise<EarlyGame[]> {
  return run<EarlyGame>(
    `${scope.cte}
    select
      e.match_id,
      e.champion_name,
      e.team_position,
      e.win,
      m.game_date::text                      as game_date,
      e.cs_at_10::double                     as cs_at_10,
      e.gold_at_10::double                   as gold_at_10,
      e.gold_at_15::double                   as gold_at_15,
      e.cs_per_min_at_10::double             as cs_per_min_at_10,
      e.cs_per_min_at_15::double             as cs_per_min_at_15,
      e.early_kills::int                    as early_kills,
      e.early_deaths::int                   as early_deaths,
      e.early_wards::int                    as early_wards
    from scope
    inner join ${MARTS}.mart_match_performance m using (match_id)
    inner join ${MARTS}.mart_early_game e using (match_id)
    order by m.game_start_at desc, m.match_id desc
  `,
    scope.params,
  );
}

/** Duelo contra el jungla rival; solo partidas de jungla. */
function queryJungleMatchup(run: Run, scope: Scope): Promise<JungleMatchup[]> {
  return run<JungleMatchup>(
    `${scope.cte}
    select
      j.match_id,
      j.my_champion,
      j.enemy_champion,
      j.win,
      m.game_date::text                      as game_date,
      j.camp_diff_at_10::int                as camp_diff_at_10,
      j.camp_diff_at_15::int                as camp_diff_at_15,
      j.gold_diff_at_10::int                as gold_diff_at_10,
      j.gold_diff_at_15::int                as gold_diff_at_15,
      j.my_wards::int                       as my_wards,
      j.enemy_jungler_wards::int            as enemy_jungler_wards,
      j.ward_diff::int                      as ward_diff,
      j.deaths_total::int                   as deaths_total,
      j.deaths_solo::int                    as deaths_solo,
      j.deaths_solo_pre15::int              as deaths_solo_pre15,
      j.deaths_solo_vs_jungler::int         as deaths_solo_vs_jungler,
      j.had_early_solo_death
    from scope
    inner join ${MARTS}.mart_match_performance m using (match_id)
    inner join ${MARTS}.mart_jungle_matchup j using (match_id)
    order by m.game_start_at desc, m.match_id desc
  `,
    scope.params,
  );
}

/** Objetivos neutrales por bando. */
function queryObjectives(run: Run, scope: Scope): Promise<ObjectiveControl[]> {
  return run<ObjectiveControl>(
    `${scope.cte}
    select
      o.match_id,
      o.win,
      m.game_date::text                      as game_date,
      o.first_dragon_mine,
      o.first_dragon_min::double            as first_dragon_min,
      o.first_herald_mine,
      o.first_baron_mine,
      o.dragons_mine::int                   as dragons_mine,
      o.dragons_enemy::int                  as dragons_enemy,
      o.grubs_mine::int                     as grubs_mine,
      o.grubs_enemy::int                    as grubs_enemy,
      o.dragon_diff::int                    as dragon_diff,
      o.grub_diff::int                      as grub_diff
    from scope
    inner join ${MARTS}.mart_match_performance m using (match_id)
    inner join ${MARTS}.mart_objective_control o using (match_id)
    order by m.game_start_at desc, m.match_id desc
  `,
    scope.params,
  );
}

/** Contexto de rango. Cobertura parcial: solo partidas ingestadas con snapshot. */
function queryRankContext(run: Run, scope: Scope): Promise<RankContext[]> {
  return run<RankContext>(
    `${scope.cte}
    select
      r.match_id,
      r.win,
      m.game_date::text                      as game_date,
      r.my_champion,
      r.team_position,
      r.my_tier,
      r.my_division,
      r.my_lp::int                          as my_lp,
      r.my_rank_score::int                  as my_rank_score,
      r.opponent_champion,
      r.opponent_tier,
      r.opponent_division,
      r.opponent_lp::int                    as opponent_lp,
      r.opponent_rank_gap::int              as opponent_rank_gap,
      r.opponent_is_smurf_suspect,
      r.ally_avg_score::int                 as ally_avg_score,
      r.enemy_avg_score::int                as enemy_avg_score,
      r.team_rank_gap::int                  as team_rank_gap,
      r.ally_smurf_suspects::int            as ally_smurf_suspects,
      r.enemy_smurf_suspects::int           as enemy_smurf_suspects,
      r.lobby_rank_gap::int                 as lobby_rank_gap,
      r.lobby_difficulty
    from scope
    inner join ${MARTS}.mart_match_performance m using (match_id)
    inner join ${MARTS}.mart_match_rank_context r using (match_id)
    order by m.game_start_at desc, m.match_id desc
  `,
    scope.params,
  );
}

/**
 * Métricas de `challenges`. Si el mart todavía no existe (código actualizado
 * antes de la próxima corrida de dbt) devuelve vacío en vez de tirar abajo el
 * dashboard entero: esas métricas se ven como "sin datos".
 */
async function queryDetails(run: Run, scope: Scope): Promise<MatchDetails[]> {
  try {
    return await run<MatchDetails>(
      `${scope.cte}
      select
        d.match_id,
        d.jungle_cs_before_10min::double          as jungle_cs_before_10min,
        d.enemy_jungle_monster_kills::int         as enemy_jungle_monster_kills,
        d.scuttle_crab_kills::int                 as scuttle_crab_kills,
        d.kills_on_laners_early_jungle_as_jungler::int as kills_on_laners_early,
        d.takedowns_first_x_minutes::int          as early_takedowns,
        d.dragon_takedowns::int                   as dragon_takedowns,
        d.rift_herald_takedowns::int              as herald_takedowns,
        d.baron_takedowns::int                    as baron_takedowns,
        d.damage_taken_on_team_percentage::double as damage_taken_share,
        d.ward_takedowns::int                     as ward_takedowns
      from scope
      inner join ${MARTS}.mart_match_details d using (match_id)
    `,
      scope.params,
    );
  } catch (err) {
    if (err instanceof Error && /mart_match_details does not exist/.test(err.message)) {
      return [];
    }
    throw err;
  }
}

/**
 * Agregado por campeón. Se calcula sobre el filtro y no desde
 * `mart_champion_stats`, que es histórico completo.
 */
function queryChampionStats(run: Run, scope: Scope): Promise<ChampionStat[]> {
  return run<ChampionStat>(
    `${scope.cte}
    select
      champion_name,
      count(*)::int                                   as games_played,
      count(*) filter (where win)::int                as wins,
      count(*) filter (where not win)::int            as losses,
      round(avg(win::int) * 100, 1)::double           as winrate_pct,
      mode(team_position)                             as main_position,
      round(avg(kda_ratio), 2)::double                as avg_kda,
      round(avg(kills), 1)::double                    as avg_kills,
      round(avg(deaths), 1)::double                   as avg_deaths,
      round(avg(assists), 1)::double                  as avg_assists,
      round(avg(cs_per_min), 2)::double               as avg_cs_per_min,
      round(avg(vision_per_min), 2)::double           as avg_vision_per_min,
      round(avg(damage_per_min), 0)::double           as avg_damage_per_min,
      round(avg(gold_per_min), 0)::double             as avg_gold_per_min,
      avg(kill_participation)::double                 as avg_kill_participation
    from scope
    inner join ${MARTS}.mart_match_performance using (match_id)
    group by champion_name
    order by games_played desc, champion_name
  `,
    scope.params,
  );
}

/**
 * Tendencia semanal, de la más vieja a la más nueva. Con límite, la primera
 * semana puede estar incompleta (el corte es por partidas, no por fecha).
 */
function queryTrends(run: Run, scope: Scope): Promise<PlayerTrend[]> {
  return run<PlayerTrend>(
    `${scope.cte}
    select
      date_trunc('week', game_date)::date::text       as week_start,
      count(*)::int                                   as games,
      count(*) filter (where win)::int                as wins,
      round(avg(win::int) * 100, 1)::double           as winrate_pct,
      round(avg(kda_ratio), 2)::double                as avg_kda,
      round(avg(cs_per_min), 2)::double               as avg_cs_per_min,
      round(avg(vision_per_min), 2)::double           as avg_vision_per_min,
      round(avg(damage_per_min), 0)::double           as avg_damage_per_min,
      round(avg(gold_per_min), 0)::double             as avg_gold_per_min
    from scope
    inner join ${MARTS}.mart_match_performance using (match_id)
    group by 1
    order by 1
  `,
    scope.params,
  );
}

/** Todos los campeones jugados, para el filtro. */
async function queryChampionList(run: Run): Promise<ChampionOption[]> {
  const rows = await run<{ id: string; games: number }>(`
    select champion_name as id, count(*)::int as games
    from ${MARTS}.mart_match_performance
    group by 1
    order by 2 desc, 1
  `);
  return rows.map((r) => ({ ...r, label: championLabel(r.id) }));
}

/** Join en memoria de las fuentes por partida. */
function toGames(
  matches: MatchPerformance[],
  earlyGame: EarlyGame[],
  jungleMatchup: JungleMatchup[],
  details: MatchDetails[],
): Game[] {
  const early = new Map(earlyGame.map((r) => [r.match_id, r]));
  const duel = new Map(jungleMatchup.map((r) => [r.match_id, r]));
  const extra = new Map(details.map((r) => [r.match_id, r]));
  return matches.map((m) => ({
    ...m,
    early: early.get(m.match_id) ?? null,
    duel: duel.get(m.match_id) ?? null,
    details: extra.get(m.match_id) ?? null,
  }));
}

/** Las N partidas anteriores a la ventana actual, con el mismo campeón. */
async function queryPreviousGames(run: Run, filter: MatchFilter): Promise<Game[]> {
  if (filter.limit === null) return [];
  const scope = buildScope(filter, 1);
  const [matches, earlyGame, jungleMatchup, details] = await Promise.all([
    queryMatches(run, scope),
    queryEarlyGame(run, scope),
    queryJungleMatchup(run, scope),
    queryDetails(run, scope),
  ]);
  return toGames(matches, earlyGame, jungleMatchup, details);
}

/** Reemplaza los ids de Riot por el nombre visible en las filas ya consultadas. */
function labelChampions(d: FilteredData): FilteredData {
  const named = <T extends { champion_name: string }>(r: T): T => ({
    ...r,
    champion_name: championLabel(r.champion_name),
  });
  return {
    ...d,
    matches: d.matches.map(named),
    champions: d.champions.map(named),
    earlyGame: d.earlyGame.map(named),
    jungleMatchup: d.jungleMatchup.map((r) => ({
      ...r,
      my_champion: championLabel(r.my_champion),
      enemy_champion: championLabel(r.enemy_champion),
    })),
    rankContext: d.rankContext.map((r) => ({
      ...r,
      my_champion: championLabel(r.my_champion),
      opponent_champion: r.opponent_champion && championLabel(r.opponent_champion),
    })),
  };
}

async function queryFiltered(run: Run, filter: MatchFilter): Promise<FilteredData> {
  const scope = buildScope(filter);
  const [
    matches,
    champions,
    earlyGame,
    jungleMatchup,
    objectives,
    trends,
    rankContext,
    details,
  ] = await Promise.all([
    queryMatches(run, scope),
    queryChampionStats(run, scope),
    queryEarlyGame(run, scope),
    queryJungleMatchup(run, scope),
    queryObjectives(run, scope),
    queryTrends(run, scope),
    queryRankContext(run, scope),
    queryDetails(run, scope),
  ]);
  return labelChampions({
    matches,
    champions,
    earlyGame,
    jungleMatchup,
    objectives,
    trends,
    rankContext,
    details,
  });
}

/** Carga todo el dashboard para un filtro; degrada con elegancia si la DB falla. */
export async function getDashboardData(filter: MatchFilter): Promise<DashboardData> {
  try {
    return await withRun(async (run) => {
      const [data, previousGames, championList] = await Promise.all([
        queryFiltered(run, filter),
        queryPreviousGames(run, filter),
        queryChampionList(run),
      ]);
      const { matches, earlyGame, details, ...rest } = data;
      return {
        ...rest,
        games: toGames(matches, earlyGame, rest.jungleMatchup, details),
        previousGames,
        championList,
        error: null,
      };
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Error desconocido consultando la DB";
    return {
      games: [],
      previousGames: [],
      champions: [],
      jungleMatchup: [],
      objectives: [],
      trends: [],
      rankContext: [],
      championList: [],
      error: message,
    };
  }
}

/** Datos para el coaching: las mismas partidas que se ven en el dashboard. */
export async function getCoachingData(
  filter: MatchFilter,
): Promise<FilteredData & { availableGames: number }> {
  return withRun(async (run) => {
    const [data, championList] = await Promise.all([
      queryFiltered(run, filter),
      queryChampionList(run),
    ]);
    const availableGames = championList
      .filter((c) => !filter.champion || c.id === filter.champion)
      .reduce((n, c) => n + c.games, 0);
    return { ...data, availableGames };
  });
}
