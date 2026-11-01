// Fortalecimento da perna direita (ajuste de 01/11/2026). Meta: 3x por semana, contando o treino Inferior.
export type ExFort = { id: string; grupo: string; nome: string; sx: string; dica: string; pausa: boolean };

// pausa: versão leve liberada também nos dias sem corrida
export const FORTALECIMENTO: ExFort[] = [
  { id: "pant-reto", grupo: "Panturrilha", nome: "Elevação de panturrilha, joelho reto", sx: "3 × 15", dica: "Evoluir para unilateral.", pausa: true },
  { id: "pant-dobrado", grupo: "Panturrilha", nome: "Elevação de panturrilha, joelho dobrado (sóleo)", sx: "3 × 15", dica: "Sentado, com o joelho a 90°.", pausa: true },
  { id: "excentrico", grupo: "Panturrilha", nome: "Excêntrico no degrau, perna direita", sx: "3 × 12", dica: "Sobe com as duas, desce só com a direita em 3 s.", pausa: false },
  { id: "cadeirinha", grupo: "Quadríceps e joelho", nome: "Cadeirinha isométrica na parede", sx: "5 × 30–45 s", dica: "Ângulo sem dor no joelho.", pausa: true },
  { id: "tke", grupo: "Quadríceps e joelho", nome: "Extensão terminal de joelho com elástico", sx: "3 × 15", dica: "Estique o joelho contra o elástico e segure 1 s.", pausa: false },
  { id: "bulgaro", grupo: "Quadríceps e joelho", nome: "Afundo búlgaro", sx: "3 × 10 cada perna", dica: "Controle antes de carga.", pausa: false },
  { id: "stepdown", grupo: "Quadríceps e joelho", nome: "Step-down lento", sx: "3 × 10", dica: "Joelho alinhado ao pé.", pausa: false },
  { id: "ponte", grupo: "Base", nome: "Ponte de glúteo unilateral", sx: "3 × 12", dica: "Quadril nivelado.", pausa: false },
  { id: "rdl", grupo: "Base", nome: "Stiff unilateral (RDL)", sx: "3 × 10", dica: "Coluna neutra, quadril para trás.", pausa: false },
];

export const META_FORT_SEMANA = 3;
