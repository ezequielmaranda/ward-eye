/** Winrate por grupo (campeón propio, rival…), con columnas extra opcionales. */
export type WinrateRow = {
  name: string;
  games: number;
  wins: number;
  extra: string[];
};

export function WinrateTable({
  nameHeader,
  extraHeaders,
  rows,
}: {
  nameHeader: string;
  extraHeaders: string[];
  rows: WinrateRow[];
}) {
  return (
    <div className="max-h-96 overflow-auto">
      <table className="w-full text-left text-sm">
        <thead className="sticky top-0 bg-surface text-xs text-muted">
          <tr>
            <th className="py-2 pr-3 font-medium">{nameHeader}</th>
            <th className="py-2 pr-3 text-right font-medium">Partidas</th>
            <th className="py-2 pr-3 font-medium">Winrate</th>
            {extraHeaders.map((h) => (
              <th key={h} className="py-2 pr-3 text-right font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {rows.map((r) => {
            const wr = (r.wins / r.games) * 100;
            return (
              <tr key={r.name} className="border-t border-line/60">
                <td className="py-2 pr-3 font-medium text-fg">{r.name}</td>
                <td className="py-2 pr-3 text-right text-muted">{r.games}</td>
                <td className="py-2 pr-3">
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-14 shrink-0 rounded-full bg-line">
                      <div
                        className={`h-full rounded-full ${wr >= 50 ? "bg-primary" : "bg-danger"}`}
                        style={{ width: `${wr}%` }}
                      />
                    </div>
                    {Math.round(wr)}%
                  </div>
                </td>
                {r.extra.map((v, i) => (
                  <td key={extraHeaders[i]} className="py-2 pr-3 text-right text-muted">
                    {v}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
