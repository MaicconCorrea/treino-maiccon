import type { NextConfig } from "next";

// NEXT_STANDALONE=1 (só no Dockerfile do servidor KoreCloud): gera .next/standalone com o servidor Node mínimo.
// Na Vercel a variável não existe e nada muda.
const nextConfig: NextConfig = {
  ...(process.env.NEXT_STANDALONE === "1" ? { output: "standalone" as const } : {}),
};

export default nextConfig;
