import { AccountView } from "@/features/account/components/AccountView";

export const metadata = { title: "Conta" };

export default function AccountPage() {
  return (
    <div className="wrap page">
      <header className="page-intro">
        <h1>Conta</h1>
      </header>
      <AccountView />
    </div>
  );
}
