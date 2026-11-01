// Semana padrão (especificação, seção 4) e catálogo de atividades para ajustar um dia.
import { diaSemana } from "./datas";

export type TipoAtividade = "musculacao" | "pilates" | "muaythai" | "corrida" | "fortalecimento" | "descanso";
export type Atividade = { id: string; tipo: TipoAtividade; nome: string; obs?: string };

export const CATALOGO: Record<string, Atividade> = {
  musculacao: { id: "musculacao", tipo: "musculacao", nome: "Musculação", obs: "Próximo treino da fila" },
  pilates: { id: "pilates", tipo: "pilates", nome: "Pilates", obs: "Depois da musculação, ou 2h antes" },
  muaythai: { id: "muaythai", tipo: "muaythai", nome: "Muay thai" },
  corrida_leve: { id: "corrida_leve", tipo: "corrida", nome: "Corrida leve", obs: "6:00/km ou mais lento" },
  fortalecimento: { id: "fortalecimento", tipo: "fortalecimento", nome: "Fortalecimento em casa", obs: "Panturrilha, joelho e base" },
  descanso: { id: "descanso", tipo: "descanso", nome: "Descanso" },
};

// Índice = getDay() (0 = domingo). As corridas vêm do plano da semana quando ele existe.
export const PADRAO: string[][] = [
  ["descanso"],
  ["musculacao", "pilates"],
  ["muaythai", "corrida_leve", "fortalecimento"],
  ["musculacao", "pilates"],
  ["muaythai", "fortalecimento"],
  ["musculacao"],
  ["corrida_leve"],
];

export const NOMES_DIA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
export const CURTO_DIA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

// temCorrida: se o plano da semana existe, ele decide em quais dias há corrida
export function atividadesDoDia(iso: string, ajuste?: string[] | null, temCorrida?: boolean): Atividade[] {
  if (ajuste && ajuste.length) return ajuste.map((id) => CATALOGO[id]).filter(Boolean);
  let ids = PADRAO[diaSemana(iso)];
  if (temCorrida !== undefined) {
    ids = ids.filter((id) => id !== "corrida_leve");
    if (temCorrida) ids = ids[0] === "descanso" ? ["corrida_leve"] : [...ids, "corrida_leve"];
    if (!ids.length) ids = ["descanso"];
  }
  return ids.map((id) => CATALOGO[id]).filter(Boolean);
}
