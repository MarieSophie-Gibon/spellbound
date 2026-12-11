import { useState } from "react";
import { ChevronDownIcon } from "lucide-react";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export interface AppSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
  /** Option secondaire (« Aucun », « — »…), affichée en retrait. */
  muted?: boolean;
}

export interface AppSelectGroup {
  label: string;
  options: AppSelectOption[];
}

interface AppSelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options?: AppSelectOption[];
  /** Options regroupées sous des intitulés (remplace `options`). */
  groups?: AppSelectGroup[];
  placeholder?: string;
  /** line : souligné (formulaires des assistants) ; box : champ encadré. */
  variant?: "line" | "box";
  className?: string;
  disabled?: boolean;
  id?: string;
  "aria-label"?: string;
  autoFocus?: boolean;
}

/** Radix refuse une valeur vide : on la remplace le temps de la sélection. */
const EMPTY = "__vide__";
const toRadix = (v: string) => (v === "" ? EMPTY : v);
const fromRadix = (v: string) => (v === EMPTY ? "" : v);

const isCoarsePointer = () => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;

const VARIANTS = {
  line: "w-full bg-transparent border-0 border-b border-white/25 rounded-none px-0 py-1.5 text-white text-sm hover:border-white/40 focus:border-[#E3CCCD]/70 data-[state=open]:border-[#E3CCCD]/70",
  box: "w-full bg-[#2C255F]/65 border border-white/20 rounded-lg px-2.5 py-2 text-white text-sm hover:border-white/35 focus:border-[#E3CCCD]/60 data-[state=open]:border-[#E3CCCD]/60",
};

const itemClass =
  "py-1.5 pl-2.5 text-[13px] text-white! **:text-white! cursor-pointer hover:bg-[#E3CCCD]/15! focus:bg-[#E3CCCD]/15! data-highlighted:bg-[#E3CCCD]/15! data-[state=checked]:bg-white/10! data-[state=checked]:font-semibold data-disabled:opacity-35";

/**
 * Liste déroulante de l'application : fond violet sombre opaque, texte clair, survol rosé.
 * Sur écran tactile, sélecteur natif en thème sombre (plus fiable sur iOS).
 */
export function AppSelect({ value, onValueChange, options = [], groups, placeholder, variant = "line", className, disabled, id, autoFocus, ...rest }: AppSelectProps) {
  const [native] = useState(isCoarsePointer);
  const triggerClass = cn(VARIANTS[variant], "outline-none transition-colors disabled:opacity-40 disabled:cursor-not-allowed", className);
  const all = groups ? groups.flatMap((g) => g.options) : options;
  const hasValue = all.some((o) => o.value === value);

  if (native) {
    const renderOption = (o: AppSelectOption) => (
      <option key={o.value} value={o.value} disabled={o.disabled}>
        {o.label}
      </option>
    );
    return (
      <div className="relative w-full">
        <select
          id={id}
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          disabled={disabled}
          aria-label={rest["aria-label"]}
          autoFocus={autoFocus}
          // text-base (16px) : en dessous, Safari iOS zoome sur le champ au toucher.
          className={cn(triggerClass, "appearance-none pr-7 text-base")}
          style={{ colorScheme: "dark" }}
        >
          {!hasValue && placeholder && (
            <option value={value} disabled>
              {placeholder}
            </option>
          )}
          {groups
            ? groups.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.options.map(renderOption)}
                </optgroup>
              ))
            : options.map(renderOption)}
        </select>
        <ChevronDownIcon className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 size-4 text-white/50" />
      </div>
    );
  }

  const renderItem = (o: AppSelectOption) => (
    <SelectItem key={o.value} value={toRadix(o.value)} disabled={o.disabled} className={cn(itemClass, o.muted && "text-white/55! **:text-white/55! italic")}>
      {o.label}
    </SelectItem>
  );
  return (
    <Select value={hasValue ? toRadix(value) : undefined} onValueChange={(v) => onValueChange(fromRadix(v))} disabled={disabled}>
      <SelectTrigger id={id} aria-label={rest["aria-label"]} autoFocus={autoFocus} className={cn(triggerClass, "h-auto! focus-visible:ring-0 data-placeholder:text-white/40 [&>svg]:text-white/50")}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent
        position="popper"
        scrollButtons={false}
        className="z-10000 bg-[#221C4D] text-white border border-[#E3CCCD]/25 rounded-xl shadow-[0_12px_32px_rgba(0,0,0,0.5)] p-1 max-h-[min(20rem,var(--radix-select-content-available-height))]"
      >
        {groups
          ? groups.map((g) => (
              <SelectGroup key={g.label}>
                <SelectLabel className="px-2.5 pt-2 pb-1 text-[9px] uppercase tracking-widest text-[#E3CCCD]/70">{g.label}</SelectLabel>
                {g.options.map(renderItem)}
              </SelectGroup>
            ))
          : options.map(renderItem)}
      </SelectContent>
    </Select>
  );
}

