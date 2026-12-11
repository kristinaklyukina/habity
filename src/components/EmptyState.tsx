import { Button } from "@/components/ui/button";

type Props = {
  title: string;
  description: string;
  actionLabel?: string;
  actionVariant?: "primary" | "secondary";
  onAction?: () => void;
};

export default function EmptyState({
  title,
  description,
  actionLabel,
  actionVariant = "primary",
  onAction,
}: Props) {
  return (
    <div className="empty">
      <p className="empty__title">{title}</p>
      <p className="empty__description">{description}</p>
      {actionLabel && onAction && (
        <Button
          type="button"
          className={actionVariant === "secondary" ? "button button--secondary" : "button button--primary"}
          onClick={onAction}
        >
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
