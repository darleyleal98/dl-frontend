export function Logo({ variant = "horizontal" }) {
  const monogram = (
    <svg className="monogram" viewBox="0 0 120 70" aria-hidden="true">
      <path
        fill="#3C3028"
        fillRule="evenodd"
        d="M4 5h15.5C46 5 58 17.5 58 35S46 65 19.5 65H4V5zm13.2 11.2h2.2c14.8 0 23.2 8.2 23.2 18.8s-8.4 18.8-23.2 18.8h-2.2V16.2z"
      />
      <path fill="#3C3028" d="M66 5h11.2V54H98v11H66V5z" />
      <circle cx="110.2" cy="57.6" r="6.5" fill="#B58C65" />
    </svg>
  );

  if (variant === "monogram") return monogram;

  if (variant === "principal") {
    return (
      <span className="logo logo-principal">
        {monogram}
        <span className="logo-nome">Darley Leal</span>
      </span>
    );
  }

  return (
    <span className="logo logo-horizontal">
      {monogram}
      <span className="logo-filete" aria-hidden="true" />
      <span className="logo-nome">Darley Leal</span>
    </span>
  );
}
