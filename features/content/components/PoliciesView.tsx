"use client";

import { useEffect } from "react";
import Link from "next/link";
import { policyNav, policySections } from "@/features/content/policies";
import { useTx } from "@/features/shell/i18n";

export function PoliciesView() {
  const tx = useTx();
  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash) return;
    const target = document.getElementById(hash);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  return (
    <div className="wrap page policies-page">
      <header className="page-intro">
        <p className="kicker">{tx("Atendimento")}</p>
        <h1>{tx("Informações")}</h1>
        <p className="lede">
          {tx("Entregas, trocas, pagamento e o que guardamos da sua conta — com a mesma clareza da seleção.")}
        </p>
      </header>

      <nav className="policies-nav" aria-label={tx("Seções")}>
        {policyNav.map((item) => (
          <a key={item.id} href={`#${item.id}`}>
            {tx(item.title)}
          </a>
        ))}
      </nav>

      <div className="policies-sections">
        {policySections.map((section) => (
          <section className="policy-block" key={section.id} id={section.id}>
            <h2>{tx(section.title)}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph}>{tx(paragraph)}</p>
            ))}
            {section.items?.length ? (
              <ul className="policy-list">
                {section.items.map((item) => (
                  <li key={item}>{tx(item)}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>

      <p className="policies-foot">
        {tx("Ainda com dúvida?")}{" "}
        <Link className="text-link" href="/contact">
          {tx("Fale conosco")}
        </Link>
        .
      </p>
    </div>
  );
}
