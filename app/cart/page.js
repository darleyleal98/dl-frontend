import { CartView } from "@/features/cart/components/CartView";

export const metadata = { title: "Sacola" };

export default function CartPage() {
  return (
    <div className="wrap page">
      <header className="page-intro">
        <h1>Sacola</h1>
      </header>
      <CartView />
    </div>
  );
}
