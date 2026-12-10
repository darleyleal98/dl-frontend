import { PreferencesView } from "@/features/preferences/components/PreferencesView";

export const metadata = { title: "Preferências" };

export default function PreferencesPage() {
  return (
    <div className="wrap page">
      <PreferencesView />
    </div>
  );
}
