import { Progress } from "@/components/ui/progress";

type Props = {
  value: number;
  total: number;
};

export default function ProgressBar({ value, total }: Props) {
  const percent = total === 0 ? 0 : Math.round((value / total) * 100);

  return (
    <Progress
      value={percent}
      className="progress"
      aria-label={`Выполнено ${value} из ${total}`}
      aria-valuetext={`${value} из ${total}`}
    />
  );
}
