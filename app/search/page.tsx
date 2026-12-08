import { Suspense } from "react";
import { SearchResults } from "@/features/search/components/SearchResults";

export const metadata = {
  title: "Busca",
  robots: { index: false, follow: false },
};

export default function SearchPage() {
  return (
    <div className="wrap page">
      <Suspense
        fallback={
          <header className="page-intro">
            <h1>Busca</h1>
          </header>
        }
      >
        <SearchResults />
      </Suspense>
    </div>
  );
}
