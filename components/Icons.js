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

export function IconMenu({ open = false }) {
  return (
    <Svg>
      {open ? <path d="M6 6 L18 18 M18 6 L6 18" /> : <path d="M4 8h16 M4 16h16" />}
    </Svg>
  );
}
