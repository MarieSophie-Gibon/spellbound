import { Flashlight, RotateCcw, X } from "lucide-react";
import { VISION_ANGLES, VISION_RANGE_MAX, VISION_RANGE_MIN, type TokenVision } from "./types";

interface VisionPanelProps {
  enabled: boolean;
  /** Pourquoi la torche ne peut pas s'activer (brouillard ou quadrillage éteint), sinon null. */
  unavailableReason: string | null;
  onEnabledChange: (enabled: boolean) => void;
  /** Torche du PJ sélectionné, s'il y en a un seul. */
  selected: SelectedTorch | null;
  onClose: () => void;
}

interface SelectedTorch {
  name: string;
  vision: TokenVision;
  metersPerCell: number;
  /** Portée lue dans les traits du peuple (en cases), si elle existe. */
  peupleRange: number | null;
  /** Torche par défaut (la plus petite, proportionnelle au jeton). */
  defaultVision?: TokenVision;
  onChange: (vision: TokenVision) => void;
}

const meters = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

/** Panneau de la torche : interrupteur, puis réglages du cône du PJ sélectionné. */
export function VisionPanel({ enabled, unavailableReason, onEnabledChange, selected, onClose }: VisionPanelProps) {
  return (
    <div
      className="w-64 max-h-[70vh] overflow-y-auto rounded-xl bg-[#1b1738]/95 backdrop-blur border border-white/15 shadow-2xl p-3 space-y-3"
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-widest text-white/60 font-semibold">Torche des PJ</span>
        <button onClick={onClose} className="p-1 rounded text-white/40 hover:text-white hover:bg-white/10" title="Fermer">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <label className={`flex items-center justify-between gap-2 ${unavailableReason ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}>
        <span className="text-[12px] text-white/80">Activer la torche</span>
        <input
          type="checkbox"
          checked={enabled && !unavailableReason}
          disabled={!!unavailableReason}
          onChange={(e) => onEnabledChange(e.target.checked)}
          className="accent-amber-300 w-4 h-4"
        />
      </label>
      {unavailableReason ? (
        <p className="text-[11px] text-amber-200/70 leading-snug">{unavailableReason}</p>
      ) : (
        <p className="text-[10px] text-white/35 leading-snug">
          Cônes de vision qui suivent le regard des PJ dans le brouillard ; les zones déjà vues restent assombries.
        </p>
      )}

      {enabled && !unavailableReason &&
        (selected ? (
          <TokenTorchSettings {...selected} />
        ) : (
          <p className="text-[11px] text-white/45 leading-snug border-t border-white/10 pt-3">
            Sélectionne le jeton d'un PJ pour régler sa torche.
          </p>
        ))}
    </div>
  );
}

/** Réglages de la torche d'un PJ : portée, ouverture, orientation. */
function TokenTorchSettings({ name, vision, metersPerCell, peupleRange, defaultVision, onChange }: SelectedTorch) {
  const isDefault = !defaultVision || (Math.abs(defaultVision.range - vision.range) < 0.01 && defaultVision.angle === vision.angle);
  const update = (patch: Partial<TokenVision>) => onChange({ ...vision, ...patch });

  return (
    <div className="space-y-3 border-t border-white/10 pt-3">
      <div className="flex items-center gap-2">
        <Flashlight className="w-3.5 h-3.5 text-amber-300 shrink-0" />
        <span className="text-[11px] uppercase tracking-widest text-white/60 font-semibold truncate">{name}</span>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px] uppercase tracking-widest text-white/40">
          <span>Portée</span>
          <span className="font-mono normal-case tracking-normal text-white/60">
            {meters.format(vision.range)} cases · {meters.format(vision.range * metersPerCell)} m
          </span>
        </div>
        <input
          type="range"
          min={VISION_RANGE_MIN}
          max={VISION_RANGE_MAX}
          step={0.5}
          value={vision.range}
          onChange={(e) => update({ range: Number(e.target.value) })}
          className="w-full accent-amber-300 cursor-pointer"
        />
        {peupleRange !== null && Math.abs(peupleRange - vision.range) > 0.01 && (
          <button
            type="button"
            onClick={() => update({ range: Math.min(VISION_RANGE_MAX, Math.round(peupleRange * 2) / 2) })}
            className="flex items-center gap-1 text-[11px] text-amber-200/70 hover:text-amber-200"
          >
            <RotateCcw className="w-3 h-3" /> Portée du peuple ({meters.format(peupleRange * metersPerCell)} m)
          </button>
        )}
      </div>

      <div className="space-y-1.5">
        <span className="text-[10px] uppercase tracking-widest text-white/40">Ouverture</span>
        <div className="grid grid-cols-6 p-0.5 rounded-lg bg-black/40 border border-white/10">
          {VISION_ANGLES.map((angle) => (
            <button
              key={angle}
              type="button"
              onClick={() => update({ angle })}
              title={angle === 360 ? "Tout autour (source de lumière, vision dans le noir)" : `Cône de ${angle}°`}
              className={`px-1 py-1 rounded-md text-[11px] transition-colors ${
                vision.angle === angle ? "bg-white/15 text-white" : "text-white/45 hover:text-white/80"
              }`}
            >
              {angle === 360 ? "360°" : `${angle}°`}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px] uppercase tracking-widest text-white/40">
          <span>Orientation</span>
          <span className="font-mono normal-case tracking-normal text-white/60">{Math.round(vision.direction)}°</span>
        </div>
        <input
          type="range"
          min={-180}
          max={180}
          step={5}
          value={vision.direction}
          onChange={(e) => update({ direction: Number(e.target.value) })}
          disabled={vision.angle >= 360}
          className="w-full accent-amber-300 cursor-pointer disabled:opacity-30"
        />
        <p className="text-[10px] text-white/35 leading-snug">
          Suit le déplacement du jeton (flèche jaune sur son bord) ; ajustable aussi avec la poignée au bout du cône.
        </p>
      </div>

      {defaultVision && !isDefault && (
        <button
          type="button"
          onClick={() => update({ range: defaultVision.range, angle: defaultVision.angle })}
          className="flex items-center gap-1 text-[11px] text-amber-200/70 hover:text-amber-200"
        >
          <RotateCcw className="w-3 h-3" /> Torche par défaut (taille du jeton)
        </button>
      )}
    </div>
  );
}
