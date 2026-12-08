import Link from "next/link";

export default function NotFound() {
  return (
    <div className="wrap page-intro">
      <h1>Página não encontrada</h1>
      <p className="lede">Este caminho não existe na casa.</p>
      <div className="actions" style={{ justifyContent: "center" }}>
        <Link className="btn" href="/">
          Voltar ao início
        </Link>
      </div>
    </div>
  );
}
