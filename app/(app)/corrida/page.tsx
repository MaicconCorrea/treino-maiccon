"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { addDias, diasEntre, fmtCurta, fmtDataCompleta, fmtDuracao, fmtPace, hojeISO, inicioSemana } from "@/lib/datas";
import {
  ALERTAS_MEDICO, NIVEIS_RETORNO, PROVA, REGRAS_CORRIDA, TIPO_CORRIDA, ZONAS_FC, ZONAS_PACE,
  avaliar, corridasNivel, paceLeve, paceZona, volumeNivel,
} from "@/lib/corrida";
import { PERFIL_PADRAO, garantirSemana, refazerSemana, type PerfilCorrida } from "@/lib/plano-corrida";

type Plano = { id: string; data: string; tipo: string; distancia_km: number; pace_alvo: string; descricao: string; status: string };
type Corrida = { id: string; data: string; distancia_m: number | null; duracao_s: number | null; fc_media: number | null; nome: string | null; fonte: string };
type Feedback = { id: string; session_id: string; dor_0a10: number; local_dor: string | null; notas: string | null; created_at: string; mancando: boolean; manha: string | null };

const LOCAIS = ["Panturrilha direita (sóleo/Aquiles)", "Coxa direita, acima do joelho", "Os dois pontos", "Joelho", "Outro lugar"];

export default function Corrida() {
  const hoje = hojeISO();
  const seg = inicioSemana(hoje);
  const [perfil, setPerfil] = useState<PerfilCorrida | null>(null);
  const [plano, setPlano] = useState<Plano[]>([]);
  const [corridas, setCorridas] = useState<Corrida[]>([]);
  const [fb, setFb] = useState<Feedback[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const sb = createClient();
    await garantirSemana(seg);
    const [{ data: p }, { data: rp }, { data: ws }] = await Promise.all([
      sb.from("profiles").select("retorno_lesao, retorno_nivel, pausa_ate").maybeSingle(),
      sb.from("run_plan").select("*").gte("data", seg).lte("data", addDias(seg, 6)).order("data"),
      sb.from("workout_sessions").select("id, data, distancia_m, duracao_s, fc_media, nome, fonte").eq("tipo", "corrida").gte("data", addDias(hoje, -90)).order("data", { ascending: false }),
    ]);
    setPerfil((p as PerfilCorrida) ?? PERFIL_PADRAO);
    setPlano((rp || []) as Plano[]);
    const cs = (ws || []) as Corrida[];
    setCorridas(cs);
    if (cs.length) {
      const { data: f } = await sb.from("run_feedback").select("id, session_id, dor_0a10, local_dor, notas, created_at, mancando, manha").in("session_id", cs.map((c) => c.id));
      setFb((f || []) as Feedback[]);
    } else setFb([]);
  }, [hoje, seg]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { carregar(); }, [carregar]);

  async function salvarPerfil(novo: PerfilCorrida, aviso: string) {
    const sb = createClient();
    const { data: { user } } = await sb.auth.getUser();
    await sb.from("profiles").update(novo).eq("id", user!.id);
    await refazerSemana(seg, hoje, novo);
    setMsg(aviso);
    carregar();
  }

  const fbDe = (id: string) => fb.find((f) => f.session_id === id);
  const corridaDe = (sid: string) => corridas.find((c) => c.id === sid);
  const pendentes = corridas.filter((c) => !fbDe(c.id) && diasEntre(c.data, hoje) <= 14);
  // Pergunta da manhã seguinte: feedback sem resposta de corridas de ontem até 3 dias atrás
  const semManha = fb.filter((f) => !f.manha && !f.mancando && f.dor_0a10 <= 5).filter((f) => {
    const c = corridaDe(f.session_id);
    return c && c.data < hoje && diasEntre(c.data, hoje) <= 3;
  });
  const ultimoFb = [...fb].sort((a, b) => (corridaDe(b.session_id)?.data || "").localeCompare(corridaDe(a.session_id)?.data || "") || b.created_at.localeCompare(a.created_at))[0];
  const estado = avaliar(ultimoFb);
  const proxima = plano.find((p) => p.data > hoje && p.status === "planejado");
  const diasProva = diasEntre(hoje, PROVA.data);
  const corridaNoDia = (d: string) => corridas.find((c) => c.data === d);
  const emPausa = !!perfil?.pausa_ate && perfil.pausa_ate >= hoje;

  // Dias desde a última dor acima de 3 (para liberar tiros curtos depois de 3–4 semanas)
  const ultimaDor = fb.filter((f) => f.dor_0a10 > 3 || f.mancando || f.manha === "piorou").map((f) => corridaDe(f.session_id)?.data || "").sort().pop();
  const diasSemDor = ultimaDor ? diasEntre(ultimaDor, hoje) : null;
  // Sugere subir de nível: 2+ corridas na semana passada, todas ok pela regra das 24h
  const semanaPassada = corridas.filter((c) => c.data >= addDias(seg, -7) && c.data < seg);
  const podeSubir = !!perfil?.retorno_lesao && perfil.retorno_nivel < NIVEIS_RETORNO && semanaPassada.length >= 2
    && semanaPassada.every((c) => avaliar(fbDe(c.id)) === "ok");

  async function reduzirProxima() {
    if (!proxima) return;
    await createClient().from("run_plan").update({
      distancia_km: Math.max(2, Math.round(proxima.distancia_km * 0.7 * 10) / 10),
      pace_alvo: paceLeve(),
      descricao: "Reduzida pela regra das 24h: só leve, terreno plano. Pare se doer. " + proxima.descricao,
      status: "reduzido",
    }).eq("id", proxima.id);
    setMsg("Próxima corrida reduzida.");
    carregar();
  }

  return (
    <main className="wrap">
      <header>
        <h1>Corrida</h1>
        <p className="sub">Pausa de impacto e volta em etapas: intervalos de corrida e caminhada, regra das 24h e fortalecimento.</p>
      </header>

      {msg && <p className="msg ok">{msg}</p>}

      {estado === "parar" && (
        <div className="alert danger">
          <b>Pare de correr.</b> Dor {ultimoFb!.dor_0a10}/10{ultimoFb!.mancando ? " e mancando" : ""} na última corrida. Fale com o fisioterapeuta antes de voltar.
          {!emPausa && (
            <div style={{ marginTop: 10 }}>
              <button className="btn small" onClick={() => salvarPerfil({ ...perfil!, pausa_ate: addDias(hoje, 2) }, "Pausa de 3 dias registrada. Bike e caminhada leve liberadas se não doer.")}>
                Pausar corridas por 3 dias
              </button>
            </div>
          )}
        </div>
      )}
      {estado === "reduzir" && (
        <div className="alert">
          <b>Reduza o próximo treino.</b> {ultimoFb!.manha === "piorou" ? "A dor piorou no dia seguinte." : ultimoFb!.manha === "igual" ? "A dor não sumiu até a manhã seguinte." : `Dor ${ultimoFb!.dor_0a10}/10 na última corrida.`}
          {proxima && (
            <div style={{ marginTop: 10 }}>
              <button className="btn small" onClick={reduzirProxima}>Reduzir a próxima ({fmtCurta(proxima.data)}, {proxima.distancia_km} km)</button>
            </div>
          )}
        </div>
      )}
      {estado === "ok" && <p className="msg ok">Última corrida dentro da regra das 24h: dor até 3 e sumiu na manhã seguinte. Mantém o plano.</p>}

      {emPausa && (
        <div className="alert">
          <b>Pausa sem correr até {fmtDataCompleta(perfil!.pausa_ate!)}.</b> Reação por estresse nas duas tíbias (RM de 04/11): a data vale até o ortopedista confirmar. Liberados: bike, natação, corrida na piscina funda e o fortalecimento.
          <div style={{ marginTop: 10 }}><Link className="btn small" href="/fortalecimento">Abrir fortalecimento</Link></div>
        </div>
      )}

      {pendentes.map((c) => <FeedbackCard key={c.id} c={c} onSaved={carregar} />)}
      {semManha.map((f) => <ManhaCard key={f.id} f={f} c={corridaDe(f.session_id)!} onSaved={carregar} />)}

      <section className="card">
        <div className="between">
          <h2>Plano da semana</h2>
          {perfil?.retorno_lesao && <span className="chip warn">Retorno · nível {perfil.retorno_nivel}</span>}
        </div>
        {!plano.length && <p className="note" style={{ margin: 0 }}>Sem corridas nesta semana (pausa).</p>}
        {plano.map((p) => {
          const feita = corridaNoDia(p.data);
          return (
            <div key={p.id} className={"act" + (feita ? " done" : "")}>
              <div style={{ minWidth: 0 }}>
                <b>{fmtCurta(p.data)} · {TIPO_CORRIDA[p.tipo] || p.tipo} · {String(p.distancia_km).replace(".", ",")} km</b>
                <span style={{ display: "block" }}>{p.pace_alvo}</span>
                <span style={{ display: "block" }}>{p.descricao}</span>
              </div>
              {feita ? <span className="chip ok">✓ {((feita.distancia_m || 0) / 1000).toFixed(1)} km</span>
                : p.status === "reduzido" ? <span className="chip warn">Reduzida</span>
                  : p.data < hoje ? <span className="chip">Não feita</span> : null}
            </div>
          );
        })}
        <Link className="btn ghost" href="/fortalecimento">Fortalecimento (meta 3x por semana)</Link>
      </section>

      <section className="card">
        <h2>Modo retorno</h2>
        <p className="note" style={{ margin: 0 }}>
          Começa com 2 corridas de 4,5 km e cresce +1 km por semana, sem passar de 10%. A partir de 12 km na semana, vira 3 corridas curtas.
        </p>
        <label className="check">
          <input type="checkbox" checked={!!perfil?.retorno_lesao} onChange={(e) => perfil && salvarPerfil({ ...perfil, retorno_lesao: e.target.checked }, "Plano da semana atualizado.")} />
          <span>Modo retorno ativo</span>
        </label>
        {perfil && !perfil.retorno_lesao && (
          <p className="msg err">Fora do modo retorno o plano volta a ter tempo run e intervalado. Só depois de 3–4 semanas sem dor.</p>
        )}
        {perfil?.retorno_lesao && (
          <div className="field">
            <label htmlFor="nivel">Nível</label>
            <select id="nivel" value={perfil.retorno_nivel} onChange={(e) => salvarPerfil({ ...perfil, retorno_nivel: Number(e.target.value) }, "Plano da semana atualizado.")}>
              {Array.from({ length: NIVEIS_RETORNO }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  Nível {n}: {String(volumeNivel(n)).replace(".", ",")} km/semana ({corridasNivel(n).map((k) => String(k).replace(".", ",")).join(" + ")})
                </option>
              ))}
            </select>
          </div>
        )}
        {perfil && (
          <div className="field">
            <label htmlFor="pausa">Pausa sem correr até</label>
            <input id="pausa" type="date" value={perfil.pausa_ate || ""} onChange={(e) => salvarPerfil({ ...perfil, pausa_ate: e.target.value || null }, e.target.value ? "Pausa registrada e plano refeito." : "Pausa removida.")} />
          </div>
        )}
        {podeSubir && (
          <p className="msg ok">A semana passada fechou dentro da regra das 24h. Dá para subir para o nível {perfil!.retorno_nivel + 1} ({String(volumeNivel(perfil!.retorno_nivel + 1)).replace(".", ",")} km).</p>
        )}
        <p className="small muted" style={{ margin: 0 }}>
          {diasSemDor == null ? "Sem registro de dor acima de 3 ainda." : `${diasSemDor} dia(s) desde a última dor acima de 3.`} Pace 5 e tiros curtos só depois de 21–28 dias sem dor.
        </p>
      </section>

      <details className="card" open>
        <summary><h2>Regras</h2></summary>
        <div className="in"><ul className="small">{REGRAS_CORRIDA.map((r) => <li key={r}>{r}</li>)}</ul></div>
      </details>

      <section className="alert danger">
        <b>Procure médico imediatamente se tiver:</b>
        <ul className="small" style={{ margin: "6px 0 0" }}>{ALERTAS_MEDICO.map((a) => <li key={a}>{a}</li>)}</ul>
        <p className="small" style={{ margin: "8px 0 0" }}>Pendente: avaliação com fisioterapeuta esportivo (análise de passada e teste neural).</p>
      </section>

      <section className="card">
        <h2>Corridas recentes</h2>
        {corridas.length ? (
          <div className="hist">
            {corridas.slice(0, 15).map((c) => {
              const f = fbDe(c.id);
              const km = (c.distancia_m || 0) / 1000;
              return (
                <div key={c.id}>
                  <span>{fmtCurta(c.data)} · {km.toFixed(1)} km{f ? ` · dor ${f.dor_0a10}${f.manha ? ` (${f.manha})` : ""}` : ""}</span>
                  <span>{fmtDuracao(c.duracao_s)} · {km ? fmtPace((c.duracao_s || 0) / km) : "–"}{c.fc_media ? ` · FC ${c.fc_media}` : ""}</span>
                </div>
              );
            })}
          </div>
        ) : <p className="note" style={{ margin: 0 }}>Nenhuma corrida ainda. Conecte o Strava em Mais → Strava ou registre abaixo.</p>}
      </section>

      <NovaCorrida onSaved={carregar} />

      <section className="card">
        <div className="between">
          <h2>Próxima prova</h2>
          <span className="chip err">Fora do plano</span>
        </div>
        <div className="t">{PROVA.nome}</div>
        <p className="note" style={{ margin: 0 }}>
          {fmtDataCompleta(PROVA.data)} · {diasProva > 0 ? `faltam ${diasProva} dias` : "já passou"}. O retorno não chega perto de 30 km até lá.
        </p>
      </section>

      <details className="card">
        <summary><h2>Zonas</h2></summary>
        <div className="in">
          <p className="small" style={{ marginTop: 0 }}><b>FC:</b> {ZONAS_FC}</p>
          <table>
            <thead><tr><th>Zona</th><th>Pace</th></tr></thead>
            <tbody>{Object.keys(ZONAS_PACE).map((z) => <tr key={z}><td>{z}</td><td>{paceZona(z)}</td></tr>)}</tbody>
          </table>
          <p className="note">Referências: meia de 20/09 em 1h50min24s (5:14/km); 5 km estimado em 23:54.</p>
        </div>
      </details>
    </main>
  );
}

function FeedbackCard({ c, onSaved }: { c: Corrida; onSaved: () => void }) {
  const [dor, setDor] = useState<number | null>(null);
  const [local, setLocal] = useState(LOCAIS[0]);
  const [mancando, setMancando] = useState(false);
  const [notas, setNotas] = useState("");
  async function salvar() {
    if (dor == null) return;
    await createClient().from("run_feedback").insert({ session_id: c.id, dor_0a10: dor, local_dor: dor > 0 ? local : null, mancando, notas: notas || null });
    onSaved();
  }
  return (
    <section className="card">
      <h2>Como ficou a perna?</h2>
      <p className="note" style={{ margin: 0 }}>Corrida de {fmtCurta(c.data)} · {((c.distancia_m || 0) / 1000).toFixed(1)} km. Dor de 0 a 10:</p>
      <div className="pain">
        {Array.from({ length: 11 }, (_, i) => <button key={i} aria-pressed={dor === i} onClick={() => setDor(i)}>{i}</button>)}
      </div>
      {dor != null && dor > 0 && (
        <div className="field">
          <label htmlFor={"l" + c.id}>Onde</label>
          <select id={"l" + c.id} value={local} onChange={(e) => setLocal(e.target.value)}>{LOCAIS.map((l) => <option key={l}>{l}</option>)}</select>
        </div>
      )}
      <label className="check"><input type="checkbox" checked={mancando} onChange={(e) => setMancando(e.target.checked)} /><span>Estou mancando</span></label>
      {dor != null && (dor > 5 || mancando) && <p className="msg err">Acima de 5 ou mancando: pare de correr e fale com o fisio.</p>}
      {dor != null && dor > 3 && dor <= 5 && !mancando && <p className="msg err">Acima de 3: o app vai sugerir reduzir a próxima corrida.</p>}
      {dor != null && dor <= 3 && !mancando && <p className="note" style={{ margin: 0 }}>Amanhã de manhã o app pergunta se a dor sumiu.</p>}
      <div className="field">
        <label htmlFor={"n" + c.id}>Observação (opcional)</label>
        <input id={"n" + c.id} value={notas} onChange={(e) => setNotas(e.target.value)} />
      </div>
      <button className="btn" disabled={dor == null} onClick={salvar}>Salvar</button>
    </section>
  );
}

function ManhaCard({ f, c, onSaved }: { f: Feedback; c: Corrida; onSaved: () => void }) {
  async function responder(manha: "sumiu" | "igual" | "piorou") {
    await createClient().from("run_feedback").update({ manha }).eq("id", f.id);
    onSaved();
  }
  return (
    <section className="card">
      <h2>E na manhã seguinte?</h2>
      <p className="note" style={{ margin: 0 }}>Corrida de {fmtCurta(c.data)}: dor {f.dor_0a10}/10 logo depois. Como a perna amanheceu?</p>
      <div className="grid3">
        <button className="btn small" onClick={() => responder("sumiu")}>Sumiu</button>
        <button className="btn ghost small" onClick={() => responder("igual")}>Igual</button>
        <button className="btn ghost small" onClick={() => responder("piorou")}>Piorou</button>
      </div>
    </section>
  );
}

function NovaCorrida({ onSaved }: { onSaved: () => void }) {
  const [data, setData] = useState(hojeISO());
  const [km, setKm] = useState("");
  const [min, setMin] = useState("");
  async function salvar() {
    const k = parseFloat(km.replace(",", ".")), m = parseFloat(min.replace(",", "."));
    if (!k || !m) return;
    await createClient().from("workout_sessions").insert({ data, tipo: "corrida", fonte: "manual", nome: "Corrida (manual)", distancia_m: k * 1000, duracao_s: Math.round(m * 60) });
    setKm(""); setMin(""); onSaved();
  }
  return (
    <details className="card">
      <summary><h2>Registrar corrida</h2></summary>
      <div className="in" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <p className="note" style={{ margin: 0 }}>Use quando a corrida não vier pelo Strava.</p>
        <div className="grid3">
          <div className="field"><label htmlFor="cd">Data</label><input id="cd" type="date" value={data} onChange={(e) => setData(e.target.value)} /></div>
          <div className="field"><label htmlFor="ck">Km</label><input id="ck" inputMode="decimal" value={km} onChange={(e) => setKm(e.target.value)} /></div>
          <div className="field"><label htmlFor="cm">Minutos</label><input id="cm" inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value)} /></div>
        </div>
        <button className="btn" onClick={salvar}>Salvar corrida</button>
      </div>
    </details>
  );
}
