import { Suspense } from "react";
import { PaymentStatusView } from "@/features/payments/components/PaymentStatusView";
import { LoadingState } from "@/features/shell/components/LoadingState";

export const metadata = { title: "Pagamento", robots: { index: false, follow: false } };

export default function PaymentPage() {
  return (
    <div className="wrap page checkout-page">
      <header className="page-intro">
        <h1>Pagamento</h1>
      </header>
      <Suspense fallback={<LoadingState />}>
        <PaymentStatusView />
      </Suspense>
    </div>
  );
}
