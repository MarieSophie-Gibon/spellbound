import { AppSelect } from "@/components/ui/AppSelect";
import { cn } from "@/lib/utils";

export const CUSTOM_ITEM_VALUE = "custom";
const CUSTOM_ITEM_LABEL = "Objet personnalisé…";

interface CompendiumItemSelectProps {
  value: string;
  onValueChange: (value: string) => void;
  items: Array<{ id: string | number; nom: string }>;
  disabled?: boolean;
  className?: string;
}

/** Liste « Objet du Compendium » des formulaires d'inventaire (ajout / modification). Natif sur écran tactile (voir AppSelect). */
export function CompendiumItemSelect({ value, onValueChange, items, disabled, className }: CompendiumItemSelectProps) {
  return (
    <AppSelect
      variant="box"
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      placeholder={CUSTOM_ITEM_LABEL}
      className={cn("h-10.5!", className)}
      options={[{ value: CUSTOM_ITEM_VALUE, label: CUSTOM_ITEM_LABEL }, ...items.map((item) => ({ value: item.id.toString(), label: item.nom }))]}
    />
  );
}
