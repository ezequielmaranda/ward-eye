/** Nombres visibles que no salen de separar el id de Riot por mayúsculas. */
const SPECIAL: Record<string, string> = {
  AurelionSol: "Aurelion Sol",
  Belveth: "Bel'Veth",
  Chogath: "Cho'Gath",
  DrMundo: "Dr. Mundo",
  FiddleSticks: "Fiddlesticks",
  JarvanIV: "Jarvan IV",
  KSante: "K'Sante",
  Kaisa: "Kai'Sa",
  Khazix: "Kha'Zix",
  KogMaw: "Kog'Maw",
  Leblanc: "LeBlanc",
  MonkeyKing: "Wukong",
  Nunu: "Nunu y Willump",
  RekSai: "Rek'Sai",
  Renata: "Renata Glasc",
  Velkoz: "Vel'Koz",
};

/** Nombre del campeón como se ve en el cliente: "MonkeyKing" → "Wukong". */
export function championLabel(id: string): string {
  return SPECIAL[id] ?? id.replace(/([a-z])([A-Z])/g, "$1 $2");
}
