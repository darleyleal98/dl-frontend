import { AccountView } from "@/features/account/components/AccountView";

export const metadata = { title: "Conta" };

export default function AccountPage() {
  return (
    <div className="wrap page">
      <AccountView />
    </div>
  );
}
