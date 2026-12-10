import Link from "next/link";
import { Tx } from "@/features/shell/i18n";

export default function NotFound() {
  return (
    <div className="wrap page-intro">
      <h1><Tx>Página não encontrada</Tx></h1>
      <p className="lede"><Tx>Este caminho não existe na casa.</Tx></p>
      <div className="actions" style={{ justifyContent: "center" }}>
        <Link className="btn" href="/">
          <Tx>Voltar ao início</Tx>
        </Link>
      </div>
    </div>
  );
}
