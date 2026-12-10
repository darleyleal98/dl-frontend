import { AppearanceView } from "@/features/preferences/components/AppearanceView";

export const metadata = { title: "Aparência" };

export default function AppearancePage() {
  return (
    <div className="wrap page">
      <AppearanceView />
    </div>
  );
}
