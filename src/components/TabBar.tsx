import { Button } from "@/components/ui/button";
import type { TabId } from "../types";

type Props = {
  active: TabId;
  onChange: (tab: TabId) => void;
};

const TABS: { id: TabId; label: string }[] = [
  { id: "today", label: "Сегодня" },
  { id: "habits", label: "Привычки" },
];

export default function TabBar({ active, onChange }: Props) {
  return (
    <nav className="tabbar" aria-label="Разделы приложения">
      {TABS.map((tab) => {
        const isActive = tab.id === active;
        return (
          <Button
            key={tab.id}
            type="button"
            variant="ghost"
            className={isActive ? "tab tab--active" : "tab"}
            aria-current={isActive ? "page" : undefined}
            onClick={() => onChange(tab.id)}
          >
            {tab.label}
          </Button>
        );
      })}
    </nav>
  );
}
