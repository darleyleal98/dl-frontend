export function Logo({ variant = "horizontal" }) {
  const monogram = (
    <svg className="monogram" viewBox="0 0 2624.04 1572" aria-hidden="true">
      <path
        fill="currentColor"
        d="M 0 1544 L 0 0 L 324 0 C 479.33 0 602 15.33 692 46 C 788.67 76 876.33 127 955 199 C 1114.33 344.33 1194 535.33 1194 772 C 1194 1009.33 1111 1201.33 945 1348 C 861.67 1421.33 774.33 1472.33 683 1501 C 597.67 1529.67 476.67 1544 320 1544 L 0 1544 Z M 233 1325 L 338 1325 C 442.67 1325 529.67 1314 599 1292 C 668.33 1268.67 731 1231.67 787 1181 C 901.67 1076.33 959 940 959 772 C 959 602.67 902.33 465.33 789 360 C 687 266 536.67 219 338 219 L 233 219 L 233 1325 Z M 1699.52 0 L 1699.52 1325 L 2153.52 1325 L 2153.52 1544 L 1466.52 1544 L 1466.52 0 L 1699.52 0 Z"
      />
      <path
        fill="#B58C65"
        d="M 2346.04 1432 C 2346.04 1394.67 2359.71 1362.33 2387.04 1335 C 2414.37 1307.67 2447.04 1294 2485.04 1294 C 2523.04 1294 2555.71 1307.67 2583.04 1335 C 2610.37 1362.33 2624.04 1395 2624.04 1433 C 2624.04 1471.67 2610.37 1504.67 2583.04 1532 C 2556.37 1558.67 2523.71 1572 2485.04 1572 C 2445.71 1572 2412.71 1558.67 2386.04 1532 C 2359.37 1505.33 2346.04 1472 2346.04 1432 Z"
      />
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
