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

const HUES: Record<CategoryId, number> = {
  gpu: 262, cpu: 250, ram: 275, ssd: 240, mon: 268, nb: 255, pc: 280,
  cel: 258, tab: 270, con: 285, per: 248, tv: 265, aud: 290, out: 245,
};

/** Ilustração do produto (sem fotos de terceiros): ícone da categoria sobre grade técnica. */
export function ProductImage({ category, className, iconClass }: { category: CategoryId; className?: string; iconClass?: string }) {
  const Icon = CATEGORY_ICON[category];
  const hue = HUES[category];
  return (
    <div
      role="img"
      aria-label={`Ilustração: ${CATEGORY_LABEL[category]}`}
      className={cx("relative grid place-items-center overflow-hidden", className)}
      style={{
        background: `radial-gradient(120% 90% at 30% 0%, hsl(${hue} 70% 32% / 0.85), transparent 60%), linear-gradient(160deg, hsl(${hue} 45% 14%), #0f0f16 70%)`,
      }}
    >
      <div
        className="absolute inset-0 opacity-[0.18]"
        style={{
          backgroundImage:
            "linear-gradient(rgb(255 255 255 / 0.25) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255 / 0.25) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
          maskImage: "radial-gradient(circle at 50% 45%, black, transparent 75%)",
        }}
        aria-hidden
      />
      <Icon className={cx("relative text-white/90 drop-shadow-[0_6px_20px_rgb(139_92_246/0.6)]", iconClass ?? "size-12")} strokeWidth={1.4} aria-hidden />
    </div>
  );
}
