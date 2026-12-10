"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import { fetchPublicHome } from "@/features/admin/api";
import { isLive, type HomeSection } from "@/features/admin/home";
import { HomeBlocks } from "@/features/home/components/HomeBlocks";
import { HomeLetter } from "@/features/home/components/HomeLetter";
import { useLanguage } from "@/features/shell/i18n";

export function PublicHome({ fallback }: { fallback: ReactNode }) {
  const language = useLanguage();
  const [sections, setSections] = useState<HomeSection[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchPublicHome()
      .then((list) => {
        if (!cancelled) setSections(list.filter((item) => isLive(item)));
      })
      .catch(() => {
        if (!cancelled) setSections([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!sections?.length) return fallback;

  return (
    <>
      <Suspense fallback={null}>
        <HomeLetter />
      </Suspense>
      <HomeBlocks sections={sections} language={language} />
    </>
  );
}
