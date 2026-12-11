-- « Alliés et organisations » fait doublon avec « Liens » : on recopie le texte
-- éventuel dans bonds puis on supprime la colonne. Idempotent.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'dnd_characters'
      and column_name = 'allies'
  ) then
    execute $sql$
      update public.dnd_characters
      set bonds = concat_ws(E'\n\n', nullif(btrim(bonds), ''), btrim(allies))
      where allies is not null and btrim(allies) <> ''
    $sql$;
  end if;
end $$;

alter table public.dnd_characters drop column if exists allies;
