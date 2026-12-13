import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { importLegacyStore, pickLegacyCandidate, type LegacyCandidate } from "@/data/legacy";

type Props = {
  userId: string;
  /** Предложение показывается только когда в аккаунте ещё нет привычек. */
  enabled: boolean;
  /** Вызывается после успешного импорта: приложение перечитывает данные с сервера. */
  onImported: () => void;
};

type Status = "offer" | "busy" | "done" | "error";

/**
 * Предлагает перенести локальные привычки в аккаунт. Импорт выполняется только
 * по явному согласию; при любом отказе локальные данные остаются нетронутыми.
 */
export default function ImportLocalData({ userId, enabled, onImported }: Props) {
  const [candidate, setCandidate] = useState<LegacyCandidate | null>(null);
  const [status, setStatus] = useState<Status>("offer");
  const [error, setError] = useState<string | null>(null);
  const [resultCount, setResultCount] = useState<{ habits: number; checkins: number } | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    setCandidate(enabled ? pickLegacyCandidate() : null);
  }, [enabled, userId]);

  if (dismissed) return null;

  // После успешного переноса показываем итог, даже если в аккаунте уже появились привычки.
  if (status === "done") {
    return (
      <Alert className="data-notice" role="status">
        <p className="data-notice__text">
          Перенесено: {resultCount?.habits ?? 0} привычек и {resultCount?.checkins ?? 0} отметок.
          Резервная копия локальных данных осталась в браузере.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="button button--secondary data-notice__close"
          onClick={() => setDismissed(true)}
        >
          Понятно
        </Button>
      </Alert>
    );
  }

  if (!enabled || !candidate) return null;

  async function handleImport() {
    if (!candidate) return;
    setStatus("busy");
    setError(null);
    try {
      const result = await importLegacyStore(userId, candidate);
      setResultCount({ habits: result.habits, checkins: result.checkins });
      setStatus("done");
      onImported();
    } catch (importError) {
      setError(
        importError instanceof Error && importError.message
          ? importError.message
          : "Не удалось перенести данные. Локальные привычки не тронуты.",
      );
      setStatus("error");
    }
  }

  return (
    <Alert className="data-notice" role="status">
      <p className="data-notice__text">
        В этом браузере остались привычки от прошлого входа: {candidate.habits} привычек и{" "}
        {candidate.checkins} отметок. Перенести их в аккаунт? Данные могли быть созданы другим
        человеком — переносите только свои.
      </p>
      {error && (
        <p className="auth__error" role="alert">
          {error}
        </p>
      )}
      <div className="data-notice__actions">
        <Button
          type="button"
          variant="default"
          size="sm"
          className="button button--primary"
          disabled={status === "busy"}
          onClick={() => void handleImport()}
        >
          Перенести в аккаунт
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="button button--secondary data-notice__close"
          disabled={status === "busy"}
          onClick={() => setCandidate(null)}
        >
          Не сейчас
        </Button>
      </div>
    </Alert>
  );
}
