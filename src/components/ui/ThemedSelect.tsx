import { AppSelect } from "@/components/ui/AppSelect";

interface ThemedSelectProps {
  value: string | null;
  onValueChange: (v: string | null) => void;
  options: string[];
  placeholder?: string;
  allowNull?: boolean;
  labels?: Record<string, string>;
}

/** Variante de {@link AppSelect} pour une liste de chaînes, avec valeur nulle possible. */
export function ThemedSelect({ value, onValueChange, options, placeholder = "-- Sélectionner --", allowNull = false, labels }: ThemedSelectProps) {
  return (
    <AppSelect
      value={value ?? ""}
      onValueChange={(v) => onValueChange(v === "" ? null : v)}
      placeholder={placeholder}
      options={[...(allowNull ? [{ value: "", label: "—", muted: true }] : []), ...options.map((o) => ({ value: o, label: labels?.[o] ?? o }))]}
    />
  );
}
