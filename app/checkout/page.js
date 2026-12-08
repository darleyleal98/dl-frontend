import { CheckoutView } from "@/features/checkout/components/CheckoutView";

export const metadata = { title: "Seu pedido", robots: { index: false, follow: false } };

export default function CheckoutPage() {
  return (
    <div className="wrap page checkout-page">
      <header className="page-intro">
        <h1>Seu pedido</h1>
      </header>
      <CheckoutView />
    </div>
  );
}
