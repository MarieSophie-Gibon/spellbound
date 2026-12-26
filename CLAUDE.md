# Spellbound

PWA de table virtuelle (campagnes, scénarios, compendium, personnages, grimoire, combat), en français.
React 19, TypeScript, Vite, Tailwind 4, React Query, Zustand, Supabase. Hébergée sur Vercel.

Deux systèmes de jeu en service : Chroniques Oubliées Fantasy (`COF`) et D&D 5e, règles 2024 (`DND5E`).
Daggerheart est prévu. Le README date d'avant D&D : en cas de désaccord, se fier au code.

## Façon de travailler

- Répondre en français, simplement. Dire ce qui change pour l'utilisateur avant les détails techniques.
- Demande d'interface ambiguë : poser une question courte (qui, sur quel appareil, à quel moment de la partie) avant de coder.
- Nouvel écran ou refonte : proposer 2 ou 3 directions différentes et attendre le choix. Petite retouche : la faire directement.
- Rester dans le périmètre demandé. Signaler les autres problèmes repérés sans les corriger.
- Quand une même correction revient deux fois, proposer de l'ajouter ici.

## Contexte d'usage

- **MJ, sur ordinateur** : prépare et mène la partie. Écrans denses acceptés, actions fréquentes à un clic.
- **Joueur, sur téléphone, en pleine partie** : consulte sa fiche, suit PV, ressources et sorts. Peu de gestes, retour immédiat.
- **Mobile (< 1024 px, `useIsMobile`)** : surtout de la lecture. En D&D, seul le PJ du joueur s'y modifie, même pour le MJ.
- **Écran streaming (`/battlemap`)** : page autonome, sans authentification. Ne rien y montrer que le MJ n'a pas révélé.

## Direction artistique

Grimoire magique : violets profonds, verre dépoli, touches rosées, losanges, cartes illustrées.

- Fond `#1E1941`, sélection `#29206A`, accent `#E3CCCD`, danger `#ff6b6b`. Dégradés dans `src/lib/theme.ts`. Pas de nouvelle couleur sans demander.
- Titres en Gillune (`font-serif`), texte en Geist (`font-sans`).
- Icônes : `lucide-react`.
- Textes de l'interface en français, avec accents, courts et concrets.

### Règles pour tout nouveau code d'interface

L'existant ne les respecte pas partout : les appliquer à ce qu'on écrit ou modifie, sans refonte globale non demandée.

- Texte de 12 px minimum ; champs de saisie de 16 px sur mobile (sinon iOS zoome).
- Texte utile à `text-white/60` au moins. Plus pâle : décoratif seulement.
- Zone de clic : 28 px minimum sur ordinateur, 44 px sur mobile.
- Rien d'accessible uniquement au survol : l'action doit aussi exister au toucher et au clavier.
- Élément cliquable = `<button>` ou lien, pas `<div onClick>`. `aria-label` sur les boutons à icône seule, focus visible.
- Pas de `alert()` ni de `confirm()` : erreur près du champ ou de l'action, `DeleteConfirmModal` pour supprimer.
- Modale : partir de `ui/dialog`, qui gère Échap et le focus.
- Prévoir les états vide, chargement, erreur et lecture seule.
- Suivi en jeu (PV, ressources, emplacements) : affichage immédiat, avec retour en arrière si l'enregistrement échoue.
- Animations courtes, désactivées avec `prefers-reduced-motion`.

## Composants à réutiliser

Chercher un composant existant avant d'en créer un.

| Besoin | Composant |
|---|---|
| Page avec barre latérale | `layout/BookLayout` |
| Carte illustrée | `ui/MagicCard` |
| Liste déroulante | `ui/AppSelect` (jamais de `<select>` stylé à la main) |
| Confirmation de suppression | `compendium/cof/DeleteConfirmModal` |
| Wizard D&D (étapes, champs, pastilles) | `compendium/dnd/DndWizardKit` |
| Recherche dans une liste D&D | `compendium/dnd/DndSearchPicker` |
| Aptitudes et traits D&D | `compendium/dnd/DndFeatureViews` |
| Cadrage d'une illustration | `compendium/dnd/DndImageFramer` |

Habitudes établies :

- Wizards par étapes, terminés par un récapitulatif. Choix de classe, espèce ou historique : liste à gauche, résumé à droite.
- Fiches : la source du livre reste discrète, à côté du titre.
- COF et D&D gardent la même présentation quand le contenu s'y prête.
- Les listes d'`AppSelect` s'ouvrent dans un portail : en tenir compte pour les « clics à l'extérieur ».

## Code

- Ne jamais casser COF en travaillant sur D&D, et inversement.
- Logique propre à un système dans `src/hooks/systems/{cof,dnd5e}` ; logique commune dans `src/hooks/core` et les dossiers par domaine.
- Règles et calculs D&D dans `src/types/dnd`, testés, hors des composants.
- Plusieurs composants dépassent 1 000 lignes : sortir les nouveaux blocs dans leur propre fichier.
- Versions mobiles souvent séparées (`*Mobile.tsx`) : vérifier si la modification doit y être reportée.
- Combat partagé MJ / co-MJ : lire `docs/combat-session-co-mj.md` avant de toucher à sa synchronisation.

## Base de données et droits

- Tout changement de schéma passe par une nouvelle migration dans `supabase/migrations`. Ne pas modifier une migration déjà appliquée.
- Préférer les ajouts. Avant de retirer une colonne, recopier ses données et demander l'accord.
- Les droits se vérifient côté serveur (RLS), pas seulement en masquant un bouton.
- Compendium de campagne : tous les participants créent et modifient, chacun ne supprime que ses ajouts, le MJ supprime tout. Scénarios : MJ et co-MJ seulement.
- Suppression : passer par `assertDeleted` (`src/lib/deleteGuard.ts`) pour signaler un refus.
- Ne jamais lancer de migration ni de test sur la base de production.

## Avant de dire « terminé »

1. `npm run lint` et `npm run verify` (types, tests, build).
2. Pour l'interface : ouvrir l'écran avec des données fictives, le capturer à 390 px et 1440 px, regarder les captures et corriger.
3. Dire clairement ce qui n'a pas pu être vérifié.

Commits en français, au format `feat(dnd): …`, `fix(combat): …`. Petites PR, un seul objectif chacune.
