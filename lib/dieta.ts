// Plano alimentar base (para revisar com nutricionista). Pesos do alimento PRONTO, na balança, sem o pote.
// Macros: TACO por 100 g (id da tabela) ou valores fixos do rótulo/estimativa.
import { diaSemana } from "./datas";

export type Macros = { kcal: number; prot: number; carb: number; gord: number };
export type ItemPlano = {
  nome: string;
  g: number; // gramas (ou ml) do alimento pronto
  taco?: number; // id na TACO (valores por 100 g)
  fixo?: Macros; // valores da porção inteira, quando não há TACO
  obs?: string;
  livre?: boolean; // salada: à vontade, não precisa pesar
};
export type RefeicaoId = "pre" | "cafe" | "almoco" | "lanche" | "jantar";
export type RefeicaoPlano = {
  id: RefeicaoId;
  nome: string;
  hora: string;
  registro: string; // nome usado em foods_log.refeicao
  itens: ItemPlano[];
  dica?: string;
  opcional?: boolean;
};

// Cappuccino Power Whey 3 Corações, garrafa de 250 ml (rótulo: 165 kcal, 15 g de proteína)
const CAPPUCCINO: Macros = { kcal: 165, prot: 15, carb: 20, gord: 2.8 };
// Trigo Bakery: estimativas de padaria (sem tabela oficial)
export const TROCAS: Record<string, { nome: string; macros: Macros }> = {
  trigo_cinnamon: { nome: "Cinnamon roll da Trigo", macros: { kcal: 420, prot: 7, carb: 60, gord: 17 } },
  trigo_joelho: { nome: "Joelho da Trigo", macros: { kcal: 320, prot: 12, carb: 36, gord: 14 } },
};
export const TRIGO_POR_SEMANA = 2;

const SALADA: ItemPlano = { nome: "Salada (alface e tomate)", g: 80, taco: 161, livre: true };
const AZEITE: ItemPlano = { nome: "Azeite na salada", g: 5, taco: 260 };

const CAFE: ItemPlano[] = [
  { nome: "Ovos mexidos ou cozidos (3 un.)", g: 150, taco: 488 },
  { nome: "Pão francês (1 un.)", g: 50, taco: 53 },
  { nome: "Banana prata", g: 100, taco: 182 },
];
const LANCHE: ItemPlano[] = [
  { nome: "Cappuccino com whey 3 Corações", g: 250, fixo: CAPPUCCINO, obs: "1 garrafa" },
  { nome: "Maçã", g: 150, taco: 222 },
];
const ACOMP_ALMOCO: ItemPlano[] = [
  { nome: "Arroz", g: 120, taco: 3 },
  { nome: "Feijão", g: 100, taco: 561 },
  { nome: "Farofa", g: 15, taco: 131 },
  SALADA,
  AZEITE,
];
const ACOMP_JANTAR: ItemPlano[] = [
  { nome: "Arroz", g: 100, taco: 3 },
  { nome: "Feijão", g: 80, taco: 561 },
  SALADA,
  AZEITE,
];
const ENSOPADO_FRANGO: ItemPlano[] = [
  { nome: "Frango do ensopado", g: 180, taco: 408 },
  { nome: "Batata do ensopado", g: 120, taco: 91 },
  { nome: "Cenoura do ensopado", g: 60, taco: 109 },
];
const ENSOPADO_PATINHO: ItemPlano[] = [
  { nome: "Patinho do ensopado", g: 160, taco: 377 },
  { nome: "Batata do ensopado", g: 120, taco: 91 },
  { nome: "Cenoura do ensopado", g: 60, taco: 109 },
];
const BIFE: ItemPlano = { nome: "Bife de patinho grelhado", g: 180, taco: 377, obs: "grelhar na hora, 10 min" };
const MOIDA: ItemPlano = { nome: "Carne moída de patinho", g: 150, taco: 377 };

// 0 = domingo … 6 = sábado
export function planoDoDia(iso: string): RefeicaoPlano[] {
  const d = diaSemana(iso);
  const terQui = d === 2 || d === 4;
  const musculacao = d === 1 || d === 3 || d === 5;
  const out: RefeicaoPlano[] = [];

  if (musculacao) out.push({ id: "pre", nome: "Antes do treino", hora: "06:00", registro: "Pré-treino", opcional: true,
    itens: [{ nome: "Banana prata", g: 100, taco: 182 }], dica: "Só se sentir fraqueza no treino." });
  if (d === 0) out.push({ id: "pre", nome: "Antes do tênis", hora: "06:45", registro: "Pré-treino", opcional: true,
    itens: [{ nome: "Banana prata", g: 100, taco: 182 }] });

  out.push({ id: "cafe", nome: "Café da manhã", registro: "Café da manhã", itens: CAFE,
    hora: d === 6 ? "08:30" : d === 0 ? "09:00" : terQui ? "07:00" : "07:30",
    dica: musculacao ? "Café pós-treino." : undefined });

  const almoco = d === 2 || d === 4 ? ENSOPADO_PATINHO : ENSOPADO_FRANGO;
  out.push({ id: "almoco", nome: d === 6 ? "Almoço fora com a Amanda" : d === 0 ? "Almoço" : "Almoço (marmita)", hora: "12:30",
    registro: "Almoço", itens: d === 6 ? [{ nome: "Carne grelhada", g: 180, taco: 377 }, ...ACOMP_ALMOCO.filter((i) => i.nome !== "Farofa")] : [...almoco, ...ACOMP_ALMOCO],
    dica: d === 6 ? "Fora de casa: prato com carne grelhada, arroz, feijão e salada. Tire uma foto." : undefined });

  out.push({ id: "lanche", nome: "Lanche", hora: terQui ? "17:30" : "16:00", registro: "Lanche da tarde", itens: LANCHE,
    dica: terQui ? "Antes de buscar a Amanda e do pilates." : "Dia de Trigo? Troque o lanche, até 2 vezes na semana." });

  const jantarMoida = d === 2 || d === 4 || d === 6;
  out.push({ id: "jantar", nome: "Jantar", hora: terQui ? "20:35" : "20:20", registro: "Jantar",
    itens: [jantarMoida ? MOIDA : BIFE, ...ACOMP_JANTAR] });
  return out;
}

export function macrosItem(i: ItemPlano, taco: Map<number, Macros>): Macros {
  if (i.fixo) return i.fixo;
  const t = i.taco != null ? taco.get(i.taco) : undefined;
  if (!t) return { kcal: 0, prot: 0, carb: 0, gord: 0 };
  const k = i.g / 100;
  return { kcal: Math.round(t.kcal * k), prot: Math.round(t.prot * k * 10) / 10, carb: Math.round(t.carb * k * 10) / 10, gord: Math.round(t.gord * k * 10) / 10 };
}
export function somar(ms: Macros[]): Macros {
  return ms.reduce((a, m) => ({ kcal: a.kcal + m.kcal, prot: a.prot + m.prot, carb: a.carb + m.carb, gord: a.gord + m.gord }), { kcal: 0, prot: 0, carb: 0, gord: 0 });
}

// Cozinha em lote do domingo (pesos CRUS) e lista de compras da semana, só para você
export const LOTE: { nome: string; itens: string[] }[] = [
  { nome: "Ensopado de frango (almoço seg, qua, sex)", itens: ["750 g de peito de frango cru", "450 g de batata", "250 g de cenoura", "1 cebola"] },
  { nome: "Ensopado de patinho (almoço ter, qui)", itens: ["500 g de patinho em cubos cru", "300 g de batata", "150 g de cenoura", "1 cebola"] },
  { nome: "Carne moída (jantar ter, qui, sáb)", itens: ["650 g de patinho moído cru", "1 cebola e 1 tomate"] },
  { nome: "Bifes (jantar seg, qua, sex, dom)", itens: ["4 bifes de patinho, 250 g crus cada", "Temperar e congelar separados"] },
  { nome: "Arroz e feijão da semana", itens: ["500 g de arroz cru (rende uns 1,3 kg)", "400 g de feijão cru (rende uns 1 kg)", "Congelar o feijão em potes de 100 g"] },
];
export const COMPRAS: { grupo: string; itens: string }[] = [
  { grupo: "Carnes e ovos", itens: "750 g de peito de frango, 500 g de patinho em cubos, 650 g de patinho moído, 4 bifes de patinho (1 kg), 2 dúzias de ovos" },
  { grupo: "Lanche", itens: "7 cappuccinos Power Whey 3 Corações, 7 maçãs" },
  { grupo: "Básicos", itens: "arroz, feijão, farofa pronta, 7 pães franceses" },
  { grupo: "Legumes", itens: "750 g de batata, 400 g de cenoura, 4 cebolas, tomate, alface" },
  { grupo: "Frutas", itens: "1 penca de banana prata (10 un.)" },
  { grupo: "Temperos", itens: "alho, cheiro-verde, colorau, azeite" },
];
