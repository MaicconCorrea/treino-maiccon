"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Hoje", ic: "H" },
  { href: "/musculacao", label: "Treino", ic: "M" },
  { href: "/corrida", label: "Corrida", ic: "C" },
  { href: "/dieta", label: "Dieta", ic: "D" },
  { href: "/mais", label: "Mais", ic: "+" },
];
const MAIS = ["/mais", "/fortalecimento","/corpo", "/protocolo", "/atividades", "/strava", "/perfil"];

export default function Tabbar() {
  const path = usePathname();
  const ativo = (href: string) =>
    href === "/" ? path === "/"
      : href === "/mais" ? MAIS.some((p) => path.startsWith(p))
      : href === "/dieta" ? path.startsWith("/dieta") || path.startsWith("/nutricao")
      : path.startsWith(href);
  return (
    <nav className="tabbar" aria-label="Seções">
      <ul>
        {TABS.map((t) => (
          <li key={t.href}>
            <Link href={t.href} aria-current={ativo(t.href) ? "page" : undefined}>
              <i>{t.ic}</i>
              {t.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
