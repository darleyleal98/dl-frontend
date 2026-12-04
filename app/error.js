"use client";

export default function Error({ reset }) {
  return (
    <div className="wrap page-intro">
      <h1>Algo saiu do lugar.</h1>
      <button className="btn" type="button" onClick={() => reset()}>
        Tentar de novo
      </button>
    </div>
  );
}
