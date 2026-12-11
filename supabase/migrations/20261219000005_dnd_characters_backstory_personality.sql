-- Fiche 2024 : traits, idéaux, liens et défauts rejoignent la case
-- « Passé et personnalité » (backstory). Seule l'apparence reste à part.
-- Le texte existant est ajouté à la fin de backstory avec son intitulé,
-- puis les colonnes sont supprimées. Idempotent.
do $$
declare
  col record;
begin
  for col in
    select * from (values
      (1, 'personality_traits', 'Traits de personnalité'),
      (2, 'ideals', 'Idéaux'),
      (3, 'bonds', 'Liens'),
      (4, 'flaws', 'Défauts')
    ) as t(ord, name, label)
    order by ord
  loop
    if exists (
      select 1 from information_schema.columns
      where table_schema = 'public'
        and table_name = 'dnd_characters'
        and column_name = col.name
    ) then
      execute format(
        $sql$
          update public.dnd_characters
          set backstory = concat_ws(E'\n\n', nullif(btrim(backstory), ''), %L || ' : ' || btrim(%I))
          where %I is not null and btrim(%I) <> ''
        $sql$,
        col.label, col.name, col.name, col.name
      );
      execute format('alter table public.dnd_characters drop column %I', col.name);
    end if;
  end loop;
end $$;
