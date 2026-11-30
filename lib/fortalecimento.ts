// Fortalecimento sem impacto (30/11/2026), após a RM de 04/11: reação por estresse nas duas tíbias, tendinopatia patelar,
// Aquiles insercional. Ver docs/laudos-rm-2026-11-04.md e docs/guia-preparacao-recuperacao-2026-11.md.
// Meta: 3x por semana, contando o treino Inferior da academia.
export type ExFort = { id: string; grupo: string; nome: string; sx: string; dica: string; pausa: boolean };

// pausa: entra na versão curta (dias corridos ou antes do treino de Superior)
export const FORTALECIMENTO: ExFort[] = [
  { id: "mob-tornozelo", grupo: "Pé e canela", nome: "Mobilidade do tornozelo, joelho na parede", sx: "2 × 10 cada perna", dica: "Leve o joelho até a parede sem tirar o calcanhar do chão.", pausa: true },
  { id: "pe-curto", grupo: "Pé e canela", nome: "Pé curto (encurtar o arco do pé)", sx: "2 × 10, segure 5 s", dica: "Descalço. Puxe o arco para cima sem dobrar os dedos.", pausa: true },
  { id: "dedao", grupo: "Pé e canela", nome: "Levantar só o dedão", sx: "2 × 10", dica: "Os outros dedos ficam no chão.", pausa: false },
  { id: "tibial-ant", grupo: "Pé e canela", nome: "Tibial anterior com elástico", sx: "2 × 15 cada perna", dica: "Sentado, puxe a ponta do pé na sua direção. Sem elástico: 2 × 20 passos nos calcanhares.", pausa: false },
  { id: "tibial-post", grupo: "Pé e canela", nome: "Tibial posterior com elástico", sx: "2 × 15 cada perna", dica: "Sentado, vire a sola do pé para dentro contra o elástico.", pausa: false },
  { id: "soleo", grupo: "Panturrilha e Aquiles", nome: "Elevação de panturrilha sentado, joelho dobrado (sóleo)", sx: "3 × 20–25", dica: "Halter apoiado na coxa. É o músculo que mais protege a canela.", pausa: true },
  { id: "pant-chao", grupo: "Panturrilha e Aquiles", nome: "Elevação de panturrilha em pé, no chão", sx: "3 × 15", dica: "Sobe em 1 s, desce em 3 s. No chão, nunca abaixo do degrau (Aquiles).", pausa: true },
  { id: "cadeirinha", grupo: "Joelho", nome: "Cadeirinha isométrica na parede", sx: "4–5 × 30–45 s", dica: "Ângulo em que a dor fique em até 3/10.", pausa: true },
  { id: "tke", grupo: "Joelho", nome: "Extensão terminal de joelho com elástico", sx: "3 × 15", dica: "Estique o joelho contra o elástico e segure 1 s.", pausa: false },
  { id: "abducao", grupo: "Quadril", nome: "Abdução de quadril deitado de lado", sx: "2 × 15 cada lado", dica: "Perna de cima um pouco para trás, sem girar o quadril.", pausa: true },
  { id: "prancha-lateral", grupo: "Quadril", nome: "Prancha lateral", sx: "2 × 30 s cada lado", dica: "Apoio no antebraço; pode ser com os joelhos no chão.", pausa: false },
  { id: "ponte", grupo: "Quadril", nome: "Ponte de glúteo unilateral", sx: "3 × 12 cada lado", dica: "Quadril nivelado.", pausa: false },
  { id: "rdl", grupo: "Quadril", nome: "Stiff unilateral (RDL)", sx: "3 × 10 cada perna", dica: "Coluna neutra, quadril para trás. Carga leve.", pausa: false },
];

export const META_FORT_SEMANA = 3;
