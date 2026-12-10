import type { ReactNode } from "react";

function Svg({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      {children}
    </svg>
  );
}

export function IconSun() {
  return (
    <Svg>
      <circle cx="12" cy="12" r="3.1" />
      <path d="M12 3.2v1.7M12 19.1v1.7M3.2 12h1.7M19.1 12h1.7M5.7 5.7l1.2 1.2M17.1 17.1l1.2 1.2M18.3 5.7l-1.2 1.2M6.9 17.1l-1.2 1.2" />
    </Svg>
  );
}

export function IconMoon() {
  return (
    <Svg>
      <path d="M16.2 3.6A7.6 7.6 0 1 0 20.4 16 6.1 6.1 0 0 1 16.2 3.6z" />
    </Svg>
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

export function IconHeart({ filled = false }: { filled?: boolean }) {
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

export function IconArrow({ direction = "right" }: { direction?: "left" | "right" }) {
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

export function IconMail() {
  return (
    <Svg>
      <rect x="3.8" y="6.7" width="16.4" height="10.6" />
      <path d="M3.8 6.7 12 13 20.2 6.7" />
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

export function IconChevron({ open = false }: { open?: boolean }) {
  return <Svg>{open ? <path d="M7.5 13.5 12 9l4.5 4.5" /> : <path d="M7.5 10.5 12 15l4.5-4.5" />}</Svg>;
}

export function IconMenu({ open = false }: { open?: boolean }) {
  return (
    <Svg>
      {open ? <path d="M6 6 L18 18 M18 6 L6 18" /> : <path d="M4 8h16 M4 16h16" />}
    </Svg>
  );
}

export function IconGoogle() {
  return (
    <Svg>
      <path d="M15.6 12H11.4" />
      <path d="M15.6 12c0 2.4-1.9 4.2-4.2 4.2S7.2 14.4 7.2 12 9.1 7.8 11.4 7.8c1.2 0 2.2.5 3 1.3" />
    </Svg>
  );
}

export function IconApple() {
  return (
    <Svg className="is-mark">
      <path d="M15.6 7.4c-.7.8-1.6 1.3-2.5 1.2.1-1 .5-1.9 1.2-2.5.8-.7 1.8-1.2 2.6-1.2-.1 1.1-.6 2-1.3 2.5z" />
      <path d="M16.4 9.2c-1.4-.1-2.6.8-3.3.8s-1.7-.8-2.9-.8c-1.5 0-2.9.9-3.6 2.2-1.6 2.7-.4 6.7 1.1 8.9.7 1.1 1.6 2.3 2.7 2.2 1.1 0 1.5-.7 2.8-.7s1.6.7 2.8.7 1.9-1.1 2.6-2.2c.9-1.3 1.2-2.5 1.2-2.6-1.5-.6-2.5-2.1-2.5-3.7 0-1.4.7-2.6 1.8-3.3-.7-.9-1.8-1.5-2.7-1.5z" />
    </Svg>
  );
}

export function IconOutlook() {
  return (
    <Svg>
      <rect x="3.5" y="6" width="17" height="12" rx="1.6" />
      <path d="M4 7.4 12 12.4 20 7.4" />
    </Svg>
  );
}

export function IconEye({ off = false }: { off?: boolean }) {
  return (
    <Svg>
      {off ? (
        <>
          <path d="M4.5 5.5 19 18.5" />
          <path d="M9.4 8.8A9 9 0 0 0 4 12c1.6 2.6 4.4 4.6 8 4.6 1.2 0 2.3-.2 3.3-.7" />
          <path d="M14.8 14.4A8.6 8.6 0 0 0 20 12c-.7-1.2-1.7-2.3-3-3.2" />
          <path d="M10.2 11.4a2.2 2.2 0 0 0 2.8 2.6" />
        </>
      ) : (
        <>
          <path d="M2.8 12S6.2 6.8 12 6.8 21.2 12 21.2 12 17.8 17.2 12 17.2 2.8 12 2.8 12z" />
          <circle cx="12" cy="12" r="2.3" />
        </>
      )}
    </Svg>
  );
}
