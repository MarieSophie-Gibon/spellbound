import { describe, expect, it } from "vitest";
import { createEmptyTextBlock } from "@/types/dnd/features";
import { clampZoom, frameImageStyle, parseFrame } from "@/types/dnd/imageFrame";
import {
  abilityModifier,
  createEmptyMonsterDraft,
  formatBonus,
  formatChallengeRating,
  formatHitPoints,
  formatInitiative,
  formatMonsterSubtitle,
  formatSavingThrows,
  formatSkills,
  groupMonstersByType,
  monsterDraftToPayload,
  monsterToDraft,
  parseAbilities,
  parseSavingThrows,
  parseSkills,
  proficiencyForChallenge,
  savingThrowBonus,
  suggestedSaveBonus,
  suggestedSkillBonus,
  validateMonsterDraft,
  type DndMonster,
  type DndMonsterDraft,
} from "@/types/dnd/monsters";

const block = (title: string, description = "") => ({ ...createEmptyTextBlock(), title, description });

function validDraft(overrides: Partial<DndMonsterDraft> = {}): DndMonsterDraft {
  return { ...createEmptyMonsterDraft(), name: "Loup", hit_points: "11", ...overrides };
}

const loup: DndMonster = {
  id: "loup",
  name: "Loup",
  description: null,
  image_url: null,
  creature_type: "bete",
  size: "M",
  alignment: "non_aligne",
  armor_class: 13,
  card_frame: { zoom: 1.5, offsetX: 10, offsetY: -5 },
  token_frame: { zoom: 1, offsetX: 0, offsetY: 18 },
  initiative: 2,
  hit_points: 11,
  hit_dice: "2d8 + 2",
  speed: "12 m",
  abilities: { FOR: 12, DEX: 15, CON: 12, INT: 3, SAG: 12, CHA: 6 },
  saving_throws: {},
  skills: { perception: 3, discretion: 4 },
  senses: "Perception passive 13",
  languages: null,
  challenge_rating: "1/4",
  vulnerabilities: null,
  resistances: null,
  immunities: null,
  traits: [{ title: "Tactique de meute", description: "Avantage." }],
  actions: [{ title: "Morsure", description: "+4 au toucher." }],
  source_book: null,
  campaign_id: null,
  is_custom: false,
  updated_at: "2026-12-11T00:00:00Z",
};

describe("calculs", () => {
  it("calcule le modificateur de caractéristique", () => {
    expect([1, 3, 8, 10, 11, 12, 15, 20, 30].map(abilityModifier)).toEqual([-5, -4, -1, 0, 0, 1, 2, 5, 10]);
  });

  it("donne la maîtrise implicite et les PX selon le FP", () => {
    expect(["0", "1/2", "4", "5", "8", "9", "13", "17", "21", "25", "29", "30"].map(proficiencyForChallenge)).toEqual([2, 2, 2, 3, 3, 4, 5, 6, 7, 8, 9, 9]);
    expect(formatChallengeRating("1/4")).toBe("1/4 (50 PX)");
    expect(formatChallengeRating("10")).toBe("10 (5 900 PX)");
  });

  it("propose un bonus = modificateur + maîtrise implicite du FP", () => {
    const draft = validDraft({ abilities: { ...createEmptyMonsterDraft().abilities, DEX: "15", SAG: "8" }, challenge_rating: "5" });
    expect(suggestedSaveBonus(draft, "DEX")).toBe("+5");
    expect(suggestedSkillBonus(draft, "perception")).toBe("+2");
    expect(suggestedSkillBonus({ ...draft, challenge_rating: "1/4" }, "perception")).toBe("+1");
  });
});

describe("affichage", () => {
  it("formate le type, la taille et l'alignement", () => {
    expect(formatMonsterSubtitle(loup)).toBe("Bête de taille M, non aligné");
    expect(formatMonsterSubtitle({ ...loup, size: "G", alignment: null })).toBe("Bête de taille G");
  });

  it("formate CA, PV, bonus, sauvegardes et compétences", () => {
    expect(formatHitPoints(loup)).toBe("11 (2d8 + 2)");
    expect(formatBonus(-1)).toBe("−1");
    expect(formatSavingThrows({ SAG: 3, DEX: 5 })).toBe("DEX +5, SAG +3");
    expect(formatSkills(loup.skills)).toBe("Discrétion +4, Perception +3");
  });
});

describe("initiative et jets de sauvegarde", () => {
  it("affiche l'initiative avec son score", () => {
    expect(formatInitiative(2)).toBe("+2 (12)");
    expect(formatInitiative(-1)).toBe("−1 (9)");
  });

  it("reprend le modificateur de DEX quand l'initiative est vide, garde une valeur saisie", () => {
    const abilities = { ...createEmptyMonsterDraft().abilities, DEX: "15" };
    expect(monsterDraftToPayload(validDraft({ abilities })).initiative).toBe(2);
    expect(monsterDraftToPayload(validDraft({ abilities, initiative: "+4" })).initiative).toBe(4);
    expect(validateMonsterDraft(validDraft({ initiative: "vite" }))).toContain("L'initiative doit être un entier");
  });

  it("laisse l'initiative vide dans le brouillon quand elle suit la DEX", () => {
    expect(monsterToDraft(loup).initiative).toBe("");
    expect(monsterToDraft({ ...loup, initiative: 4 }).initiative).toBe("+4");
  });

  it("donne le JdS maîtrisé, sinon le modificateur", () => {
    const monster = { ...loup, saving_throws: { DEX: 4 } };
    expect(savingThrowBonus(monster, "DEX")).toBe(4);
    expect(savingThrowBonus(monster, "CHA")).toBe(-2);
  });
});

describe("PNJ et vulnérabilités", () => {
  it("prépare un PNJ humanoïde sans alignement, avec son propre message de nom", () => {
    const draft = createEmptyMonsterDraft("npc");
    expect(draft).toMatchObject({ creature_type: "humanoide", alignment: null, species_id: null });
    expect(validateMonsterDraft(draft, "npc")).toBe("Le nom du PNJ est obligatoire.");
  });

  it("affiche l'espèce avec le type de créature", () => {
    expect(formatMonsterSubtitle({ creature_type: "humanoide", size: "M", alignment: "neutre" }, "Elfe")).toBe("Humanoïde (Elfe) de taille M, neutre");
  });

  it("enregistre les vulnérabilités, sans envoyer l'espèce dans le bloc commun", () => {
    const payload = monsterDraftToPayload(validDraft({ vulnerabilities: " feu ", species_id: "elfe" }));
    expect(payload.vulnerabilities).toBe("feu");
    expect(payload).not.toHaveProperty("species_id");
    expect(payload).not.toHaveProperty("backstory");
    expect(payload).not.toHaveProperty("species_name");
    expect(payload).not.toHaveProperty("armor_class_note");
    expect(monsterToDraft({ ...loup, species_name: "Kenku" }).species_name).toBe("Kenku");
    expect(monsterToDraft({ ...loup, backstory: "Ancien soldat" }).backstory).toBe("Ancien soldat");
    expect(monsterToDraft(loup).backstory).toBe("");
    expect(monsterToDraft({ ...loup, vulnerabilities: "radiant", species_id: "nain" })).toMatchObject({ vulnerabilities: "radiant", species_id: "nain" });
  });
});

describe("cadrage de l'illustration", () => {
  it("garde les cadrages de la carte et du jeton à l'aller-retour", () => {
    const payload = monsterDraftToPayload(monsterToDraft(loup));
    expect(payload.card_frame).toEqual(loup.card_frame);
    expect(payload.token_frame).toEqual(loup.token_frame);
  });

  it("part des cadrages par défaut pour un nouveau monstre", () => {
    expect(createEmptyMonsterDraft()).toMatchObject({ card_frame: { zoom: 1, offsetX: 0, offsetY: 0 }, token_frame: { zoom: 1, offsetX: 0, offsetY: 18 } });
  });

  it("lit un cadrage invalide ou absent comme le cadrage par défaut, et borne les valeurs", () => {
    expect(parseFrame(null, "token")).toEqual({ zoom: 1, offsetX: 0, offsetY: 18 });
    expect(parseFrame({ zoom: "2", offsetX: 500, offsetY: -12.344 }, "card")).toEqual({ zoom: 1, offsetX: 50, offsetY: -12.34 });
    expect(parseFrame({ offsetX: 500 }, "token").offsetX).toBe(150);
    expect(parseFrame({ zoom: 99 }, "card").zoom).toBe(6);
    expect(clampZoom(Number.NaN)).toBe(1);
  });

  it("remplit la carte et garde l'image entière dans le jeton", () => {
    // Carte : le décalage déplace le point de cadrage dans l'image ; glisser vers le bas (offsetY > 0) montre le haut.
    expect(frameImageStyle(loup.card_frame, "card")).toMatchObject({ objectFit: "cover", objectPosition: "40% 55%", transform: "scale(1.5)" });
    expect(frameImageStyle({ zoom: 1, offsetX: 0, offsetY: 50 }, "card").objectPosition).toBe("50% 0%");
    expect(frameImageStyle(loup.token_frame, "token").transform).toBe("translate(0%, 18%) scale(1)");
    expect(frameImageStyle(loup.token_frame, "token").objectFit).toBe("contain");
  });
});

describe("navigation", () => {
  it("regroupe par type (ordre des libellés) et trie par nom", () => {
    const groups = groupMonstersByType([
      { ...loup, name: "Ours" },
      { ...loup, name: "Gobelin", creature_type: "humanoide" as const },
      { ...loup, name: "Aigle" },
      { ...loup, name: "Dragon rouge", creature_type: "dragon" as const },
    ]);
    expect(groups.map((g) => [g.label, g.monsters.map((m) => m.name)])).toEqual([
      ["Bête", ["Aigle", "Ours"]],
      ["Dragon", ["Dragon rouge"]],
      ["Humanoïde", ["Gobelin"]],
    ]);
    expect(groupMonstersByType([])).toEqual([]);
  });
});

describe("lecture depuis la base", () => {
  it("complète les caractéristiques manquantes ou invalides à 10", () => {
    expect(parseAbilities({ FOR: 18, DEX: 0, CON: "12", INT: 31 })).toEqual({ FOR: 18, DEX: 10, CON: 10, INT: 10, SAG: 10, CHA: 10 });
    expect(parseAbilities(null).CHA).toBe(10);
  });

  it("ignore les clés inconnues et les bonus non entiers", () => {
    expect(parseSavingThrows({ DEX: 5, XYZ: 2, CON: 1.5 })).toEqual({ DEX: 5 });
    expect(parseSkills({ perception: 4, vol: 2 })).toEqual({ perception: 4 });
    expect(parseSkills([1, 2])).toEqual({});
  });
});

describe("brouillon", () => {
  it("valide les champs obligatoires", () => {
    expect(validateMonsterDraft(validDraft())).toBeNull();
    expect(validateMonsterDraft(validDraft({ name: " " }))).toBe("Le nom du monstre est obligatoire.");
    expect(validateMonsterDraft(validDraft({ hit_points: "" }))).toBe("Les points de vie sont obligatoires.");
    expect(validateMonsterDraft(validDraft({ hit_points: "0" }))).toContain("Les points de vie doivent être un entier");
    expect(validateMonsterDraft(validDraft({ armor_class: "dur" }))).toContain("La classe d'armure doit être un entier");
    expect(validateMonsterDraft(validDraft({ challenge_rating: "1/3" }))).toBe("Choisissez un facteur de puissance.");
    expect(validateMonsterDraft(validDraft({ abilities: { ...createEmptyMonsterDraft().abilities, CON: "31" } }))).toBe(
      "Constitution : la valeur doit être un entier entre 1 et 30.",
    );
    expect(validateMonsterDraft(validDraft({ skills: { perception: "beaucoup" } }))).toBe("Perception : le bonus doit être un entier (ex : +4).");
    expect(validateMonsterDraft(validDraft({ actions: [block("", "Texte sans titre")] }))).toBe("Chaque action doit avoir un titre.");
    expect(validateMonsterDraft(validDraft({ traits: [block("", "Texte sans titre")] }))).toBe("Chaque trait doit avoir un titre.");
    expect(monsterDraftToPayload(validDraft())).not.toHaveProperty("proficiency_bonus");
  });

  it("nettoie le brouillon à l'enregistrement", () => {
    const payload = monsterDraftToPayload(
      validDraft({
        name: " Gobelin ",
        armor_class: " 15 ",
        saving_throws: { DEX: "+4" },
        skills: { discretion: "+6", perception: "−1" },
        traits: [block(" Fuite agile ", " Se désengager "), block("", " ")],
        actions: [block("Cimeterre", "+4 au toucher")],
      }),
    );
    expect(payload).toMatchObject({
      name: "Gobelin",
      description: null,
      armor_class: 15,
      hit_points: 11,
      saving_throws: { DEX: 4 },
      skills: { discretion: 6, perception: -1 },
      traits: [{ title: "Fuite agile", description: "Se désengager" }],
      actions: [{ title: "Cimeterre", description: "+4 au toucher" }],
      abilities: { FOR: 10, DEX: 10, CON: 10, INT: 10, SAG: 10, CHA: 10 },
    });
  });

  it("aller-retour monstre → brouillon → enregistrement", () => {
    const draft = monsterToDraft(loup);
    expect(draft).toMatchObject({ armor_class: "13", hit_points: "11", challenge_rating: "1/4", skills: { perception: "+3", discretion: "+4" } });
    expect(validateMonsterDraft(draft)).toBeNull();
    expect(monsterDraftToPayload(draft)).toMatchObject({
      armor_class: 13,
      abilities: loup.abilities,
      skills: loup.skills,
      traits: loup.traits,
      actions: loup.actions,
      alignment: "non_aligne",
    });
  });
});
