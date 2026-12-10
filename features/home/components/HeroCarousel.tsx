"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { heroSlides } from "@/features/home/slides";
import { IconArrow } from "@/features/shell/components/Icons";
import { Img, useTx } from "@/features/shell/i18n";
import { asset } from "@/shared/asset";

const INTERVAL = 6000;
const SWIPE = 40;

export function HeroCarousel() {
  const tx = useTx();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const start = useRef<number | null>(null);

  useEffect(() => {
    if (paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => {
      setIndex((current) => (current + 1) % heroSlides.length);
    }, INTERVAL);
    return () => clearInterval(timer);
  }, [paused]);

  function go(step: number) {
    setIndex((current) => (current + step + heroSlides.length) % heroSlides.length);
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    start.current = event.clientX;
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    if (start.current == null) return;
    const delta = event.clientX - start.current;
    start.current = null;
    if (Math.abs(delta) > SWIPE) go(delta < 0 ? 1 : -1);
  }

  return (
    <div
      className="hero-carousel"
      role="group"
      aria-roledescription={tx("carrossel")}
      aria-label={tx("Casa e vestuário")}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="hero-stage" onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
        {heroSlides.map((slide, position) => {
          const active = position === index;
          return (
            <Link
              className={`hero-slide${active ? " is-active" : ""}`}
              key={slide.image}
              href={slide.href}
              aria-label={tx("Ver {label}", { label: tx(slide.label) })}
              aria-hidden={!active}
              tabIndex={active ? undefined : -1}
            >
              <Img src={asset(slide.image)} alt={slide.alt} />
            </Link>
          );
        })}
        <button className="hero-nav is-prev" type="button" aria-label={tx("Imagem anterior")} onClick={() => go(-1)}>
          <IconArrow direction="left" />
        </button>
        <button className="hero-nav is-next" type="button" aria-label={tx("Próxima imagem")} onClick={() => go(1)}>
          <IconArrow />
        </button>
      </div>

      <p className="kicker hero-caption" aria-live="polite">
        {tx(heroSlides[index].label)}
      </p>

      <div className="hero-dots">
        {heroSlides.map((slide, position) => (
          <button
            className="hero-dot"
            key={slide.image}
            type="button"
            aria-label={tx("{label}, imagem {index} de {total}", {
              label: tx(slide.label),
              index: position + 1,
              total: heroSlides.length,
            })}
            aria-current={position === index ? "true" : undefined}
            onClick={() => setIndex(position)}
          />
        ))}
      </div>
    </div>
  );
}
