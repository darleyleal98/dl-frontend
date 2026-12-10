import { Suspense } from "react";
import { AccountView } from "@/features/account/components/AccountView";

export const metadata = { title: "Informações da conta" };

export default function AccountPage() {
  return (
    <div className="wrap page">
      <Suspense fallback={<p className="loading-state">Carregando</p>}>
        <AccountView />
      </Suspense>
    </div>
  );
}
