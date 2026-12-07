import { CheckoutView } from "@/features/checkout/components/CheckoutView";

export const metadata = { title: "Checkout", robots: { index: false, follow: false } };

export default function CheckoutPage() {
  return (
    <div className="wrap page">
      <header className="page-intro">
        <h1>Checkout</h1>
        <p className="lede">Interface demonstrativa. Nenhum pagamento é processado.</p>
      </header>
      <CheckoutView />
    </div>
  );
}
