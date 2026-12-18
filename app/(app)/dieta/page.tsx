"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { addDias, diaSemana, diasDaSemana, fmtCurta, fmtLonga, hojeISO } from "@/lib/datas";
import { CURTO_DIA } from "@/lib/semana";
import { carregarTaco } from "@/lib/taco";
import { comprimirImagem, enviar, linkAssinado } from "@/lib/arquivo";
import {
  COMPRAS, LOTE, TROCAS, TRIGO_POR_SEMANA, macrosItem, planoDoDia, somar,
  type Macros, type RefeicaoPlano,
} from "@/lib/dieta";
import type { Meta } from "@/lib/nutricao";
import Sheet from "@/components/sheet";

type Log = { id: string; data: string; refeicao: string; feito: boolean; troca: string | null; foto_path: string | null; registros: string[] };
const r0 = (x: number) => Math.round(x);
const chave = (data: string, ref: string) => `${data}|${ref}`;

// Horário local (São Paulo, UTC-3) de uma refeição em ISO UTC
const quando = (data: string, hora: string) => new Date(`${data}T${hora}:00-03:00`).toISOString();

export default function Dieta() {
  const hoje = hojeISO();
  const [dia, setDia] = useState(hoje);
  const [taco, setTaco] = useState<Map<number, Macros>>(new Map());
  const [logs, setLogs] = useState<Record<string, Log>>({});
  const [fotos, setFotos] = useState<Record<string, string>>({});
  const [meta, setMeta] = useState<Meta | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [trocaDe, setTrocaDe] = useState<RefeicaoPlano | null>(null);
  const [verFoto, setVerFoto] = useState<string | null>(null);
  const semana = useMemo(() => diasDaSemana(dia), [dia]);
  const plano = useMemo(() => planoDoDia(dia), [dia]);

  useEffect(() => {
    carregarTaco().then((l) => setTaco(new Map(l.map((t) => [t.id, { kcal: t.kcal, prot: t.prot, carb: t.carb, gord: t.gord }]))));
  }, []);

  const carregar = useCallback(async () => {
    const sb = createClient();
    const [dl, mt] = await Promise.all([
      sb.from("diet_log").select("id, data, refeicao, feito, troca, foto_path, registros").gte("data", semana[0]).lte("data", semana[6]),
      sb.from("nutrition_targets").select("*").lte("vigencia_inicio", hoje).order("vigencia_inicio", { ascending: false }).limit(1).maybeSingle(),
    ]);
    const m: Record<string, Log> = {};
    for (const l of (dl.data || []) as Log[]) m[chave(l.data, l.refeicao)] = l;
    setLogs(m);
    setMeta(mt.data as Meta | null);
    // Fotos do dia aberto (links válidos por 10 min)
    const f: Record<string, string> = {};
    await Promise.all(Object.values(m).filter((l) => l.data === dia && l.foto_path).map(async (l) => {
      const u = await linkAssinado("fotos", l.foto_path!);
      if (u) f[l.refeicao] = u;
    }));
    setFotos(f);
  }, [semana, dia, hoje]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { carregar(); }, [carregar]);

  const macrosRef = useCallback((r: RefeicaoPlano, troca?: string | null): Macros => {
    if (troca && TROCAS[troca]) return TROCAS[troca].macros;
    return somar(r.itens.map((i) => macrosItem(i, taco)));
  }, [taco]);

  const essenciais = plano.filter((r) => !r.opcional);
  const totalPlano = somar(essenciais.map((r) => macrosRef(r)));
  const feitas = plano.filter((r) => logs[chave(dia, r.id)]?.feito);
  const totalFeito = somar(feitas.map((r) => macrosRef(r, logs[chave(dia, r.id)]?.troca)));
  const feitasEss = essenciais.filter((r) => logs[chave(dia, r.id)]?.feito).length;
  const trigoSemana = Object.values(logs).filter((l) => l.feito && l.troca?.startsWith("trigo")).length;
  const futuro = dia > hoje;
  const agora = new Date().toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
  const proxima = dia === hoje ? plano.find((r) => !r.opcional && !logs[chave(dia, r.id)]?.feito && r.hora >= agora.slice(0, 5)) : undefined;

  // Marca a refeição: grava os itens em foods_log (Hoje e Nutrição passam a contar) e o check em diet_log
  async function marcar(r: RefeicaoPlano, troca: string | null = null, foto_path?: string | null) {
    setBusy(r.id); setErro(null);
    const sb = createClient();
    const atual = logs[chave(dia, r.id)];
    if (atual?.registros?.length) await sb.from("foods_log").delete().in("id", atual.registros);
    const linhas = troca && TROCAS[troca]
      ? [{ descricao: TROCAS[troca].nome, quantidade_g: null, origem: "manual", confianca: "estimativa", ...mac(TROCAS[troca].macros) }]
      : r.itens.map((i) => ({ descricao: i.nome, quantidade_g: i.g, origem: i.taco != null ? "taco" : "manual", confianca: null, ...mac(macrosItem(i, taco)) }));
    const { data: ins, error } = await sb.from("foods_log")
      .insert(linhas.map((l) => ({ ...l, data_hora: quando(dia, r.hora), refeicao: r.registro, foto_path: foto_path ?? atual?.foto_path ?? null })))
      .select("id");
    if (error) { setErro("Não consegui salvar: " + error.message); setBusy(null); return; }
    const { error: e2 } = await sb.from("diet_log").upsert({
      data: dia, refeicao: r.id, feito: true, troca, registros: (ins || []).map((x) => x.id),
      foto_path: foto_path ?? atual?.foto_path ?? null, updated_at: new Date().toISOString(),
    }, { onConflict: "user_id,data,refeicao" });
    if (e2) setErro("Não consegui salvar: " + e2.message);
    setBusy(null);
    carregar();
  }

  async function desmarcar(r: RefeicaoPlano) {
    const atual = logs[chave(dia, r.id)];
    if (!atual) return;
    setBusy(r.id);
    const sb = createClient();
    if (atual.registros?.length) await sb.from("foods_log").delete().in("id", atual.registros);
    await sb.from("diet_log").update({ feito: false, troca: null, registros: [], updated_at: new Date().toISOString() }).eq("id", atual.id);
    setBusy(null);
    carregar();
  }

  // Foto: salva no bucket privado e marca a refeição como feita
  async function foto(r: RefeicaoPlano, f: File | undefined) {
    if (!f) return;
    setBusy(r.id); setErro(null);
    const { blob } = await comprimirImagem(f);
    const path = await enviar("fotos", blob, "jpg");
    if (!path) { setErro("Não consegui enviar a foto."); setBusy(null); return; }
    const atual = logs[chave(dia, r.id)];
    if (atual?.feito) {
      await createClient().from("diet_log").update({ foto_path: path, updated_at: new Date().toISOString() }).eq("id", atual.id);
      setBusy(null); carregar();
    } else {
      await marcar(r, null, path);
    }
  }

  async function usarComoMeta() {
    await createClient().from("nutrition_targets").insert({
      vigencia_inicio: hoje, kcal_dia: Math.round(totalPlano.kcal / 50) * 50, prot_g: r0(totalPlano.prot), carb_g: r0(totalPlano.carb), gord_g: r0(totalPlano.gord),
    });
    carregar();
  }

  const pct = essenciais.length ? feitasEss / essenciais.length : 0;
  const metaDifere = meta && Math.abs(meta.kcal_dia - totalPlano.kcal) > 150 && totalPlano.kcal > 0;

  return (
    <main className="wrap">
      <header>
        <h1>Dieta</h1>
        <p className="sub">O plano do dia, em gramas do alimento pronto. Marque o que comeu ou tire uma foto.</p>
      </header>

      <div className="between">
        <button className="btn ghost small" onClick={() => setDia(addDias(dia, -1))} aria-label="Dia anterior">‹</button>
        <b style={{ textTransform: "capitalize" }}>{dia === hoje ? "Hoje" : fmtLonga(dia)}</b>
        <button className="btn ghost small" onClick={() => setDia(addDias(dia, 1))} aria-label="Próximo dia">›</button>
      </div>

      <section className="card dieta-resumo">
        <div className="anel" style={{ ["--p" as string]: pct }} aria-label={`${feitasEss} de ${essenciais.length} refeições feitas`}>
          <span><b>{feitasEss}</b>/{essenciais.length}</span>
        </div>
        <div className="dieta-nums">
          <div><b>{r0(totalFeito.kcal)}</b><span>de {r0(totalPlano.kcal)} kcal</span></div>
          <div><b>{r0(totalFeito.prot)}</b><span>de {r0(totalPlano.prot)} g proteína</span></div>
          {proxima && <div className="prox">Próxima: <b>{proxima.nome}</b> às {proxima.hora}</div>}
        </div>
      </section>

      {erro && <p className="msg err">{erro}</p>}

      <section className="timeline" aria-label="Refeições do dia">
        {plano.map((r) => {
          const log = logs[chave(dia, r.id)];
          const feito = !!log?.feito;
          const troca = feito && log?.troca ? TROCAS[log.troca] : null;
          const mm = macrosRef(r, log?.troca);
          return (
            <article key={r.id} className={"meal" + (feito ? " done" : "") + (r.opcional ? " opt" : "") + (proxima?.id === r.id ? " next" : "")}>
              <div className="hora">{r.hora}</div>
              <div className="meal-card">
                <div className="meal-hd">
                  <div>
                    <b>{r.nome}</b>
                    {r.opcional && <span className="chip">opcional</span>}
                  </div>
                  <div className="meal-kcal"><b>{r0(mm.kcal)}</b> kcal<br /><span>P {r0(mm.prot)} g</span></div>
                </div>
                {troca ? (
                  <div className="itens"><div className="it"><span>{troca.nome}</span><b>1 un.</b></div></div>
                ) : (
                  <div className="itens">
                    {r.itens.map((i) => (
                      <div className="it" key={i.nome}>
                        <span>{i.nome}{i.obs ? <small> · {i.obs}</small> : null}</span>
                        <b>{i.livre ? "à vontade" : `${i.g} ${i.fixo ? "ml" : "g"}`}</b>
                      </div>
                    ))}
                  </div>
                )}
                {r.dica && !feito && <p className="small muted" style={{ margin: 0 }}>{r.dica}</p>}
                {fotos[r.id] && (
                  <button className="thumb" onClick={() => setVerFoto(fotos[r.id])} aria-label="Ver foto">
                    <img src={fotos[r.id]} alt={`Foto do ${r.nome.toLowerCase()}`} />
                  </button>
                )}
                {!futuro && (
                  <div className="meal-acts">
                    {feito ? (
                      <button className="btn small ok" onClick={() => desmarcar(r)} disabled={busy === r.id}>✓ Feito</button>
                    ) : (
                      <button className="btn small" onClick={() => marcar(r)} disabled={busy === r.id || !taco.size}>{busy === r.id ? "Salvando…" : "Comi"}</button>
                    )}
                    <label className="btn ghost small foto-btn">
                      {log?.foto_path ? "Trocar foto" : "Foto"}
                      <input type="file" accept="image/*" onChange={(e) => foto(r, e.target.files?.[0])} hidden />
                    </label>
                    {r.id === "lanche" && !feito && (
                      <button className="btn ghost small" onClick={() => setTrocaDe(r)}>Trigo</button>
                    )}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </section>

      <section className="card">
        <div className="between">
          <h2>Semana</h2>
          <span className={"chip" + (trigoSemana > TRIGO_POR_SEMANA ? " warn" : "")}>Trigo {trigoSemana} de {TRIGO_POR_SEMANA}</span>
        </div>
        <div className="semana-grid" role="table" aria-label="Refeições feitas na semana">
          <div role="row" className="sg-row">
            <span role="columnheader" />
            {["Café", "Almoço", "Lanche", "Jantar"].map((h) => <span role="columnheader" key={h}>{h}</span>)}
          </div>
          {semana.map((d) => (
            <button role="row" key={d} className={"sg-row" + (d === dia ? " sel" : "")} onClick={() => setDia(d)}>
              <span role="rowheader">{CURTO_DIA[diaSemana(d)]} {fmtCurta(d)}</span>
              {(["cafe", "almoco", "lanche", "jantar"] as const).map((rf) => {
                const l = logs[chave(d, rf)];
                return <span role="cell" key={rf} className={"sq" + (l?.feito ? (l.troca ? " troca" : " ok") : d < hoje ? " falta" : "")} aria-label={l?.feito ? "feito" : "não marcado"} />;
              })}
            </button>
          ))}
        </div>
        <p className="small muted" style={{ margin: 0 }}>Verde: feito. Laranja: trocado pela Trigo. Vermelho: dia passado sem marcar.</p>
      </section>

      <details className="card" open={diaSemana(dia) === 0}>
        <summary><h2>Lote de domingo</h2></summary>
        <div className="in lote">
          <p className="small muted" style={{ margin: 0 }}>Pesos crus. Rende os almoços de segunda a sexta e os jantares. Se a Amanda também comer, dobre os ensopados.</p>
          {LOTE.map((l) => (
            <div key={l.nome} className="lote-bloco">
              <b>{l.nome}</b>
              <ul>{l.itens.map((i) => <li key={i}>{i}</li>)}</ul>
            </div>
          ))}
          <div className="label">Lista de compras</div>
          {COMPRAS.map((c) => <p key={c.grupo} className="small" style={{ margin: 0 }}><b>{c.grupo}:</b> {c.itens}</p>)}
        </div>
      </details>

      <section className="card">
        <p className="small muted" style={{ margin: 0 }}>
          O plano soma cerca de {r0(totalPlano.kcal).toLocaleString("pt-BR")} kcal e {r0(totalPlano.prot)} g de proteína por dia (TACO e rótulos). É uma base para revisar com o nutricionista. A Trigo é estimativa.
        </p>
        {metaDifere && (
          <>
            <p className="small" style={{ margin: 0 }}>A meta do app hoje é {meta!.kcal_dia.toLocaleString("pt-BR")} kcal. A aba Hoje e a Nutrição usam essa meta.</p>
            <button className="btn ghost small" onClick={usarComoMeta}>Usar o plano como meta</button>
          </>
        )}
        <Link className="link" href="/nutricao">Comeu algo fora do plano? Registrar em Nutrição ›</Link>
      </section>

      {trocaDe && (
        <Sheet titulo="Trocar o lanche" onClose={() => setTrocaDe(null)}>
          <p className="small muted" style={{ margin: 0 }}>Conta no lugar do lanche. Combinado: até {TRIGO_POR_SEMANA} vezes na semana. Esta semana: {trigoSemana}.</p>
          {Object.entries(TROCAS).map(([k, t]) => (
            <button key={k} className="btn ghost" onClick={() => { const r = trocaDe; setTrocaDe(null); marcar(r, k); }}>
              {t.nome} · ~{t.macros.kcal} kcal
            </button>
          ))}
        </Sheet>
      )}

      {verFoto && (
        <Sheet titulo="Foto" onClose={() => setVerFoto(null)}>
          <img className="photo" src={verFoto} alt="Foto da refeição" style={{ maxHeight: "60vh", width: "100%" }} />
        </Sheet>
      )}
    </main>
  );
}

function mac(m: Macros) {
  return { kcal: m.kcal, prot_g: m.prot, carb_g: m.carb, gord_g: m.gord };
}
