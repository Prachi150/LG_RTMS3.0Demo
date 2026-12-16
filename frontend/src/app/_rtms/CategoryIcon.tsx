import { AirVent, Droplet, Fan, LucideProps, Microwave, Package, Refrigerator, WashingMachine } from "lucide-react";

// One glyph per LG product line; anything new falls back to a plain box.
const ICONS: Record<string, React.ComponentType<LucideProps>> = {
  "Air Conditioner": AirVent,
  Refrigerator,
  "Washing Machine": WashingMachine,
  Microwave,
  "Water Purifier": Droplet,
  "Ceiling Fan": Fan,
};

export default function CategoryIcon({ category, ...props }: { category: string } & LucideProps) {
  const Icon = ICONS[category] ?? Package;
  return <Icon {...props} />;
}
