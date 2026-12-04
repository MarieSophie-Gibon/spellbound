/** Étape d'un wizard du compendium D&D, avec son contrôle de validité. */
export interface WizardStep<D> {
  label: string;
  validate?: (draft: D) => string | null;
}

/** Étape cible, ou la première étape invalide avant elle (avec son message). */
export function resolveStep<D>(steps: WizardStep<D>[], current: number, target: number, draft: D): { step: number; error: string | null } {
  if (target <= current) return { step: target, error: null };
  for (let i = 0; i < target; i++) {
    const error = steps[i].validate?.(draft);
    if (error) return { step: i, error };
  }
  return { step: target, error: null };
}

