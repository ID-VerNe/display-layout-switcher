import { Badge } from "@/components/ui/badge";

const rotationLabels: Record<number, string> = {
  1: "0°",
  2: "90°",
  3: "180°",
  4: "270°",
};

export function RotationBadge({ rotation }: { rotation: number }) {
  return (
    <Badge variant="secondary" className="font-mono">
      ↻ {rotationLabels[rotation] ?? `${rotation}°`}
    </Badge>
  );
}