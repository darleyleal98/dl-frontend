function Svg({ children }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {children}
    </svg>
  );
}

export function IconSearch() {
  return (
    <Svg>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="M15.2 15.2 L20 20" />
    </Svg>
  );
}

export function IconAccount() {
  return (
    <Svg>
      <circle cx="12" cy="8" r="3.1" />
      <path d="M5.2 19.2c1.4-3 3.8-4.4 6.8-4.4s5.4 1.4 6.8 4.4" />
    </Svg>
  );
}

export function IconHeart({ filled = false }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={filled ? "is-filled" : undefined}>
      <path d="M12 18.6l-1.1-1C6.4 13.6 4 11.4 4 8.7 4 6.5 5.7 4.8 7.9 4.8c1.3 0 2.5.6 3.3 1.6.8-1 2-1.6 3.3-1.6 2.2 0 3.9 1.7 3.9 3.9 0 2.7-2.4 4.9-6.9 8.9L12 18.6z" />
    </svg>
  );
}

export function IconBag() {
  return (
    <Svg>
      <path d="M6.5 8.5h11l-.7 11H7.2l-.7-11z" />
      <path d="M9 8.5V7.2A3 3 0 0 1 12 4.2 3 3 0 0 1 15 7.2v1.3" />
    </Svg>
  );
}

export function IconArrow({ direction = "right" }) {
  return (
    <Svg>
      {direction === "left" ? (
        <path d="M14 6.5 8.5 12l5.5 5.5" />
      ) : (
        <path d="M10 6.5 15.5 12 10 17.5" />
      )}
    </Svg>
  );
}

export function IconInstagram() {
  return (
    <Svg>
      <rect x="4.2" y="4.2" width="15.6" height="15.6" rx="4.4" />
      <circle cx="12" cy="12" r="3.9" />
      <circle cx="16.7" cy="7.3" r="0.85" />
    </Svg>
  );
}

export function IconPinterest() {
  return (
    <Svg>
      <circle cx="12" cy="12" r="7.8" />
      <path d="M10.6 18.3V9.3h2.1a2.9 2.9 0 0 1 0 5.8h-2.1" />
    </Svg>
  );
}

export function IconGrid() {
  return (
    <Svg>
      <path d="M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM13.5 13.5h6v6h-6z" />
    </Svg>
  );
}

export function IconList() {
  return (
    <Svg>
      <path d="M4.5 6h4.5v4.5H4.5zM4.5 13.5h4.5V18H4.5z" />
      <path d="M11.5 8.25h8 M11.5 15.75h8" />
    </Svg>
  );
}

export function IconSort() {
  return (
    <Svg>
      <path d="M4 7.5h16 M4 12h10 M4 16.5h5" />
    </Svg>
  );
}

export function IconChevron({ open = false }) {
  return <Svg>{open ? <path d="M7.5 13.5 12 9l4.5 4.5" /> : <path d="M7.5 10.5 12 15l4.5-4.5" />}</Svg>;
}

export function IconMenu({ open = false }) {
  return (
    <Svg>
      {open ? <path d="M6 6 L18 18 M18 6 L6 18" /> : <path d="M4 8h16 M4 16h16" />}
    </Svg>
  );
}
