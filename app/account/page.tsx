import { Suspense } from "react";
import { AccountView } from "@/features/account/components/AccountView";
import { LoadingState } from "@/features/shell/components/LoadingState";

export const metadata = { title: "Informações da conta" };

export default function AccountPage() {
  return (
    <div className="wrap page">
      <Suspense fallback={<LoadingState />}>
        <AccountView />
      </Suspense>
    </div>
  );
}
