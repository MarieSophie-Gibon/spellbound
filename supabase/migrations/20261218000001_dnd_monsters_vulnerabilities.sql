-- Bestiaire D&D : vulnérabilités, en plus des résistances et immunités. Idempotent.

alter table public.dnd_monsters add column if not exists vulnerabilities text;

comment on column public.dnd_monsters.vulnerabilities is 'Vulnérabilités aux dégâts (saisie libre : « feu, radiant »).';
