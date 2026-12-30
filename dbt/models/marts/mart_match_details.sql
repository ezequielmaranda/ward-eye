-- mart_match_details.sql
-- Una fila por partida del jugador con las métricas de `challenges` que muestra
-- el dashboard: ruta de jungla, objetivos y visión.
--
-- Por qué existe: stg_challenges es una vista que parsea un JSON de ~130 claves
-- para los 10 jugadores de cada partida. La web consulta por request, así que
-- lee este subconjunto ya materializado y solo del jugador.
--
-- NULL = la clave no vino ("no aplica"), no cero.

{{ config(materialized='table') }}

select
    p.match_id,

    -- Jungla
    c.jungle_cs_before_10min,
    c.enemy_jungle_monster_kills,
    c.scuttle_crab_kills,
    c.kills_on_laners_early_jungle_as_jungler,

    -- Peleas y objetivos
    c.takedowns_first_x_minutes,
    c.dragon_takedowns,
    c.rift_herald_takedowns,
    c.baron_takedowns,
    c.damage_taken_on_team_percentage,

    -- Visión
    c.ward_takedowns

from {{ ref('stg_participants') }} p
inner join {{ ref('stg_challenges') }} c using (match_id, puuid)
where p.is_me
