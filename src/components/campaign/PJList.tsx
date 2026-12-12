import { usePJs } from '@/hooks/campaign/usePJs';
import { useEffect, useState } from 'react';
import type { Peuple } from '@/types/compendium';
import { useCampaignPjListData, type CampaignPlayerRef, type CampaignProfilRef } from '@/hooks/campaign/useCampaignPjListData';
import { Lock, Star, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/useAuthStore';
import { useIsMobile } from '@/hooks/shared/useIsMobile';
import type { RpgSystem } from '@/lib/types/rpgSystem';
import { useDndCharacters } from '@/hooks/systems/dnd5e/personnage/useDndCharacters';
import { useDndSpecies } from '@/hooks/systems/dnd5e/compendium/useDndSpecies';
import { useDndClasses } from '@/hooks/systems/dnd5e/compendium/useDndClasses';

interface PJListProps {
  campaignId: string;
  isMJ?: boolean;
  /** Système de la campagne : D&D 5e lit les PJ D&D, sinon les PJ COF. */
  system?: RpgSystem | null;
}

/** Bannière d'un PJ, quel que soit le système. */
interface PJEntry {
  id: string;
  name: string;
  image_url: string | null;
  user_id: string | null;
  /** Peuple (COF) ou espèce (D&D). */
  origin: string;
  /** Profil (COF) ou classe et niveau (D&D). */
  role: string;
}

/** Joueurs (pseudos), communs aux deux systèmes. */
function usePlayers(): CampaignPlayerRef[] {
  const { fetchPlayers } = useCampaignPjListData();
  const [players, setPlayers] = useState<CampaignPlayerRef[]>([]);
  useEffect(() => {
    fetchPlayers().then(setPlayers);
  }, [fetchPlayers]);
  return players;
}

export function PJList({ campaignId, isMJ = false, system }: PJListProps) {
  return system === 'DND5E'
    ? <DndPJList campaignId={campaignId} isMJ={isMJ} />
    : <CofPJList campaignId={campaignId} isMJ={isMJ} />;
}

function CofPJList({ campaignId, isMJ }: { campaignId: string; isMJ: boolean }) {
  const { fetchPeuples, fetchProfils } = useCampaignPjListData();
  const { data: pjs, isLoading } = usePJs(campaignId);
  const players = usePlayers();
  const [peuples, setPeuples] = useState<Peuple[]>([]);
  const [profils, setProfils] = useState<CampaignProfilRef[]>([]);

  useEffect(() => {
    (async () => {
      const [peuplesData, profilsData] = await Promise.all([fetchPeuples(), fetchProfils()]);
      setPeuples(peuplesData);
      setProfils(profilsData);
    })();
  }, [fetchPeuples, fetchProfils]);

  const entries: PJEntry[] = (pjs ?? []).map((pj) => {
    let profilId = pj.profils_id || pj.stats?.profils_id;
    if (!profilId && Array.isArray(pj.pathways)) {
      const voieProfil = pj.pathways.find((v: { type?: string; isProfil?: boolean; profils_id?: string }) => v.type === 'profil' || v.isProfil);
      if (voieProfil && voieProfil.profils_id) profilId = voieProfil.profils_id;
    }
    return {
      id: pj.id,
      name: pj.name,
      image_url: pj.image_url ?? null,
      user_id: pj.user_id ?? null,
      origin: peuples.find((p) => p.id === pj.peuple_id)?.nom || 'Inconnu',
      role: profils.find((pr) => pr.id === profilId)?.nom || 'Profil',
    };
  });

  return <PJBannerList entries={entries} players={players} isLoading={isLoading} isMJ={isMJ} />;
}

function DndPJList({ campaignId, isMJ }: { campaignId: string; isMJ: boolean }) {
  const { data: characters, isLoading } = useDndCharacters(campaignId);
  const species = useDndSpecies(campaignId).data ?? [];
  const classes = useDndClasses(campaignId).data ?? [];
  const players = usePlayers();

  const entries: PJEntry[] = (characters ?? []).map((c) => {
    const className = classes.find((cl) => cl.id === c.class_id)?.name;
    return {
      id: c.id,
      name: c.name,
      image_url: c.image_url,
      user_id: c.user_id,
      origin: species.find((sp) => sp.id === c.species_id)?.name || 'Espèce',
      role: className ? `${className} niv. ${c.level}` : `Niveau ${c.level}`,
    };
  });

  return <PJBannerList entries={entries} players={players} isLoading={isLoading} isMJ={isMJ} />;
}

function PJBannerList({ entries, players, isLoading, isMJ }: { entries: PJEntry[]; players: CampaignPlayerRef[]; isLoading: boolean; isMJ: boolean }) {
  const isMobile = useIsMobile();
  const currentUserId = useAuthStore((s) => s.session?.user?.id);
  const navigate = useNavigate();
  const pjs = entries;

  if (isLoading) return <div className={`${isMobile ? 'text-white/60 text-xs italic px-1 py-2' : 'text-white/60 mt-10 ml-16 text-sm italic'}`}>Chargement des personnages...</div>;
  if (!pjs.length) return <div className={`${isMobile ? 'text-white/40 text-xs italic px-1 py-2' : "text-white/40 text-sm italic mt-10 ml-16"}`}>Aucun personnage n'a rejoint la campagne.</div>;

  const sortedPjs = [...pjs].sort((a, b) => {
    const aOwn = a.user_id === currentUserId;
    const bOwn = b.user_id === currentUserId;
    if (aOwn && !bOwn) return -1;
    if (!aOwn && bOwn) return 1;
    return a.name.localeCompare(b.name, 'fr');
  });

  if (isMobile) {
    return (
      <div className="flex flex-col gap-2.5 w-full">
        {sortedPjs.map((pj) => {


          const player = players.find((pl) => pl.id === pj.user_id);
          const isOwnPJ = pj.user_id === currentUserId;
          const canAccess = isMJ || isOwnPJ;

          return (
            <button
              key={pj.id}
              type="button"
              onClick={() => navigate(`/campaign/personnages?pjId=${pj.id}`)}
              className={`group relative w-full text-left rounded-xl overflow-hidden border transition-all ${
                canAccess
                  ? 'border-white/28 bg-[#4A4588]/52 hover:border-[#E3CCCD]/55 hover:bg-[#59529A]/58'
                  : 'border-white/18 bg-[#45407B]/42 opacity-90'
              }`}
            >
              <div className="absolute inset-0 z-0">
                <img
                  src={pj.image_url || '/default-bg.jpg'}
                  alt={pj.name}
                  className="w-full h-full object-cover opacity-72 group-hover:opacity-78 transition-opacity"
                  style={{ objectPosition: 'center 20%' }}
                />
              </div>
              <div className="absolute inset-0 z-10 bg-linear-to-r from-[#1E1941]/68 via-[#1E1941]/34 to-[#1E1941]/52" />

              <div className="relative z-20 flex items-center gap-3 p-2">
                <div className="w-12 h-12 rounded-md overflow-hidden border border-[#E3CCCD]/45 bg-white/18 shrink-0">
                  <img
                    src={pj.image_url || '/default-bg.jpg'}
                    alt={pj.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 justify-between">
                    <h4 className="font-serif text-[14px] text-white truncate">{pj.name}</h4>
                    {isOwnPJ && (
                      <Star className="w-3 h-3 text-[#E3CCCD]" />
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 min-w-0 text-[10px]">
                    <span className="uppercase tracking-[0.12em] text-[#E3CCCD]/85 truncate">{pj.origin}</span>
                    <span className="text-white/45">•</span>
                    <span className="text-white/92 truncate">{pj.role}</span>
                  </div>
                  {player && (
                    <div className="mt-0.5 flex items-center gap-1 text-[10px] text-white/45">
                      <User className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">{player.pseudo}</span>
                    </div>
                  )}
                </div>
              </div>

              {!canAccess && (
                <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/32">
                  <Lock className="w-4 h-4 text-white" />
                </div>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  // Forme de la bannière
  const bannerShape = "polygon(50% 0%, 100% 7%, 100% 93%, 50% 100%, 0% 93%, 0% 7%)";

  return (
    <div className="flex flex-col w-full relative pl-10 lg:pl-15 z-5">
      {/* Conteneur des bannières */}
      <div className="flex flex-wrap gap-1">
        {sortedPjs.map((pj) => {
          const player = players.find((pl) => pl.id === pj.user_id);
          

          const isOwnPJ = pj.user_id === currentUserId;
          const canAccess = isMJ || isOwnPJ;

          return (
            <button 
              key={pj.id} 
              onClick={() => navigate(`/campaign/personnages?pjId=${pj.id}`)}
              className={`group relative flex flex-col w-30 h-65 focus:outline-none transition-transform duration-500 drop-shadow-2xl bg-linear-to-b from-[#E3CCCD] via-[#E3CCCD]/50 to-[#E3CCCD] p-0.5 ${
                canAccess ? 'hover:-translate-y-3 cursor-pointer' : 'hover:-translate-y-1 cursor-pointer opacity-75'
              }`}
              style={{ clipPath: bannerShape, WebkitClipPath: bannerShape }}
            >
              {/* Conteneur principal intérieur */}
              <div 
                className="relative w-full h-full bg-[#1E1941] flex flex-col overflow-hidden"
                style={{ clipPath: bannerShape, WebkitClipPath: bannerShape }}
              >
                
                {/* Liseré fin interne (Tracé en SVG pour épouser la découpe parfaite) */}
                <svg 
                  className="absolute inset-1 w-[calc(100%-8px)] h-[calc(100%-8px)] pointer-events-none z-20" 
                  viewBox="0 0 100 100" 
                  preserveAspectRatio="none"
                >
                  <polygon 
                    points="50,0 100,7 100,93 50,100 0,93 0,7" 
                    fill="none" 
                    stroke="currentColor" 
                    strokeWidth="1"
                    vectorEffect="non-scaling-stroke"
                    className="text-[#E3CCCD]/30 group-hover:text-[#E3CCCD]/60 transition-colors duration-500"
                  />
                </svg>

                {/* 1. Losange décoratif du haut */}
                <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 drop-shadow-md">
                  <div className="w-1.5 h-1.5 rotate-45 bg-[#E3CCCD]/90 group-hover:bg-[#E3CCCD] transition-colors" />
                </div>

                {/* 2. Image en plein écran (Background) */}
                <div className="absolute inset-0 z-0">
                  <img 
                    src={pj.image_url || '/default-bg.jpg'} 
                    alt={pj.name} 
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" 
                  />
                </div>

                {/* 3. Dégradé ascendant pour lisibilité du texte */}
                <div className="absolute inset-0 bg-linear-to-t from-[#1E1941] via-[#1E1941]/70 to-transparent opacity-90 group-hover:opacity-80 transition-opacity duration-500 z-10" />

                {/* 4. Textes et Infos */}
                <div className="relative z-30 mt-auto flex flex-col items-center px-2 pb-8">
                  
                  <h4 className="text-[17px] font-serif text-white group-hover:text-[#E3CCCD] transition-colors truncate w-full text-center drop-shadow-lg">
                    {pj.name}
                  </h4>
                  
                  <div className="w-6 h-px bg-[#E3CCCD]/60 my-1.5 group-hover:w-10 transition-all duration-500" />
                  
                  <span className="text-[10px] uppercase tracking-widest text-[#E3CCCD] truncate w-full text-center drop-shadow-md font-medium">
                    {pj.origin}
                  </span>
                  
                  <span className="text-[12px] text-white/90 truncate w-full text-center mt-0.5 drop-shadow-md">
                    {pj.role}
                  </span>

                  {/* Badge du Joueur */}
                  {player && (
                    <div className="mt-3 bg-black/40 backdrop-blur-md border border-white/20 rounded-full px-2.5 py-1 flex items-center justify-center gap-1.5 w-[90%] group-hover:bg-black/60 transition-colors shadow-lg">
                      <User className="w-3 h-3 text-[#E3CCCD]" />
                      <span className="text-[9px] text-white/90 truncate">{player.pseudo}</span>
                    </div>
                  )}

                </div>

                {/* Overlay verrou pour PJ inaccessible */}
                {!canAccess && (
                  <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/30">
                    <Lock className="w-5 h-5 text-white/40" />
                  </div>
                )}

                {/* 5. Losange décoratif du bas */}
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 drop-shadow-md">
                    <div className="w-1.5 h-1.5 rotate-45 bg-[#E3CCCD]/90 group-hover:bg-[#E3CCCD] transition-colors" />
                </div>

              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}