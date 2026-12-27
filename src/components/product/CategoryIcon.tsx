import {
  Cpu,
  Gamepad2,
  Gpu,
  HardDrive,
  Headphones,
  Laptop,
  MemoryStick,
  Monitor,
  Mouse,
  PcCase,
  Smartphone,
  Tablet,
  Tv,
  CircuitBoard,
  type LucideIcon,
} from "lucide-react";
import { CATEGORY_LABEL } from "@/lib/categories";
import type { CategoryId } from "@/lib/types";
import { cx } from "@/components/ui";

export const CATEGORY_ICON: Record<CategoryId, LucideIcon> = {
  gpu: Gpu,
  cpu: Cpu,
  ram: MemoryStick,
  ssd: HardDrive,
  mon: Monitor,
  nb: Laptop,
  pc: PcCase,
  cel: Smartphone,
  tab: Tablet,
  con: Gamepad2,
  per: Mouse,
  tv: Tv,
  aud: Headphones,
  out: CircuitBoard,
};

/** Ilustração do produto (sem fotos de terceiros): ícone da categoria sobre fundo técnico grafite. */
export function ProductImage({ category, className, iconClass }: { category: CategoryId; className?: string; iconClass?: string }) {
  const Icon = CATEGORY_ICON[category];
  return (
    <div
      role="img"
      aria-label={`Ilustração: ${CATEGORY_LABEL[category]}`}
      className={cx(
        "relative grid place-items-center overflow-hidden bg-[radial-gradient(80%_70%_at_50%_35%,rgb(139_92_246/0.16),transparent_70%),linear-gradient(180deg,#141418,#0e0e11)]",
        className,
      )}
    >
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(rgb(255 255 255 / 0.05) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255 / 0.05) 1px, transparent 1px)",
          backgroundSize: "20px 20px",
          maskImage: "radial-gradient(circle at 50% 45%, black, transparent 72%)",
        }}
        aria-hidden
      />
      <Icon
        className={cx("relative text-ink/85 transition duration-300 group-hover:scale-105 group-hover:text-white", iconClass ?? "size-12")}
        strokeWidth={1.2}
        aria-hidden
      />
    </div>
  );
}
