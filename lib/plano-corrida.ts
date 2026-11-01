"use client";

import { createClient } from "./supabase/client";
import { addDias } from "./datas";
import { gerarSemana } from "./corrida";

export type PerfilCorrida = { retorno_lesao: boolean; retorno_nivel: number; pausa_ate: string | null };
export const PERFIL_PADRAO: PerfilCorrida = { retorno_lesao: true, retorno_nivel: 1, pausa_ate: null };

// Gera a semana no plano se ainda não existir nada nela
export async function garantirSemana(segunda: string) {
  const sb = createClient();
  const { count } = await sb.from("run_plan").select("id", { count: "exact", head: true }).gte("data", segunda).lte("data", addDias(segunda, 6));
  if (count) return;
  const { data: p } = await sb.from("profiles").select("retorno_lesao, retorno_nivel, pausa_ate").maybeSingle();
  const f = p ?? PERFIL_PADRAO;
  const novos = gerarSemana(segunda, f.retorno_lesao, f.retorno_nivel, f.pausa_ate);
  if (novos.length) await sb.from("run_plan").insert(novos);
}

// Refaz as sessões ainda não feitas, de hoje até o fim da semana
export async function refazerSemana(segunda: string, hoje: string, f: PerfilCorrida) {
  const sb = createClient();
  await sb.from("run_plan").delete().gte("data", hoje).lte("data", addDias(segunda, 6)).in("status", ["planejado", "reduzido"]);
  const novos = gerarSemana(segunda, f.retorno_lesao, f.retorno_nivel, f.pausa_ate).filter((n) => n.data >= hoje);
  if (novos.length) await sb.from("run_plan").insert(novos);
}
