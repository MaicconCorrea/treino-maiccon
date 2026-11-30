"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { addDias, fmtCurta, hojeISO, inicioSemana } from "@/lib/datas";
import { FORTALECIMENTO, META_FORT_SEMANA } from "@/lib/fortalecimento";
import { ALERTAS_MEDICO } from "@/lib/corrida";
import { ytUrl } from "@/lib/treinos";

type Sess = { id: string; data: string; tipo: string; plano_dia: string | null; nome: string | null };
const CHAVE = "fortalecimento-hoje";

export default function Fortalecimento() {
  const hoje = hojeISO();
  const seg = inicioSemana(hoje);
  const [sessoes, setSessoes] = useState<Sess[]>([]);
  const [leve, setLeve] = useState(false);
  const [feitos, setFeitos] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  // Marcações do dia ficam no aparelho até registrar a sessão
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(CHAVE) || "null") as { data: string; feitos: string[] } | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (s?.data === hoje) setFeitos(s.feitos);
    } catch {}
  }, [hoje]);

  // Conta na semana: sessões em casa + treino Inferior da academia
  const [versao, setVersao] = useState(0);
  useEffect(() => {
    const fim = addDias(seg, 6);
    createClient().from("workout_sessions").select("id, data, tipo, plano_dia, nome")
      .gte("data", seg).lte("data", fim)
      .or("tipo.eq.fortalecimento,and(tipo.eq.musculacao,plano_dia.eq.L)")
      .then(({ data }) => setSessoes((data || []) as Sess[]));
  }, [seg, versao]);
  const carregar = () => setVersao((v) => v + 1);

  const lista = FORTALECIMENTO.filter((e) => !leve || e.pausa);
  const marcar = (id: string) => {
    const n = feitos.includes(id) ? feitos.filter((x) => x !== id) : [...feitos, id];
    setFeitos(n);
    try { localStorage.setItem(CHAVE, JSON.stringify({ data: hoje, feitos: n })); } catch {}
  };

  async function registrar() {
    await createClient().from("workout_sessions").insert({
      data: hoje, tipo: "fortalecimento", fonte: "manual", plano_dia: leve ? "leve" : null,
      nome: `Fortalecimento ${leve ? "curto" : "completo"} (${feitos.length} exercícios)`,
    });
    try { localStorage.removeItem(CHAVE); } catch {}
    setFeitos([]);
    setMsg("Sessão registrada.");
    carregar();
  }

  const feitasSemana = sessoes.length;

  return (
    <main className="wrap">
      <header>
        <h1>Fortalecimento</h1>
        <p className="sub">Fase sem impacto: pé, canela, panturrilha, joelho e quadril. Meta de {META_FORT_SEMANA}x por semana, contando o treino Inferior da academia.</p>
      </header>

      <section className="alert">
        <b>Reação por estresse nas duas tíbias (RM de 04/11).</b> Sem corrida, saltos ou tênis até a liberação do ortopedista. Tudo aqui é sem impacto: dor até 3/10 durante e igual ou melhor na manhã seguinte.
      </section>

      {msg && <p className="msg ok">{msg}</p>}

      <section className="card">
        <div className="between">
          <h2>Esta semana</h2>
          <span className={"chip" + (feitasSemana >= META_FORT_SEMANA ? " ok" : "")}>{feitasSemana} de {META_FORT_SEMANA}</span>
        </div>
        <div className={"bar"}><i style={{ width: Math.min(100, (feitasSemana / META_FORT_SEMANA) * 100) + "%" }} /></div>
        {sessoes.length > 0 && (
          <p className="small muted" style={{ margin: 0 }}>{sessoes.map((s) => `${fmtCurta(s.data)} ${s.tipo === "musculacao" ? "Inferior" : "casa"}`).join(" · ")}</p>
        )}
      </section>

      <section className="card">
        <div className="seg" role="group" aria-label="Versão">
          <button aria-pressed={!leve} onClick={() => setLeve(false)}>Completa<small>{FORTALECIMENTO.length} exercícios · ~35 min</small></button>
          <button aria-pressed={leve} onClick={() => setLeve(true)}>Curta<small>{FORTALECIMENTO.filter((e) => e.pausa).length} exercícios · ~20 min</small></button>
        </div>
        {leve && <p className="note" style={{ margin: 0 }}>Versão curta: dá para fazer antes do treino de Superior, depois de 5 min de bike leve.</p>}
        {lista.map((e, i) => {
          const titulo = i === 0 || lista[i - 1].grupo !== e.grupo ? e.grupo : null;
          const ok = feitos.includes(e.id);
          return (
            <div key={e.id} style={{ display: "contents" }}>
              {titulo && <div className="label">{titulo}</div>}
              <div className={"act" + (ok ? " done" : "")}>
                <div style={{ minWidth: 0 }}>
                  <b>{e.nome}</b>
                  <span style={{ display: "block" }}>{e.sx} · {e.dica}</span>
                  <a className="small" href={ytUrl(e.nome)} target="_blank" rel="noopener">Ver vídeo</a>
                </div>
                <button className={"btn small" + (ok ? "" : " ghost")} onClick={() => marcar(e.id)} aria-pressed={ok}>{ok ? "✓" : "Feito"}</button>
              </div>
            </div>
          );
        })}
        <button className="btn" onClick={registrar} disabled={!feitos.length}>Registrar sessão de hoje</button>
        <p className="small muted" style={{ margin: 0 }}>No fim: rolo ou bolinha na panturrilha e na coxa, 1–2 min.</p>
      </section>

      <section className="alert danger">
        <b>Procure médico imediatamente se tiver:</b>
        <ul className="small" style={{ margin: "6px 0 0" }}>{ALERTAS_MEDICO.map((a) => <li key={a}>{a}</li>)}</ul>
      </section>
    </main>
  );
}
