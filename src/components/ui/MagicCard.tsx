import type { ReactNode } from 'react'
import { Pencil, Trash2, LogOut } from 'lucide-react'
import { frameImageStyle, type DndImageFrame } from '@/types/dnd/imageFrame'

interface MagicCardProps {
  title?: ReactNode
  imageUrl?: string | null
  size?: 'default' | 'compact' | 'fluid' | 'medium'
  onClick?: () => void
  children?: ReactNode
  badge?: ReactNode
  onEdit?: (e: React.MouseEvent) => void
  onDelete?: (e: React.MouseEvent) => void
  onLeave?: (e: React.MouseEvent) => void
  className?: string
  /** Cadrage de l'illustration (zoom et décalage) ; sans lui, l'image est centrée et remplit la carte. */
  imageFrame?: DndImageFrame | null
}

export function MagicCard({ title, imageUrl, size = 'default', onClick, children, badge, onEdit, onDelete, onLeave, className, imageFrame }: MagicCardProps) {
  const bgImage = imageUrl || '/default-bg.jpg'
  const isClickable = !!onClick
  const isCompact = size === 'compact'
  const isFluid = size === 'fluid'
  const isMedium = size === 'medium'
  const cardSizeClass = isFluid ? 'w-35 h-full' : isCompact ? 'w-48 h-72' : isMedium ? 'w-56 h-80' : 'w-60 h-95'
  const titleClass = (isCompact || isFluid) ? 'text-md' : isMedium ? 'text-lg' : 'text-lg'
  const contentPositionClass = (isCompact || isFluid) ? 'bottom-8 left-3 right-3' : isMedium ? 'bottom-8 left-6 right-6' : 'bottom-10 left-8 right-8'
  const cardInteractionClass = isClickable
    ? 'cursor-pointer hover:-translate-y-3 hover:shadow-[0_10px_30px_rgba(55,42,132,0.6)]'
    : 'cursor-default'
  const imageHoverClass = isClickable ? 'group-hover:scale-105' : ''
  const overlayHoverClass = isClickable ? 'group-hover:opacity-100' : ''
  const softerGradientCard = {
    background: 'linear-gradient(to bottom, rgba(255,255,255,0) 20%, rgba(62,50,126,0.18) 48%, rgba(34,26,84,0.34) 68%, rgba(18,13,49,0.58) 100%)'
  }

  return (
    <div 
      onClick={onClick}
      className={`relative ${cardSizeClass} rounded-lg group transition-all duration-500 ${cardInteractionClass} ${className ?? ''}`}
    >
      {/* Inner clipped layers */}
      <div className="absolute inset-0 rounded-lg overflow-hidden">
        {/* Layer 1: Background Image (cadrée si un cadrage est fourni) */}
        {imageFrame && imageUrl ? (
          <div className={`absolute inset-0 transition-transform duration-700 ${imageHoverClass}`}>
            <img src={imageUrl} alt="" draggable={false} style={frameImageStyle(imageFrame, 'card')} />
          </div>
        ) : (
          <div
            className={`absolute inset-0 bg-cover bg-center transition-transform duration-700 ${imageHoverClass}`}
            style={{ backgroundImage: `url('${bgImage}')` }}
          />
        )}
        
        {/* Layer 2: Gradient atténué pour mieux révéler l'image */}
        <div className="absolute inset-0" style={softerGradientCard} />

        {/* Layer 3: Overlay SVG (Le cadre) */}
        <div 
          className={`absolute inset-0 bg-contain bg-center bg-no-repeat pointer-events-none opacity-80 transition-opacity ${overlayHoverClass}`}
          style={{ backgroundImage: "url('/card-overlay.svg')" }} 
        />

        {/* Edit / Duplicate / Delete buttons */}
        {(onEdit || onDelete || onLeave) && (
          <div className="absolute top-3 right-3 flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity z-10">
            {onEdit && (
              <button
                onClick={onEdit}
                className="p-1.5 rounded-full bg-white/70 backdrop-blur-sm text-violet-400/80 hover:text-violet-600 hover:bg-white transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
            {onDelete && (
              <button
                onClick={onDelete}
                className="p-1.5 rounded-full bg-white/70 backdrop-blur-sm text-red-400/80 hover:text-red-600 hover:bg-white transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
            {onLeave && (
              <button
                onClick={onLeave}
                className="p-1.5 rounded-full bg-white/70 backdrop-blur-sm text-amber-500/80 hover:text-amber-700 hover:bg-white transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
        
        {/* Layer 4: Contenu */}
        <div className={`absolute ${contentPositionClass} flex flex-col justify-end`}>
          {title && (
            <h3 className={`${titleClass} font-serif text-white leading-snug tracking-wideb text-center drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)]`}>
              {title}
            </h3>
          )}
          {children && (
            <div className="mt-2">
              {children}
            </div>
          )}
        </div>
      </div>

      {/* Badge (outside overflow-hidden) */}
      {badge && (
        <div className="absolute top-0 right-2 z-30">
          {badge}
        </div>
      )}
    </div>
  )
}