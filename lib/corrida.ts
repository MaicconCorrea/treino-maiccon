// Plano de corrida: zonas, paces e geração da semana (normal ou retorno de lesão)
// Retorno segue o ajuste de 01/11/2026 (docs/ajuste-perna-direita-2026-11.md).
import { addDias, isoToDate } from "./datas";

// Zonas de pace do Strava em m/s (especificação, seção 3.3)
export const ZONAS_PACE: Record<string, [number, number]> = {
  Z1: [0, 2.551],
  Z2: [2.551, 2.963],
  Z3: [2.963, 3.301],
  Z4: [3.301, 3.526],
  Z5: [3.526, 3.751],
};
export const ZONAS_FC = "Z1 <125 · Z2 125–154 · Z3 155–169 · Z4 170–184 · Z5 ≥185";

const segKm = (ms: number) => 1000 / ms;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

// Faixa de pace por km de uma zona. Z1 não tem limite inferior: usa "mais lento que".
export function paceZona(z: keyof typeof ZONAS_PACE | string): string {
  const [lo, hi] = ZONAS_PACE[z];
  if (!lo) return `acima de ${mmss(segKm(hi))}/km`;
  return `${mmss(segKm(hi))}–${mmss(segKm(lo))}/km`;
}

// Ritmo leve do retorno: 6:00/km ou mais lento (ritmo de conversa)
export function paceLeve(): string {
  return "6:00/km ou mais lento";
}

export const PROVA = { nome: "30 km Hoka", data: "2026-11-08", incerta: true };

export type SessaoPlano = { data: string; tipo: string; distancia_km: number; pace_alvo: string; descricao: string };

export const NIVEIS_RETORNO = 8;

// Volume semanal do nível: começa em 9 km (2 × 4,5) e cresce +1 km por semana, nunca mais que +10%
export function volumeNivel(nivel: number): number {
  let v = 9;
  // Arredonda para baixo para nunca passar dos 10%
  for (let i = 1; i < nivel; i++) v = Math.floor((v + Math.min(1, v * 0.1)) * 10 + 1e-9) / 10;
  return v;
}
// Até 12 km por semana: 2 corridas; acima: 3 corridas curtas
export function corridasNivel(nivel: number): number[] {
  const v = volumeNivel(nivel), n = v < 12 ? 2 : 3;
  const cada = Math.round((v / n) * 10) / 10;
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? Math.round((v - cada * (n - 1)) * 10) / 10 : cada));
}

const TECNICA = "Passos curtos e rápidos, pé aterrissando embaixo do quadril. Depois: rolo na panturrilha e na coxa, 1–2 min.";

export function gerarSemana(segunda: string, retorno: boolean, nivel: number, pausaAte?: string | null): SessaoPlano[] {
  const ter = addDias(segunda, 1), qui = addDias(segunda, 3), sex = addDias(segunda, 4), sab = addDias(segunda, 5);
  const livre = (d: string) => !pausaAte || d > pausaAte;

  if (retorno) {
    const kms = corridasNivel(Math.min(Math.max(nivel, 1), NIVEIS_RETORNO));
    // Dias preferidos: 2 corridas = ter + sáb; 3 = ter + qui + sáb. Dias de pausa saem.
    const opcoes = kms.length === 2 ? [[ter, sab], [qui, sab], [ter, qui]] : [[ter, qui, sab]];
    const dias = opcoes.find((o) => o.every(livre)) ?? [ter, qui, sab].filter(livre).slice(0, kms.length);
    // Níveis 1 e 2: intervalos de corrida e caminhada (volta após a reação por estresse; Warden et al.)
    const intervalo = nivel <= 1 ? "1 min correndo + 1 min andando, repetir até completar" : nivel === 2 ? "3 min correndo + 1 min andando, repetir até completar" : null;
    return dias.map((data, i) => ({
      data, tipo: "rodagem", distancia_km: kms[i], pace_alvo: paceLeve(),
      descricao: intervalo
        ? `Caminhada + corrida: ${intervalo} a distância. Terreno plano. Se doer, pare e volte uma etapa. ${TECNICA}`
        : `Rodagem leve, ritmo de conversa, terreno plano. ${TECNICA}`,
    }));
  }

  // Semana normal (só depois de 3–4 semanas sem dor): alterna tempo run e intervalado na sexta
  const z2 = paceZona("Z2");
  const semanaNum = Math.floor(isoToDate(segunda).getTime() / (7 * 86400000));
  const sexta: SessaoPlano =
    semanaNum % 2 === 0
      ? { data: sex, tipo: "tempo", distancia_km: 8, pace_alvo: paceZona("Z3"), descricao: "2 km leve + 4 km em Z3 + 2 km leve." }
      : { data: sex, tipo: "intervalado", distancia_km: 7, pace_alvo: paceZona("Z5"), descricao: "2 km leve + 6 × 800 m em Z4–Z5 com 400 m trotando + 1,5 km leve." };
  return [
    { data: ter, tipo: "rodagem", distancia_km: 6, pace_alvo: z2, descricao: "Rodagem leve de manhã, opcional." },
    sexta,
    { data: sab, tipo: "longao", distancia_km: 14, pace_alvo: z2, descricao: "Longão em Z2, ritmo de conversa." },
  ].filter((s) => livre(s.data));
}

export const TIPO_CORRIDA: Record<string, string> = {
  rodagem: "Rodagem", intervalado: "Intervalado", tempo: "Tempo run", longao: "Longão",
};

// Regra das 24h aplicada ao último feedback
export type Feedback = { dor_0a10: number; mancando?: boolean | null; manha?: string | null; local_dor?: string | null };
export function avaliar(f?: Feedback): "parar" | "reduzir" | "ok" | "aguardando" | null {
  if (!f) return null;
  if (f.dor_0a10 > 5 || f.mancando) return "parar";
  if (f.manha === "piorou" || f.dor_0a10 > 3) return "reduzir";
  if (!f.manha) return "aguardando";
  return f.manha === "sumiu" ? "ok" : "reduzir";
}

export const REGRAS_CORRIDA = [
  "Reação por estresse nas duas tíbias (RM 04/11): sem corrida até a liberação do ortopedista. Antes de voltar: andar 30–45 min sem dor, apertar a canela sem dor, 10–15 pulinhos numa perna só sem dor e 25 elevações de panturrilha numa perna só.",
  "Volta em etapas: intervalos de corrida e caminhada (níveis 1 e 2), depois corrida contínua, depois dias seguidos e só no fim velocidade. Se doer, pare, folgue 1 dia e volte uma etapa.",
  "Corridas a 6:00/km ou mais lento (ritmo de conversa). Nada de longão nas primeiras 6–8 semanas.",
  "Progressão de +1 km por semana, no máximo +10% do volume semanal.",
  "2–3 corridas curtas por semana em vez de 1 longa.",
  "90% dos treinos em ritmo leve. Pace 5 só depois de 3–4 semanas sem dor, e com tiros curtos.",
  "Técnica: passos mais curtos e rápidos (cadência de ~155 para 165–170 passos/min, metrônomo ajuda), pé aterrissando embaixo do quadril.",
  "Regra das 24h: dor até 3/10 que some até a manhã seguinte, mantém. Pior no dia seguinte, reduz o próximo treino. Dor acima de 5/10 ou mancando, para.",
  "Na pausa: bike, natação ou corrida na piscina funda e o fortalecimento 3x por semana.",
];

export const ALERTAS_MEDICO = [
  "Panturrilha inchada, quente, vermelha ou dura",
  "Dor que acorda à noite",
  "Não conseguir apoiar o pé direito",
  "Joelho inchado",
  "Dor na canela num ponto que dói ao apertar, ou que aparece andando",
];
