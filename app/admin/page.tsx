import { AdminView } from "@/features/admin/components/AdminView";

export const metadata = {
  title: "Administração",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <div className="wrap page">
      <AdminView />
    </div>
  );
}
