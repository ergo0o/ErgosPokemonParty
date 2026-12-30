// Historical engine definitions; UI hitboxes pending.
export const HISTORICAL_ENGINE_CARDS = {
  "MEW/4": {"name": "Charmander", "species": "Charmander", "type": "Fire", "hp": 70, "stage": 0, "weakness": "Water", "resistance": "none", "retreat": 1, "attacks": [{"name": "Blazing Destruction", "cost": "R", "damage": 0}, {"name": "Steady Firebreathing", "cost": "RR", "damage": 30}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/MEW/4", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/MEW/MEW_004_R_DE_LG.png"},
  "OBF/27": {"name": "Charmeleon", "species": "Charmeleon", "type": "Fire", "hp": 90, "stage": 1, "weakness": "Water", "resistance": "none", "retreat": 2, "attacks": [{"name": "Heat Tackle", "cost": "RR", "damage": 70}], "kind": "pokemon", "evolvesFrom": "Charmander", "source": "https://limitlesstcg.com/cards/OBF/27", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/OBF/OBF_027_R_DE_LG.png"},
  "SVI/166": {"name": "Arven", "rule": "Arven", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/SVI/166", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_166_R_DE_LG.png"},
  "PAR/178": {"name": "Technical Machine: Evolution", "rule": "Technical Machine: Evolution", "kind": "Tool", "attacks": [{"name": "Evolution", "cost": "C", "damage": 0}], "source": "https://limitlesstcg.com/cards/PAR/178", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAR/PAR_178_R_DE_LG.png"},

  "SIT/147": {"name": "Archeops", "species": "Archeops", "type": "Colorless", "hp": 150, "stage": 2, "weakness": "Lightning", "resistance": "Fighting", "retreat": 1, "attacks": [{"name": "Speed Wing", "cost": "CCC", "damage": 120}], "kind": "pokemon", "evolvesFrom": "Archen", "ability": "Primal Turbo", "source": "https://limitlesstcg.com/cards/SIT/147", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SIT/SIT_147_R_DE_LG.png"},
  "SIT/138": {"name": "Lugia V", "species": "Lugia V", "type": "Colorless", "hp": 220, "stage": 0, "weakness": "Lightning", "resistance": "Fighting", "retreat": 2, "attacks": [{"name": "Read the Wind", "cost": "C", "damage": 0}, {"name": "Aero Dive", "cost": "CCCC", "damage": 130}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/SIT/138", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SIT/SIT_138_R_DE_LG.png"},
  "SIT/139": {"name": "Lugia VSTAR", "species": "Lugia VSTAR", "type": "Colorless", "hp": 280, "stage": 1, "weakness": "Lightning", "resistance": "Fighting", "retreat": 2, "attacks": [{"name": "Tempest Dive", "cost": "CCCC", "damage": 220}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "evolvesFrom": "Lugia V", "ability": "Summoning Star", "source": "https://limitlesstcg.com/cards/SIT/139", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SIT/SIT_139_R_DE_LG.png"},
  "BRS/13": {"name": "Shaymin V", "species": "Shaymin V", "type": "Grass", "hp": 190, "stage": 0, "weakness": "Fire", "resistance": "none", "retreat": 1, "attacks": [{"name": "Flap", "cost": "G", "damage": 30}, {"name": "Revenge Blast", "cost": "GC", "damage": 60}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/BRS/13", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/BRS/BRS_013_R_DE_LG.png"},
  "EVS/76": {"name": "Pumpkaboo", "species": "Pumpkaboo", "type": "Psychic", "hp": 60, "stage": 0, "weakness": "Darkness", "resistance": "Fighting", "retreat": 2, "attacks": [{"name": "Stampede", "cost": "CC", "damage": 20}], "kind": "pokemon", "ability": "Pumpkin Pit", "source": "https://limitlesstcg.com/cards/EVS/76", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/EVS/EVS_076_R_DE_LG.png"},
  "LOR/118": {"name": "Drapion V", "species": "Drapion V", "type": "Darkness", "hp": 210, "stage": 0, "weakness": "Fighting", "resistance": "none", "retreat": 2, "attacks": [{"name": "Dynamic Tail", "cost": "CCCC", "damage": 190}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "ability": "Wild Style", "source": "https://limitlesstcg.com/cards/LOR/118", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/LOR/LOR_118_R_DE_LG.png"},
  "CRE/145": {"name": "Klara", "rule": "Klara", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/CRE/145", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/CRE/CRE_145_R_DE_LG.png"},
  "PR-SW/167": {"name": "Professor Burnet", "rule": "Professor Burnet", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/SP/167", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SP/SP_167_R_DE_LG.png"},
  "SIT/153": {"name": "Capturing Aroma", "rule": "Capturing Aroma", "kind": "Item", "source": "https://limitlesstcg.com/cards/SIT/153", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SIT/SIT_153_R_DE_LG.png"},
  "PAL/183": {"name": "Great Ball", "rule": "Great Ball", "kind": "Item", "source": "https://limitlesstcg.com/cards/PAL/183", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAL/PAL_183_R_DE_LG.png"},
  "SVI/178": {"name": "Mesagoza", "rule": "Mesagoza", "kind": "Stadium", "source": "https://limitlesstcg.com/cards/SVI/178", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_178_R_DE_LG.png"},
  "LOR/171": {"name": "Gift Energy", "rule": "Gift Energy", "kind": "Special Energy", "type": "Colorless", "source": "https://limitlesstcg.com/cards/LOR/171", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/LOR/LOR_171_R_DE_LG.png"},
  "SIT/169": {"name": "V Guard Energy", "rule": "V Guard Energy", "kind": "Special Energy", "type": "Colorless", "source": "https://limitlesstcg.com/cards/SIT/169", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SIT/SIT_169_R_DE_LG.png"},
  "PAF/90": {"name": "Technical Machine: Crisis Punch", "rule": "Technical Machine: Crisis Punch", "kind": "Tool", "attacks": [{"name": "Crisis Punch", "cost": "CCC", "damage": 280}], "source": "https://limitlesstcg.com/cards/PAF/90", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAF/PAF_090_R_DE_LG.png"},
  "SVI/167": {"name": "Beach Court", "rule": "Beach Court", "kind": "Stadium", "source": "https://limitlesstcg.com/cards/SVI/167", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_167_R_DE_LG.png"},
  "BRS/122": {"name": "Arceus V", "species": "Arceus V", "type": "Colorless", "hp": 220, "stage": 0, "weakness": "Fighting", "resistance": "none", "retreat": 2, "attacks": [{"name": "Trinity Charge", "cost": "CC", "damage": 0}, {"name": "Power Edge", "cost": "CCC", "damage": 130}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/BRS/122", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/BRS/BRS_122_R_DE_LG.png"},
  "BRS/123": {"name": "Arceus VSTAR", "species": "Arceus VSTAR", "type": "Colorless", "hp": 280, "stage": 1, "weakness": "Fighting", "resistance": "none", "retreat": 2, "attacks": [{"name": "Trinity Nova", "cost": "CCC", "damage": 200}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "evolvesFrom": "Arceus V", "ability": "Starbirth", "source": "https://limitlesstcg.com/cards/BRS/123", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/BRS/BRS_123_R_DE_LG.png"},
  "SVI/40": {"name": "Charcadet", "species": "Charcadet", "type": "Fire", "hp": 70, "stage": 0, "weakness": "Water", "resistance": "none", "retreat": 1, "attacks": [{"name": "Heat Blast", "cost": "RRC", "damage": 60}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/SVI/40", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_040_R_DE_LG.png"},
  "SVI/41": {"name": "Armarouge", "species": "Armarouge", "type": "Fire", "hp": 130, "stage": 1, "weakness": "Water", "resistance": "none", "retreat": 2, "attacks": [{"name": "Flame Cannon", "cost": "RRC", "damage": 90}], "kind": "pokemon", "evolvesFrom": "Charcadet", "ability": "Fire Off", "source": "https://limitlesstcg.com/cards/SVI/41", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_041_R_DE_LG.png"},
  "ASR/27": {"name": "Radiant Heatran", "species": "Radiant Heatran", "type": "Fire", "hp": 160, "stage": 0, "weakness": "Water", "resistance": "none", "retreat": 3, "attacks": [{"name": "Raging Blast", "cost": "RCC", "damage": 0}], "kind": "pokemon", "ruleBox": true, "source": "https://limitlesstcg.com/cards/ASR/27", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_027_R_DE_LG.png"},
  "LOR/27": {"name": "Delphox V", "species": "Delphox V", "type": "Fire", "hp": 210, "stage": 0, "weakness": "Water", "resistance": "none", "retreat": 2, "attacks": [{"name": "Eerie Glow", "cost": "R", "damage": 0}, {"name": "Magical Fire", "cost": "RRC", "damage": 120}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/LOR/27", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/LOR/LOR_027_R_DE_LG.png"},
  "FST/41": {"name": "Heatmor", "species": "Heatmor", "type": "Fire", "hp": 110, "stage": 0, "weakness": "Water", "resistance": "none", "retreat": 2, "attacks": [{"name": "Flame Cloak", "cost": "R", "damage": 20}, {"name": "Exciting Flame", "cost": "RRC", "damage": 90}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/FST/41", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/FST/FST_041_R_DE_LG.png"},
  "PAR/89": {"name": "Iron Valiant ex", "species": "Iron Valiant ex", "type": "Psychic", "hp": 220, "stage": 0, "weakness": "Metal", "resistance": "none", "retreat": 2, "attacks": [{"name": "Laser Blade", "cost": "PPC", "damage": 200}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "ability": "Tachyon Bits", "future": true, "source": "https://limitlesstcg.com/cards/PAR/89", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAR/PAR_089_R_DE_LG.png"},
  "BRS/22": {"name": "Entei V", "species": "Entei V", "type": "Fire", "hp": 230, "stage": 0, "weakness": "Water", "resistance": "none", "retreat": 3, "attacks": [{"name": "Burning Rondo", "cost": "RC", "damage": 20}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "ability": "Fleet-Footed", "source": "https://limitlesstcg.com/cards/BRS/22", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/BRS/BRS_022_R_DE_LG.png"},
  "TEF/149": {"name": "Future Booster Energy Capsule", "rule": "Future Booster Energy Capsule", "kind": "Tool", "source": "https://limitlesstcg.com/cards/TEF/149", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/TEF/TEF_149_R_DE_LG.png"},
  "CEL/3": {"name": "Kyogre", "species": "Kyogre", "type": "Water", "hp": 130, "stage": 0, "weakness": "Lightning", "resistance": "none", "retreat": 3, "attacks": [{"name": "Aqua Storm", "cost": "WWC", "damage": 0}, {"name": "Surf", "cost": "WWCC", "damage": 120}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/CEL/3", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/CEL/CEL_003_R_DE_LG.png"},
  "PR-SW/154": {"name": "Dragonite V", "species": "Dragonite V", "type": "Dragon", "hp": 230, "stage": 0, "weakness": "none", "resistance": "none", "retreat": 3, "attacks": [{"name": "Shred", "cost": "CC", "damage": 50}, {"name": "Dragon Gale", "cost": "WWL", "damage": 250}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/SP/154", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SP/SP_154_R_DE_LG.png"},
  "LOR/137": {"name": "Pidgeot V", "species": "Pidgeot V", "type": "Colorless", "hp": 210, "stage": 0, "weakness": "Lightning", "resistance": "Fighting", "retreat": 1, "attacks": [{"name": "Flight Surf", "cost": "CCC", "damage": 80}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "ability": "Vanishing Wings", "source": "https://limitlesstcg.com/cards/LOR/137", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/LOR/LOR_137_R_DE_LG.png"},
  "LOR/71": {"name": "Mawile", "species": "Mawile", "type": "Psychic", "hp": 90, "stage": 0, "weakness": "Metal", "resistance": "none", "retreat": 1, "attacks": [{"name": "Tempting Trap", "cost": "C", "damage": 0}, {"name": "Bite", "cost": "PCC", "damage": 90}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/LOR/71", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/LOR/LOR_071_R_DE_LG.png"},
  "EVS/6": {"name": "Tropius", "species": "Tropius", "type": "Grass", "hp": 110, "stage": 0, "weakness": "Fire", "resistance": "none", "retreat": 1, "attacks": [{"name": "Rally Back", "cost": "GC", "damage": 30}, {"name": "Solar Beam", "cost": "GGC", "damage": 100}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/EVS/6", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/EVS/EVS_006_R_DE_LG.png"},
  "EVS/152": {"name": "Raihan", "rule": "Raihan", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/EVS/152", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/EVS/EVS_152_R_DE_LG.png"},
  "ASR/152": {"name": "Supereffective Glasses", "rule": "Supereffective Glasses", "kind": "Tool", "source": "https://limitlesstcg.com/cards/ASR/152", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_152_R_DE_LG.png"},
  "ASR/60": {"name": "Ralts", "species": "Ralts", "type": "Psychic", "hp": 70, "stage": 0, "weakness": "Darkness", "resistance": "Fighting", "retreat": 1, "attacks": [{"name": "Teleportation Burst", "cost": "P", "damage": 10}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/ASR/60", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_060_R_DE_LG.png"},
  "SIT/68": {"name": "Kirlia", "species": "Kirlia", "type": "Psychic", "hp": 80, "stage": 1, "weakness": "Metal", "resistance": "none", "retreat": 2, "attacks": [{"name": "Slap", "cost": "PC", "damage": 30}], "kind": "pokemon", "evolvesFrom": "Ralts", "ability": "Refinement", "source": "https://limitlesstcg.com/cards/SIT/68", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SIT/SIT_068_R_DE_LG.png"},
  "CRE/60": {"name": "Kirlia", "species": "Kirlia", "type": "Psychic", "hp": 80, "stage": 1, "weakness": "Metal", "resistance": "none", "retreat": 1, "attacks": [{"name": "Mirage Step", "cost": "P", "damage": 0}], "kind": "pokemon", "evolvesFrom": "Ralts", "source": "https://limitlesstcg.com/cards/CRE/60", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/CRE/CRE_060_R_DE_LG.png"},
  "SVI/86": {"name": "Gardevoir ex", "species": "Gardevoir ex", "type": "Psychic", "hp": 310, "stage": 2, "weakness": "Darkness", "resistance": "Fighting", "retreat": 2, "attacks": [{"name": "Miracle Force", "cost": "PPC", "damage": 190}], "kind": "pokemon", "evolvesFrom": "Kirlia", "ruleBox": true, "prizeValue": 2, "ability": "Psychic Embrace", "source": "https://limitlesstcg.com/cards/SVI/86", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_086_R_DE_LG.png"},
  "CRE/61": {"name": "Gardevoir", "species": "Gardevoir", "type": "Psychic", "hp": 140, "stage": 2, "weakness": "Metal", "resistance": "none", "retreat": 2, "attacks": [{"name": "Brainwave", "cost": "CCC", "damage": 60}], "kind": "pokemon", "evolvesFrom": "Kirlia", "ability": "Shining Arcana", "source": "https://limitlesstcg.com/cards/CRE/61", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/CRE/CRE_061_R_DE_LG.png"},
  "CEL/16": {"name": "Zacian V", "species": "Zacian V", "type": "Psychic", "hp": 220, "stage": 0, "weakness": "Metal", "resistance": "none", "retreat": 2, "attacks": [{"name": "Storm Slash", "cost": "CCC", "damage": 60}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "ability": "Roar of the Sword", "source": "https://limitlesstcg.com/cards/CEL/16", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/CEL/CEL_016_R_DE_LG.png"},
  "PAR/86": {"name": "Scream Tail", "species": "Scream Tail", "type": "Psychic", "hp": 90, "stage": 0, "weakness": "Darkness", "resistance": "Fighting", "retreat": 1, "attacks": [{"name": "Slap", "cost": "P", "damage": 30}, {"name": "Roaring Scream", "cost": "PC", "damage": 0}], "kind": "pokemon", "ancient": true, "source": "https://limitlesstcg.com/cards/PAR/86", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAR/PAR_086_R_DE_LG.png"},
  "LOR/74": {"name": "Cresselia", "species": "Cresselia", "type": "Psychic", "hp": 120, "stage": 0, "weakness": "Darkness", "resistance": "Fighting", "retreat": 1, "attacks": [{"name": "Moonglow Reverse", "cost": "P", "damage": 0}, {"name": "Lunar Blast", "cost": "PPC", "damage": 110}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/LOR/74", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/LOR/LOR_074_R_DE_LG.png"},
  "SIT/167": {"name": "Worker", "rule": "Worker", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/SIT/167", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SIT/SIT_167_R_DE_LG.png"},
  "CRE/130": {"name": "Avery", "rule": "Avery", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/CRE/130", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/CRE/CRE_130_R_DE_LG.png"},
  "PAR/171": {"name": "Professor Turo's Scenario", "rule": "Professor Turo's Scenario", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/PAR/171", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAR/PAR_171_R_DE_LG.png"},
  "CRE/140": {"name": "Fog Crystal", "rule": "Fog Crystal", "kind": "Item", "source": "https://limitlesstcg.com/cards/CRE/140", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/CRE/CRE_140_R_DE_LG.png"},
  "PAL/192": {"name": "Reversal Energy", "rule": "Reversal Energy", "type": "Colorless", "kind": "Special Energy", "source": "https://limitlesstcg.com/cards/PAL/192", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAL/PAL_192_R_DE_LG.png"},
  "PAR/124": {"name": "Roaring Moon ex", "species": "Roaring Moon ex", "type": "Darkness", "hp": 230, "stage": 0, "weakness": "Grass", "resistance": "none", "retreat": 2, "attacks": [{"name": "Frenzied Gouging", "cost": "DDC", "damage": 0}, {"name": "Calamity Storm", "cost": "DDC", "damage": 100}], "kind": "pokemon", "ancient": true, "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/PAR/124", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAR/PAR_124_R_DE_LG.png"},
  "CRE/97": {"name": "Galarian Moltres V", "species": "Galarian Moltres V", "type": "Darkness", "hp": 220, "stage": 0, "weakness": "Grass", "resistance": "none", "retreat": 2, "attacks": [{"name": "Aura Burn", "cost": "DDC", "damage": 190}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "ability": "Direflame Wings", "source": "https://limitlesstcg.com/cards/CRE/97", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/CRE/CRE_097_R_DE_LG.png"},
  "PAR/121": {"name": "Morpeko", "species": "Morpeko", "type": "Darkness", "hp": 70, "stage": 0, "weakness": "Grass", "resistance": "none", "retreat": 1, "attacks": [{"name": "Energizer Wheel", "cost": "DD", "damage": 70}], "kind": "pokemon", "ability": "In a Hungry Hurry", "source": "https://limitlesstcg.com/cards/PAR/121", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAR/PAR_121_R_DE_LG.png"},
  "PAR/170": {"name": "Professor Sada's Vitality", "rule": "Professor Sada's Vitality", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/PAR/170", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAR/PAR_170_R_DE_LG.png"},
  "SVI/173": {"name": "Energy Switch", "rule": "Energy Switch", "kind": "Item", "source": "https://limitlesstcg.com/cards/SVI/173", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_173_R_DE_LG.png"},
  "SVI/187": {"name": "Pokémon Catcher", "rule": "Pokémon Catcher", "kind": "Item", "source": "https://limitlesstcg.com/cards/SVI/187", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_187_R_DE_LG.png"},
  "ASR/156": {"name": "Trekking Shoes", "rule": "Trekking Shoes", "kind": "Item", "source": "https://limitlesstcg.com/cards/ASR/156", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_156_R_DE_LG.png"},
  "SIT/155": {"name": "Emergency Jelly", "rule": "Emergency Jelly", "kind": "Tool", "source": "https://limitlesstcg.com/cards/SIT/155", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SIT/SIT_155_R_DE_LG.png"},
  "TEF/140": {"name": "Ancient Booster Energy Capsule", "rule": "Ancient Booster Energy Capsule", "kind": "Tool", "source": "https://limitlesstcg.com/cards/TEF/140", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/TEF/TEF_140_R_DE_LG.png"},
  "SVE/7": {"name": "Darkness Energy", "rule": "Darkness Energy", "type": "Darkness", "kind": "Basic Energy", "source": "https://limitlesstcg.com/cards/SVE/7", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVE/SVE_007_R_DE_LG.png"},
  "SVI/81": {"name": "Miraidon ex", "species": "Miraidon ex", "type": "Lightning", "hp": 220, "stage": 0, "weakness": "Fighting", "resistance": "none", "retreat": 1, "attacks": [{"name": "Photon Blaster", "cost": "LLC", "damage": 220}], "kind": "pokemon", "ability": "Tandem Unit", "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/SVI/81", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_081_R_DE_LG.png"},
  "EVS/54": {"name": "Mareep", "species": "Mareep", "type": "Lightning", "hp": 60, "stage": 0, "weakness": "Fighting", "resistance": "none", "retreat": 1, "attacks": [{"name": "Rear Kick", "cost": "C", "damage": 10}, {"name": "Electro Ball", "cost": "LC", "damage": 30}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/EVS/54", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/EVS/EVS_054_R_DE_LG.png"},
  "EVS/55": {"name": "Flaaffy", "species": "Flaaffy", "type": "Lightning", "hp": 90, "stage": 1, "weakness": "Fighting", "resistance": "none", "retreat": 2, "attacks": [{"name": "Electro Ball", "cost": "LLC", "damage": 50}], "kind": "pokemon", "evolvesFrom": "Mareep", "ability": "Dynamotor", "source": "https://limitlesstcg.com/cards/EVS/55", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/EVS/EVS_055_R_DE_LG.png"},
  "PAR/70": {"name": "Iron Hands ex", "species": "Iron Hands ex", "type": "Lightning", "hp": 230, "stage": 0, "weakness": "Fighting", "resistance": "none", "retreat": 4, "attacks": [{"name": "Arm Press", "cost": "LLC", "damage": 160}, {"name": "Amp You Very Much", "cost": "LCCC", "damage": 120}], "kind": "pokemon", "future": true, "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/PAR/70", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAR/PAR_070_R_DE_LG.png"},
  "BRS/45": {"name": "Raichu V", "species": "Raichu V", "type": "Lightning", "hp": 200, "stage": 0, "weakness": "Fighting", "resistance": "none", "retreat": 1, "attacks": [{"name": "Fast Charge", "cost": "L", "damage": 0}, {"name": "Dynamic Spark", "cost": "LL", "damage": 0}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/BRS/45", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/BRS/BRS_045_R_DE_LG.png"},
  "BRS/48": {"name": "Raikou V", "species": "Raikou V", "type": "Lightning", "hp": 200, "stage": 0, "weakness": "Fighting", "resistance": "none", "retreat": 1, "attacks": [{"name": "Lightning Rondo", "cost": "LC", "damage": 20}], "kind": "pokemon", "ability": "Fleet-Footed", "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/BRS/48", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/BRS/BRS_048_R_DE_LG.png"},
  "PGO/29": {"name": "Zapdos", "species": "Zapdos", "type": "Lightning", "hp": 120, "stage": 0, "weakness": "Fighting", "resistance": "none", "retreat": 2, "attacks": [{"name": "Electric Ball", "cost": "LLC", "damage": 110}], "kind": "pokemon", "ability": "Lightning Symbol", "source": "https://limitlesstcg.com/cards/PGO/29", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PGO/PGO_029_R_DE_LG.png"},
  "PAL/169": {"name": "Squawkabilly ex", "species": "Squawkabilly ex", "type": "Colorless", "hp": 160, "stage": 0, "weakness": "Lightning", "resistance": "Fighting", "retreat": 1, "attacks": [{"name": "Motivate", "cost": "C", "damage": 20}], "kind": "pokemon", "ability": "Squawk and Seize", "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/PAL/169", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAL/PAL_169_R_DE_LG.png"},
  "MEW/151": {"name": "Mew ex", "species": "Mew ex", "type": "Psychic", "hp": 180, "stage": 0, "weakness": "Darkness", "resistance": "Fighting", "retreat": 0, "attacks": [{"name": "Genome Hacking", "cost": "CCC", "damage": 0}], "kind": "pokemon", "ability": "Restart", "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/MEW/151", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/MEW/MEW_151_R_DE_LG.png"},
  "CRE/150": {"name": "Peony", "rule": "Peony", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/CRE/150", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/CRE/CRE_150_R_DE_LG.png"},
  "SVI/170": {"name": "Electric Generator", "rule": "Electric Generator", "kind": "Item", "source": "https://limitlesstcg.com/cards/SVI/170", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_170_R_DE_LG.png"},
  "SVI/174": {"name": "Exp. Share", "rule": "Exp. Share", "kind": "Tool", "source": "https://limitlesstcg.com/cards/SVI/174", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_174_R_DE_LG.png"},
  "SVE/4": {"name": "Lightning Energy", "rule": "Lightning Energy", "type": "Lightning", "kind": "Basic Energy", "source": "https://limitlesstcg.com/cards/SVE/4", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVE/SVE_004_R_DE_LG.png"},
  "PAF/7": {"name": "Charmander", "species": "Charmander", "type": "Fire", "hp": 70, "stage": 0, "weakness": "Water", "resistance": "none", "retreat": 1, "attacks": [{"name": "Blazing Destruction", "cost": "R", "damage": 0}, {"name": "Steady Firebreathing", "cost": "RR", "damage": 30}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/PAF/7", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAF/PAF_007_R_DE_LG.png"},
  "OBF/26": {"name": "Charmander", "species": "Charmander", "type": "Fire", "hp": 60, "stage": 0, "weakness": "Water", "resistance": "none", "retreat": 1, "attacks": [{"name": "Heat Tackle", "cost": "R", "damage": 30}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/OBF/26", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/OBF/OBF_026_R_DE_LG.png"},
  "PR-SV/47": {"name": "Charmander", "species": "Charmander", "type": "Fire", "hp": 70, "stage": 0, "weakness": "Water", "resistance": "none", "retreat": 1, "attacks": [{"name": "Ember", "cost": "RR", "damage": 40}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/SVP/47", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVP/SVP_047_R_DE_LG.png"},
  "PAF/8": {"name": "Charmeleon", "species": "Charmeleon", "type": "Fire", "hp": 90, "stage": 1, "weakness": "Water", "resistance": "none", "retreat": 2, "attacks": [{"name": "Combustion", "cost": "RR", "damage": 50}], "kind": "pokemon", "evolvesFrom": "Charmander", "ability": "Flare Veil", "source": "https://limitlesstcg.com/cards/PAF/8", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAF/PAF_008_R_DE_LG.png"},
  "OBF/125": {"name": "Charizard ex", "species": "Charizard ex", "type": "Darkness", "hp": 330, "stage": 2, "weakness": "Grass", "resistance": "none", "retreat": 2, "attacks": [{"name": "Burning Darkness", "cost": "RR", "damage": 180}], "kind": "pokemon", "evolvesFrom": "Charmeleon", "ruleBox": true, "prizeValue": 2, "tera": true, "ability": "Infernal Reign", "source": "https://limitlesstcg.com/cards/OBF/125", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/OBF/OBF_125_R_DE_LG.png"},
  "MEW/16": {"name": "Pidgey", "species": "Pidgey", "type": "Colorless", "hp": 50, "stage": 0, "weakness": "Lightning", "resistance": "Fighting", "retreat": 1, "attacks": [{"name": "Call for Family", "cost": "C", "damage": 0}, {"name": "Tackle", "cost": "CC", "damage": 20}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/MEW/16", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/MEW/MEW_016_R_DE_LG.png"},
  "OBF/164": {"name": "Pidgeot ex", "species": "Pidgeot ex", "type": "Colorless", "hp": 280, "stage": 2, "weakness": "Lightning", "resistance": "Fighting", "retreat": 0, "attacks": [{"name": "Blustery Wind", "cost": "CC", "damage": 120}], "kind": "pokemon", "evolvesFrom": "Pidgeotto", "ruleBox": true, "prizeValue": 2, "ability": "Quick Search", "source": "https://limitlesstcg.com/cards/OBF/164", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/OBF/OBF_164_R_DE_LG.png"},
  "CRZ/20": {"name": "Radiant Charizard", "species": "Radiant Charizard", "type": "Fire", "hp": 160, "stage": 0, "weakness": "Water", "resistance": "none", "retreat": 3, "attacks": [{"name": "Combustion Blast", "cost": "RCCCC", "damage": 250}], "kind": "pokemon", "ruleBox": true, "ability": "Excited Heart", "source": "https://limitlesstcg.com/cards/CRZ/20", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/CRZ/CRZ_020_R_DE_LG.png"},
  "CEL/11": {"name": "Mew", "species": "Mew", "type": "Psychic", "hp": 60, "stage": 0, "weakness": "Darkness", "resistance": "Fighting", "retreat": 1, "attacks": [{"name": "Psyshot", "cost": "PC", "damage": 30}], "kind": "pokemon", "ability": "Mysterious Tail", "source": "https://limitlesstcg.com/cards/CEL/11", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/CEL/CEL_011_R_DE_LG.png"},
  "PAR/126": {"name": "Jirachi", "species": "Jirachi", "type": "Metal", "hp": 70, "stage": 0, "weakness": "Fire", "resistance": "Grass", "retreat": 1, "attacks": [{"name": "Charge Energy", "cost": "C", "damage": 0}], "kind": "pokemon", "ability": "Stellar Veil", "source": "https://limitlesstcg.com/cards/PAR/126", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAR/PAR_126_R_DE_LG.png"},
  "BRS/41": {"name": "Manaphy", "species": "Manaphy", "type": "Water", "hp": 70, "stage": 0, "weakness": "Lightning", "resistance": "none", "retreat": 1, "attacks": [{"name": "Rain Splash", "cost": "W", "damage": 20}], "kind": "pokemon", "ability": "Wave Veil", "source": "https://limitlesstcg.com/cards/BRS/41", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/BRS/BRS_041_R_DE_LG.png"},
  "LOR/58": {"name": "Rotom V", "species": "Rotom V", "type": "Lightning", "hp": 190, "stage": 0, "weakness": "Fighting", "resistance": "none", "retreat": 1, "attacks": [{"name": "Scrap Short", "cost": "LL", "damage": 40}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "ability": "Instant Charge", "source": "https://limitlesstcg.com/cards/LOR/58", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/LOR/LOR_058_R_DE_LG.png"},
  "BRS/40": {"name": "Lumineon V", "species": "Lumineon V", "type": "Water", "hp": 170, "stage": 0, "weakness": "Lightning", "resistance": "none", "retreat": 1, "attacks": [{"name": "Aqua Return", "cost": "WCC", "damage": 120}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "ability": "Luminous Sign", "source": "https://limitlesstcg.com/cards/BRS/40", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/BRS/BRS_040_R_DE_LG.png"},
  "OBF/186": {"name": "Arven", "rule": "Arven", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/OBF/186", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/OBF/OBF_186_R_DE_LG.png"},
  "SVI/189": {"name": "Professor's Research", "rule": "Professor's Research", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/SVI/189", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_189_R_DE_LG.png"},
  "BST/129": {"name": "Level Ball", "rule": "Level Ball", "kind": "Item", "source": "https://limitlesstcg.com/cards/BST/129", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/BST/BST_129_R_DE_LG.png"},
  "SVI/197": {"name": "Vitality Band", "rule": "Vitality Band", "kind": "Tool", "source": "https://limitlesstcg.com/cards/SVI/197", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_197_R_DE_LG.png"},
  "CRE/143": {"name": "Justified Gloves", "rule": "Justified Gloves", "kind": "Tool", "source": "https://limitlesstcg.com/cards/CRE/143", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/CRE/CRE_143_R_DE_LG.png"},
  "BRS/137": {"name": "Collapsed Stadium", "rule": "Collapsed Stadium", "kind": "Stadium", "source": "https://limitlesstcg.com/cards/BRS/137", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/BRS/BRS_137_R_DE_LG.png"},
  "PAL/171": {"name": "Artazon", "rule": "Artazon", "kind": "Stadium", "source": "https://limitlesstcg.com/cards/PAL/171", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAL/PAL_171_R_DE_LG.png"},
  "SVE/2": {"name": "Fire Energy", "type": "Fire", "kind": "Basic Energy", "source": "https://limitlesstcg.com/cards/SVE/2", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVE/SVE_002_R_DE_LG.png"},
  "PAL/61": {"name": "Chien-Pao ex", "species": "Chien-Pao ex", "type": "Water", "hp": 220, "stage": 0, "weakness": "Metal", "resistance": "none", "retreat": 2, "attacks": [{"name": "Hail Blade", "cost": "WW", "damage": 0}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "ability": "Shivery Chill", "source": "https://limitlesstcg.com/cards/PAL/61", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAL/PAL_061_R_DE_LG.png"},
  "PAL/57": {"name": "Frigibax", "species": "Frigibax", "type": "Water", "hp": 60, "stage": 0, "weakness": "Metal", "resistance": "none", "retreat": 1, "attacks": [{"name": "Tackle", "cost": "WC", "damage": 30}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/PAL/57", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAL/PAL_057_R_DE_LG.png"},
  "PAL/58": {"name": "Frigibax", "species": "Frigibax", "type": "Water", "hp": 70, "stage": 0, "weakness": "Metal", "resistance": "none", "retreat": 2, "attacks": [{"name": "Chilly", "cost": "W", "damage": 10}, {"name": "Bite", "cost": "WWC", "damage": 50}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/PAL/58", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAL/PAL_058_R_DE_LG.png"},
  "PAL/60": {"name": "Baxcalibur", "species": "Baxcalibur", "type": "Water", "hp": 160, "stage": 2, "weakness": "Metal", "resistance": "none", "retreat": 2, "attacks": [{"name": "Buster Tail", "cost": "WWC", "damage": 130}], "kind": "pokemon", "evolvesFrom": "Arctibax", "ability": "Super Cold", "source": "https://limitlesstcg.com/cards/PAL/60", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAL/PAL_060_R_DE_LG.png"},
  "CRZ/111": {"name": "Bidoof", "species": "Bidoof", "type": "Colorless", "hp": 60, "stage": 0, "weakness": "Fighting", "resistance": "none", "retreat": 1, "attacks": [{"name": "Hyper Fang", "cost": "CC", "damage": 30}], "kind": "pokemon", "ability": "Carefree Countenance", "source": "https://limitlesstcg.com/cards/CRZ/111", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/CRZ/CRZ_111_R_DE_LG.png"},
  "ASR/147": {"name": "Irida", "rule": "Irida", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/ASR/147", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_147_R_DE_LG.png"},
  "PAL/189": {"name": "Superior Energy Retrieval", "rule": "Superior Energy Retrieval", "kind": "Item", "source": "https://limitlesstcg.com/cards/PAL/189", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAL/PAL_189_R_DE_LG.png"},
  "FST/230": {"name": "Cross Switcher", "rule": "Cross Switcher", "kind": "Item", "source": "https://limitlesstcg.com/cards/FST/230", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/FST/FST_230_R_DE_LG.png"},
  "ASR/136": {"name": "Canceling Cologne", "rule": "Canceling Cologne", "kind": "Item", "source": "https://limitlesstcg.com/cards/ASR/136", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_136_R_DE_LG.png"},
  "PAR/163": {"name": "Earthen Vessel", "rule": "Earthen Vessel", "kind": "Item", "source": "https://limitlesstcg.com/cards/PAR/163", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAR/PAR_163_R_DE_LG.png"},
  "PGO/68": {"name": "PokéStop", "rule": "PokéStop", "kind": "Stadium", "source": "https://limitlesstcg.com/cards/PGO/68", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PGO/PGO_068_R_DE_LG.png"},
  "LOR/79": {
    "name": "Comfey",
    "species": "Comfey",
    "type": "Psychic",
    "hp": 70,
    "stage": 0,
    "weakness": "Metal",
    "resistance": "none",
    "retreat": 1,
    "ability": "Flower Selecting",
    "attacks": [
      {
        "name": "Spinning Attack",
        "cost": "PC",
        "damage": 30
      }
    ],
    "kind": "pokemon",
    "source": "https://limitlesstcg.com/cards/LOR/79",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/LOR/LOR_079_R_DE_LG.png"
  },
  "LOR/50": {
    "name": "Cramorant",
    "species": "Cramorant",
    "type": "Water",
    "hp": 110,
    "stage": 0,
    "weakness": "Lightning",
    "resistance": "none",
    "retreat": 1,
    "ability": "Lost Provisions",
    "attacks": [
      {
        "name": "Spit Innocently",
        "cost": "WWC",
        "damage": 110
      }
    ],
    "kind": "pokemon",
    "source": "https://limitlesstcg.com/cards/LOR/50",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/LOR/LOR_050_R_DE_LG.png"
  },
  "LOR/70": {
    "name": "Sableye",
    "species": "Sableye",
    "type": "Psychic",
    "hp": 80,
    "stage": 0,
    "weakness": "Darkness",
    "resistance": "Fighting",
    "retreat": 1,
    "attacks": [
      {
        "name": "Lost Mine",
        "cost": "P",
        "damage": 0
      }
    ],
    "kind": "pokemon",
    "source": "https://limitlesstcg.com/cards/LOR/70",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/LOR/LOR_070_R_DE_LG.png"
  },
  "LOR/131": {
    "name": "Giratina VSTAR",
    "species": "Giratina",
    "type": "Dragon",
    "hp": 280,
    "stage": 1,
    "evolvesFrom": "Giratina V",
    "weakness": "none",
    "resistance": "none",
    "retreat": 2,
    "ruleBox": true,
    "prizeValue": 2,
    "attacks": [
      {
        "name": "Lost Impact",
        "cost": "GPC",
        "damage": 280
      },
      {
        "name": "Star Requiem",
        "cost": "GP",
        "damage": 0
      }
    ],
    "kind": "pokemon",
    "source": "https://limitlesstcg.com/cards/LOR/131",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/LOR/LOR_131_R_DE_LG.png"
  },
  "LOR/155": {
    "name": "Colress's Experiment",
    "rule": "Colress's Experiment",
    "kind": "Supporter",
    "source": "https://limitlesstcg.com/cards/LOR/155",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/LOR/LOR_155_R_DE_LG.png"
  },
  "LOR/163": {
    "name": "Mirage Gate",
    "rule": "Mirage Gate",
    "kind": "Item",
    "source": "https://limitlesstcg.com/cards/LOR/163",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/LOR/LOR_163_R_DE_LG.png"
  },
  "FST/185": {
    "name": "Genesect V",
    "species": "Genesect V",
    "type": "Metal",
    "hp": 190,
    "stage": 0,
    "weakness": "Fire",
    "resistance": "Grass",
    "retreat": 2,
    "ability": "Fusion Strike System",
    "fusionStrike": true,
    "ruleBox": true,
    "prizeValue": 2,
    "kind": "pokemon",
    "attacks": [
      {
        "name": "Techno Blast",
        "cost": "MMC",
        "damage": 210
      }
    ],
    "source": "https://limitlesstcg.com/cards/FST/185",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/FST/FST_185_R_DE_LG.png"
  },
  "FST/114": {
    "name": "Mew VMAX",
    "species": "Mew VMAX",
    "evolvesFrom": "Mew V",
    "type": "Psychic",
    "hp": 310,
    "stage": 1,
    "weakness": "Darkness",
    "resistance": "Fighting",
    "retreat": 0,
    "fusionStrike": true,
    "ruleBox": true,
    "prizeValue": 3,
    "kind": "pokemon",
    "attacks": [
      {
        "name": "Cross Fusion Strike",
        "cost": "CC",
        "damage": 0
      },
      {
        "name": "Max Miracle",
        "cost": "PP",
        "damage": 130
      }
    ],
    "source": "https://limitlesstcg.com/cards/FST/114",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/FST/FST_114_R_DE_LG.png"
  },
  "FST/113": {
    "name": "Mew V",
    "species": "Mew V",
    "type": "Psychic",
    "hp": 180,
    "stage": 0,
    "weakness": "Darkness",
    "resistance": "Fighting",
    "retreat": 0,
    "fusionStrike": true,
    "ruleBox": true,
    "prizeValue": 2,
    "kind": "pokemon",
    "attacks": [
      {
        "name": "Energy Mix",
        "cost": "P",
        "damage": 0
      },
      {
        "name": "Psychic Leap",
        "cost": "PC",
        "damage": 70
      }
    ],
    "source": "https://limitlesstcg.com/cards/FST/113",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/FST/FST_113_R_DE_LG.png"
  },
  "FST/124": {
    "name": "Meloetta",
    "species": "Meloetta",
    "type": "Psychic",
    "hp": 90,
    "stage": 0,
    "weakness": "Darkness",
    "resistance": "Fighting",
    "retreat": 1,
    "fusionStrike": true,
    "kind": "pokemon",
    "attacks": [
      {
        "name": "Melodious Echo",
        "cost": "PC",
        "damage": 0
      }
    ],
    "source": "https://limitlesstcg.com/cards/FST/124",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/FST/FST_124_R_DE_LG.png"
  },
  "FST/244": {
    "name": "Fusion Strike Energy",
    "rule": "Fusion Strike Energy",
    "kind": "Special Energy",
    "type": "Colorless",
    "source": "https://limitlesstcg.com/cards/FST/244",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/FST/FST_244_R_DE_LG.png"
  },
  "BRS/151": {
    "name": "Double Turbo Energy",
    "rule": "Double Turbo Energy",
    "kind": "Special Energy",
    "type": "Colorless",
    "source": "https://limitlesstcg.com/cards/BRS/151",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/BRS/BRS_151_R_DE_LG.png"
  },
  "FST/236": {
    "name": "Power Tablet",
    "rule": "Power Tablet",
    "kind": "Item",
    "source": "https://limitlesstcg.com/cards/FST/236",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/FST/FST_236_R_DE_LG.png"
  },
  "FST/233": {
    "name": "Elesa's Sparkle",
    "rule": "Elesa's Sparkle",
    "kind": "Supporter",
    "source": "https://limitlesstcg.com/cards/FST/233",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/FST/FST_233_R_DE_LG.png"
  },
  "LOR/130": {
    "name": "Giratina V",
    "species": "Giratina V",
    "type": "Dragon",
    "hp": 220,
    "stage": 0,
    "weakness": "none",
    "resistance": "none",
    "retreat": 2,
    "attacks": [
      {
        "name": "Abyss Seeking",
        "cost": "C",
        "damage": 0
      },
      {
        "name": "Shred",
        "cost": "GPC",
        "damage": 160
      }
    ],
    "kind": "pokemon",
    "ruleBox": true,
    "prizeValue": 2,
    "source": "https://limitlesstcg.com/cards/LOR/130",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/LOR/LOR_130_R_DE_LG.png"
  },
  "ASR/46": {
    "name": "Radiant Greninja",
    "species": "Radiant Greninja",
    "type": "Water",
    "hp": 130,
    "stage": 0,
    "weakness": "Lightning",
    "resistance": "none",
    "retreat": 1,
    "attacks": [
      {
        "name": "Moonlight Shuriken",
        "cost": "WWC",
        "damage": 90
      }
    ],
    "kind": "pokemon",
    "ability": "Concealed Cards",
    "ruleBox": true,
    "prizeValue": 1,
    "source": "https://limitlesstcg.com/cards/ASR/46",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_046_R_DE_LG.png"
  },
  "PAL/89": {
    "name": "Spiritomb",
    "species": "Spiritomb",
    "type": "Psychic",
    "hp": 60,
    "stage": 0,
    "weakness": "Darkness",
    "resistance": "Fighting",
    "retreat": 1,
    "attacks": [
      {
        "name": "Fade Out",
        "cost": "C",
        "damage": 10
      }
    ],
    "kind": "pokemon",
    "ability": "Fettered in Misfortune",
    "source": "https://limitlesstcg.com/cards/PAL/89",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAL/PAL_089_R_DE_LG.png"
  },
  "PAL/172": {
    "name": "Boss's Orders",
    "rule": "Boss's Orders",
    "kind": "Supporter",
    "source": "https://limitlesstcg.com/cards/PAL/172",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAL/PAL_172_R_DE_LG.png"
  },
  "ASR/150": {
    "name": "Roxanne",
    "rule": "Roxanne",
    "kind": "Supporter",
    "source": "https://limitlesstcg.com/cards/ASR/150",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_150_R_DE_LG.png"
  },
  "FST/225": {
    "name": "Battle VIP Pass",
    "rule": "Battle VIP Pass",
    "kind": "Item",
    "source": "https://limitlesstcg.com/cards/FST/225",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/FST/FST_225_R_DE_LG.png"
  },
  "SVI/181": {
    "name": "Nest Ball",
    "rule": "Nest Ball",
    "kind": "Item",
    "source": "https://limitlesstcg.com/cards/SVI/181",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_181_R_DE_LG.png"
  },
  "PAL/188": {
    "name": "Super Rod",
    "rule": "Super Rod",
    "kind": "Item",
    "source": "https://limitlesstcg.com/cards/PAL/188",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAL/PAL_188_R_DE_LG.png"
  },
  "PAR/160": {
    "name": "Counter Catcher",
    "rule": "Counter Catcher",
    "kind": "Item",
    "source": "https://limitlesstcg.com/cards/PAR/160",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAR/PAR_160_R_DE_LG.png"
  },
  "ASR/154": {
    "name": "Switch Cart",
    "rule": "Switch Cart",
    "kind": "Item",
    "source": "https://limitlesstcg.com/cards/ASR/154",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_154_R_DE_LG.png"
  },
  "CRE/148": {
    "name": "Path to the Peak",
    "rule": "Path to the Peak",
    "kind": "Stadium",
    "source": "https://limitlesstcg.com/cards/CRE/148",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/CRE/CRE_148_R_DE_LG.png"
  },
  "SVE/5": {
    "name": "Psychic Energy",
    "rule": "Psychic Energy",
    "kind": "Basic Energy",
    "type": "Psychic",
    "source": "https://limitlesstcg.com/cards/SVE/5",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVE/SVE_005_R_DE_LG.png"
  },
  "SVE/1": {
    "name": "Grass Energy",
    "rule": "Grass Energy",
    "kind": "Basic Energy",
    "type": "Grass",
    "source": "https://limitlesstcg.com/cards/SVE/1",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVE/SVE_001_R_DE_LG.png"
  },
  "SVE/3": {
    "name": "Water Energy",
    "rule": "Water Energy",
    "kind": "Basic Energy",
    "type": "Water",
    "source": "https://limitlesstcg.com/cards/SVE/3",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVE/SVE_003_R_DE_LG.png"
  },
  "PAL/190": {
    "name": "Jet Energy",
    "rule": "Jet Energy",
    "kind": "Special Energy",
    "type": "Colorless",
    "source": "https://limitlesstcg.com/cards/PAL/190",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAL/PAL_190_R_DE_LG.png"
  },
  "SVI/176": {
    "name": "Judge",
    "rule": "Judge",
    "kind": "Supporter",
    "source": "https://limitlesstcg.com/cards/SVI/176",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_176_R_DE_LG.png"
  },
  "PAL/185": {
    "name": "Iono",
    "rule": "Iono",
    "kind": "Supporter",
    "source": "https://limitlesstcg.com/cards/PAL/185",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAL/PAL_185_R_DE_LG.png"
  },
  "FST/229": {
    "name": "Cram-o-matic",
    "rule": "Cram-o-matic",
    "kind": "Item",
    "source": "https://limitlesstcg.com/cards/FST/229",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/FST/FST_229_R_DE_LG.png"
  },
  "SVI/196": {
    "name": "Ultra Ball",
    "rule": "Ultra Ball",
    "kind": "Item",
    "source": "https://limitlesstcg.com/cards/SVI/196",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_196_R_DE_LG.png"
  },
  "LOR/162": {
    "name": "Lost Vacuum",
    "rule": "Lost Vacuum",
    "kind": "Item",
    "source": "https://limitlesstcg.com/cards/LOR/162",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/LOR/LOR_162_R_DE_LG.png"
  },
  "BST/125": {
    "name": "Escape Rope",
    "rule": "Escape Rope",
    "kind": "Item",
    "source": "https://limitlesstcg.com/cards/BST/125",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/BST/BST_125_R_DE_LG.png"
  },
  "ASR/141": {
    "name": "Feather Ball",
    "rule": "Feather Ball",
    "kind": "Item",
    "source": "https://limitlesstcg.com/cards/ASR/141",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_141_R_DE_LG.png"
  },
  "SVI/182": {
    "name": "Pal Pad",
    "rule": "Pal Pad",
    "kind": "Item",
    "source": "https://limitlesstcg.com/cards/SVI/182",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_182_R_DE_LG.png"
  },
  "SIT/156": {
    "name": "Forest Seal Stone",
    "rule": "Forest Seal Stone",
    "kind": "Tool",
    "source": "https://limitlesstcg.com/cards/SIT/156",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SIT/SIT_156_R_DE_LG.png",
    "ability": "Star Alchemy"
  },
  "LOR/154": {
    "name": "Box of Disaster",
    "rule": "Box of Disaster",
    "kind": "Tool",
    "source": "https://limitlesstcg.com/cards/LOR/154",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/LOR/LOR_154_R_DE_LG.png"
  },
  "PAL/176": {
    "name": "Choice Belt",
    "rule": "Choice Belt",
    "kind": "Tool",
    "source": "https://limitlesstcg.com/cards/PAL/176",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAL/PAL_176_R_DE_LG.png"
  },
  "LOR/161": {
    "name": "Lost City",
    "rule": "Lost City",
    "kind": "Stadium",
    "source": "https://limitlesstcg.com/cards/LOR/161",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/LOR/LOR_161_R_DE_LG.png"
  },
  "BRS/44": {
    "name": "Eiscue",
    "species": "Eiscue",
    "type": "Water",
    "hp": 110,
    "stage": 0,
    "weakness": "Metal",
    "resistance": "none",
    "retreat": 1,
    "fusionStrike": true,
    "kind": "pokemon",
    "attacks": [
      {
        "name": "Block Slider",
        "cost": "WC",
        "damage": 0
      },
      {
        "name": "Icicle Missile",
        "cost": "WWC",
        "damage": 100
      }
    ],
    "source": "https://limitlesstcg.com/cards/BRS/44",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/BRS/BRS_044_R_DE_LG.png"
  },
  "ASR/146": {
    "name": "Hisuian Heavy Ball",
    "rule": "Hisuian Heavy Ball",
    "kind": "Item",
    "source": "https://limitlesstcg.com/cards/ASR/146",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_146_R_DE_LG.png"
  },
  "PAR/177": {
    "name": "Technical Machine: Devolution",
    "rule": "Technical Machine: Devolution",
    "kind": "Tool",
    "attacks": [
      {
        "name": "Devolution",
        "cost": "C",
        "damage": 0
      }
    ],
    "source": "https://limitlesstcg.com/cards/PAR/177",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAR/PAR_177_R_DE_LG.png"
  },
  "OBF/196": {
    "name": "Town Store",
    "rule": "Town Store",
    "kind": "Stadium",
    "source": "https://limitlesstcg.com/cards/OBF/196",
    "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/OBF/OBF_196_R_DE_LG.png"
  }
,
  "PAR/88": {"name": "Gimmighoul", "species": "Gimmighoul", "type": "Psychic", "hp": 70, "stage": 0, "weakness": "Darkness", "resistance": "Fighting", "retreat": 2, "attacks": [{"name": "Continuous Coin Toss", "cost": "C", "damage": 20}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/PAR/88", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAR/PAR_088_R_DE_LG.png"},
  "PAR/87": {"name": "Gimmighoul", "species": "Gimmighoul", "type": "Psychic", "hp": 50, "stage": 0, "weakness": "Darkness", "resistance": "Fighting", "retreat": 1, "attacks": [{"name": "Call for Family", "cost": "C", "damage": 0}, {"name": "Corkscrew Punch", "cost": "CC", "damage": 20}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/PAR/87", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAR/PAR_087_R_DE_LG.png"},
  "PAR/139": {"name": "Gholdengo ex", "species": "Gholdengo ex", "type": "Metal", "hp": 260, "stage": 1, "weakness": "Fire", "resistance": "Grass", "retreat": 2, "attacks": [{"name": "Make It Rain", "cost": "M", "damage": 0}], "kind": "pokemon", "evolvesFrom": "Gimmighoul", "ability": "Coin Bonus", "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/PAR/139", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAR/PAR_139_R_DE_LG.png"},
  "ASR/39": {"name": "Origin Forme Palkia V", "species": "Origin Forme Palkia V", "type": "Water", "hp": 220, "stage": 0, "weakness": "Lightning", "resistance": "none", "retreat": 2, "attacks": [{"name": "Rule the Region", "cost": "W", "damage": 0}, {"name": "Hydro Break", "cost": "WWC", "damage": 200}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/ASR/39", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_039_R_DE_LG.png"},
  "ASR/40": {"name": "Origin Forme Palkia VSTAR", "species": "Origin Forme Palkia VSTAR", "type": "Water", "hp": 280, "stage": 1, "weakness": "Lightning", "resistance": "none", "retreat": 2, "attacks": [{"name": "Subspace Swell", "cost": "WW", "damage": 60}], "kind": "pokemon", "evolvesFrom": "Origin Forme Palkia V", "ability": "Star Portal", "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/ASR/40", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_040_R_DE_LG.png"},
  "CRE/45": {"name": "Ice Rider Calyrex V", "species": "Ice Rider Calyrex V", "type": "Water", "hp": 210, "stage": 0, "weakness": "Metal", "resistance": "none", "retreat": 2, "attacks": [{"name": "Pierce", "cost": "W", "damage": 40}, {"name": "Glacial Lance", "cost": "WWC", "damage": 200}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/CRE/45", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/CRE/CRE_045_R_DE_LG.png"},
  "CRE/46": {"name": "Ice Rider Calyrex VMAX", "species": "Ice Rider Calyrex VMAX", "type": "Water", "hp": 320, "stage": 1, "weakness": "Metal", "resistance": "none", "retreat": 2, "attacks": [{"name": "Ride of the High King", "cost": "CC", "damage": 10}, {"name": "Max Lance", "cost": "WW", "damage": 10}], "kind": "pokemon", "evolvesFrom": "Ice Rider Calyrex V", "ruleBox": true, "prizeValue": 3, "source": "https://limitlesstcg.com/cards/CRE/46", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/CRE/CRE_046_R_DE_LG.png"},
  "EVS/31": {"name": "Suicune V", "species": "Suicune V", "type": "Water", "hp": 210, "stage": 0, "weakness": "Lightning", "resistance": "none", "retreat": 2, "attacks": [{"name": "Blizzard Rondo", "cost": "WC", "damage": 20}], "kind": "pokemon", "ability": "Fleet-Footed", "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/EVS/31", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/EVS/EVS_031_R_DE_LG.png"},
  "SIT/36": {"name": "Articuno", "species": "Articuno", "type": "Water", "hp": 110, "stage": 0, "weakness": "Metal", "resistance": "none", "retreat": 1, "attacks": [{"name": "Ice Wing", "cost": "W", "damage": 20}, {"name": "Wild Freeze", "cost": "WW", "damage": 70}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/SIT/36", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SIT/SIT_036_R_DE_LG.png"},
  "CRE/146": {"name": "Melony", "rule": "Melony", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/CRE/146", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/CRE/CRE_146_R_DE_LG.png"},
  "SVI/171": {"name": "Energy Retrieval", "rule": "Energy Retrieval", "kind": "Item", "source": "https://limitlesstcg.com/cards/SVI/171", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_171_R_DE_LG.png"},
  "OBF/189": {"name": "Letter of Encouragement", "rule": "Letter of Encouragement", "kind": "Item", "source": "https://limitlesstcg.com/cards/OBF/189", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/OBF/OBF_189_R_DE_LG.png"},
  "SVE/8": {"name": "Metal Energy", "rule": "Metal Energy", "kind": "Basic Energy", "type": "Metal", "source": "https://limitlesstcg.com/cards/SVE/8", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVE/SVE_008_R_DE_LG.png"}
,
  "SVI/87": {"name": "Shuppet", "species": "Shuppet", "type": "Psychic", "hp": 60, "stage": 0, "weakness": "Darkness", "resistance": "Fighting", "retreat": 1, "attacks": [{"name": "Enveloping Shadow", "cost": "P", "damage": 10}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/SVI/87", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_087_R_DE_LG.png"},
  "SVI/88": {"name": "Banette ex", "species": "Banette ex", "type": "Psychic", "hp": 250, "stage": 1, "weakness": "Darkness", "resistance": "Fighting", "retreat": 2, "attacks": [{"name": "Everlasting Darkness", "cost": "P", "damage": 30}, {"name": "Poltergeist", "cost": "PC", "damage": 0}], "kind": "pokemon", "evolvesFrom": "Shuppet", "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/SVI/88", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_088_R_DE_LG.png"},
  "LOR/73": {"name": "Banette", "species": "Banette", "type": "Psychic", "hp": 100, "stage": 1, "weakness": "Darkness", "resistance": "Fighting", "retreat": 1, "attacks": [{"name": "Spooky Shot", "cost": "PP", "damage": 50}], "kind": "pokemon", "evolvesFrom": "Shuppet", "ability": "Puppet Offering", "source": "https://limitlesstcg.com/cards/LOR/73", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/LOR/LOR_073_R_DE_LG.png"},
  "SIT/67": {"name": "Ralts", "species": "Ralts", "type": "Psychic", "hp": 60, "stage": 0, "weakness": "Metal", "resistance": "none", "retreat": 1, "attacks": [{"name": "Memory Skip", "cost": "P", "damage": 10, "lockAttack": true}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/SIT/67", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SIT/SIT_067_R_DE_LG.png"},
  "SIT/59": {"name": "Radiant Alakazam", "species": "Radiant Alakazam", "type": "Psychic", "hp": 130, "stage": 0, "weakness": "Darkness", "resistance": "Fighting", "retreat": 2, "attacks": [{"name": "Mind Ruler", "cost": "PC", "damage": 0}], "kind": "pokemon", "ability": "Painful Spoons", "ruleBox": true, "prizeValue": 1, "source": "https://limitlesstcg.com/cards/SIT/59", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SIT/SIT_059_R_DE_LG.png"},
  "FST/128": {"name": "Dreepy", "species": "Dreepy", "type": "Psychic", "hp": 60, "stage": 0, "weakness": "Darkness", "resistance": "Fighting", "retreat": 1, "attacks": [{"name": "Infestation", "cost": "P", "damage": 10}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/FST/128", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/FST/FST_128_R_DE_LG.png"},
  "PAL/175": {"name": "Calamitous Wasteland", "rule": "Calamitous Wasteland", "kind": "Stadium", "source": "https://limitlesstcg.com/cards/PAL/175", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAL/PAL_175_R_DE_LG.png"}
,
  "PAR/105": {"name": "Klawf", "species": "Klawf", "type": "Fighting", "hp": 120, "stage": 0, "weakness": "Grass", "resistance": "none", "retreat": 3, "attacks": [{"name": "Unhinged Scissors", "cost": "CC", "damage": 30}, {"name": "Boiled Press", "cost": "FF", "damage": 80}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/PAR/105", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAR/PAR_105_R_DE_LG.png"},
  "PR-SW/294": {"name": "Hisuian Electrode V", "species": "Hisuian Electrode V", "type": "Grass", "hp": 210, "stage": 0, "weakness": "Fire", "resistance": "none", "retreat": 1, "attacks": [{"name": "Tantrum Blast", "cost": "", "damage": 0}, {"name": "Solar Shot", "cost": "GC", "damage": 120}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/SP/294", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SP/SP_294_R_DE_LG.png"},
  "PAR/123": {"name": "Brute Bonnet", "species": "Brute Bonnet", "type": "Darkness", "hp": 120, "stage": 0, "weakness": "Grass", "resistance": "none", "retreat": 3, "attacks": [{"name": "Rampaging Hammer", "cost": "DDC", "damage": 120}], "kind": "pokemon", "ability": "Toxic Powder", "source": "https://limitlesstcg.com/cards/PAR/123", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAR/PAR_123_R_DE_LG.png", "ancient": true},
  "LOR/123": {"name": "Radiant Hisuian Sneasler", "species": "Radiant Hisuian Sneasler", "type": "Darkness", "hp": 130, "stage": 0, "weakness": "Fighting", "resistance": "none", "retreat": 1, "attacks": [{"name": "Poison Jab", "cost": "DCC", "damage": 90}], "kind": "pokemon", "ability": "Poison Peak", "ruleBox": true, "prizeValue": 1, "source": "https://limitlesstcg.com/cards/LOR/123", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/LOR/LOR_123_R_DE_LG.png"},
  "ASR/118": {"name": "Regidrago", "species": "Regidrago", "type": "Dragon", "hp": 130, "stage": 0, "weakness": "none", "resistance": "none", "retreat": 3, "attacks": [{"name": "Giant Fangs", "cost": "GRC", "damage": 160}], "kind": "pokemon", "ability": "Dragon's Hoard", "source": "https://limitlesstcg.com/cards/ASR/118", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_118_R_DE_LG.png"},
  "EVS/124": {"name": "Regidrago", "species": "Regidrago", "type": "Dragon", "hp": 130, "stage": 0, "weakness": "none", "resistance": "none", "retreat": 3, "attacks": [{"name": "Hammer In", "cost": "CC", "damage": 30}, {"name": "Dragon Energy", "cost": "GGR", "damage": 240}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/EVS/124", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/EVS/EVS_124_R_DE_LG.png"},
  "ASR/130": {"name": "Regigigas", "species": "Regigigas", "type": "Colorless", "hp": 150, "stage": 0, "weakness": "Fighting", "resistance": "none", "retreat": 4, "attacks": [{"name": "Gigaton Break", "cost": "CCCCC", "damage": 150}], "kind": "pokemon", "ability": "Ancient Wisdom", "source": "https://limitlesstcg.com/cards/ASR/130", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_130_R_DE_LG.png"},
  "ASR/75": {"name": "Regirock", "species": "Regirock", "type": "Fighting", "hp": 130, "stage": 0, "weakness": "Grass", "resistance": "none", "retreat": 3, "attacks": [{"name": "Regi Gate", "cost": "C", "damage": 0}, {"name": "Giga Impact", "cost": "FFC", "damage": 140}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/ASR/75", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_075_R_DE_LG.png"},
  "EVS/60": {"name": "Regieleki", "species": "Regieleki", "type": "Lightning", "hp": 120, "stage": 0, "weakness": "Fighting", "resistance": "none", "retreat": 2, "attacks": [{"name": "Static Shock", "cost": "C", "damage": 20}, {"name": "Teraspark", "cost": "LLC", "damage": 120}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/EVS/60", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/EVS/EVS_060_R_DE_LG.png"},
  "ASR/108": {"name": "Registeel", "species": "Registeel", "type": "Metal", "hp": 130, "stage": 0, "weakness": "Fire", "resistance": "Grass", "retreat": 3, "attacks": [{"name": "Regi Gate", "cost": "C", "damage": 0}, {"name": "Heavy Slam", "cost": "MMC", "damage": 220}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/ASR/108", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_108_R_DE_LG.png"},
  "ASR/37": {"name": "Regice", "species": "Regice", "type": "Water", "hp": 130, "stage": 0, "weakness": "Metal", "resistance": "none", "retreat": 3, "attacks": [{"name": "Regi Gate", "cost": "C", "damage": 0}, {"name": "Blizzard Bind", "cost": "WWC", "damage": 100}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/ASR/37", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_037_R_DE_LG.png"},
  "ASR/151": {"name": "Spicy Seasoned Curry", "rule": "Spicy Seasoned Curry", "kind": "Item", "source": "https://limitlesstcg.com/cards/ASR/151", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_151_R_DE_LG.png"},
  "PAR/159": {"name": "Ancient Booster Energy Capsule", "rule": "Ancient Booster Energy Capsule", "kind": "Tool", "source": "https://limitlesstcg.com/cards/PAR/159", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAR/PAR_159_R_DE_LG.png"},
  "SIT/164": {"name": "Serena", "rule": "Serena", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/SIT/164", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SIT/SIT_164_R_DE_LG.png"},
  "SVE/6": {"name": "Fighting Energy", "rule": "Fighting Energy", "kind": "Basic Energy", "type": "Fighting", "source": "https://limitlesstcg.com/cards/SVE/6", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVE/SVE_006_R_DE_LG.png"}
,
  "FST/78": {"name": "Inteleon V", "species": "Inteleon V", "type": "Water", "hp": 200, "stage": 0, "weakness": "Lightning", "resistance": "none", "retreat": 2, "attacks": [{"name": "Surf", "cost": "WC", "damage": 40}, {"name": "Aqua Bullet", "cost": "WWC", "damage": 120}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/FST/78", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/FST/FST_078_R_DE_LG.png", "rapidStrike": true},
  "FST/79": {"name": "Inteleon VMAX", "species": "Inteleon VMAX", "type": "Water", "hp": 320, "stage": 1, "weakness": "Lightning", "resistance": "none", "retreat": 2, "attacks": [{"name": "G-Max Spiral", "cost": "WC", "damage": 70}], "kind": "pokemon", "evolvesFrom": "Inteleon V", "ability": "Double Gunner", "ruleBox": true, "prizeValue": 3, "source": "https://limitlesstcg.com/cards/FST/79", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/FST/FST_079_R_DE_LG.png", "rapidStrike": true},
  "BST/87": {"name": "Rapid Strike Urshifu V", "species": "Rapid Strike Urshifu V", "type": "Fighting", "hp": 220, "stage": 0, "weakness": "Psychic", "resistance": "none", "retreat": 2, "attacks": [{"name": "Strafe", "cost": "F", "damage": 30}, {"name": "Hundred Furious Blows", "cost": "FFC", "damage": 150}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/BST/87", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/BST/BST_087_R_DE_LG.png", "rapidStrike": true},
  "BST/88": {"name": "Rapid Strike Urshifu VMAX", "species": "Rapid Strike Urshifu VMAX", "type": "Fighting", "hp": 330, "stage": 1, "weakness": "Psychic", "resistance": "none", "retreat": 2, "attacks": [{"name": "Gale Thrust", "cost": "F", "damage": 30}, {"name": "G-Max Rapid Flow", "cost": "FFC", "damage": 0}], "kind": "pokemon", "evolvesFrom": "Rapid Strike Urshifu V", "ruleBox": true, "prizeValue": 3, "source": "https://limitlesstcg.com/cards/BST/88", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/BST/BST_088_R_DE_LG.png", "rapidStrike": true},
  "BST/36": {"name": "Remoraid", "species": "Remoraid", "type": "Water", "hp": 60, "stage": 0, "weakness": "Lightning", "resistance": "none", "retreat": 1, "attacks": [{"name": "Water Gun", "cost": "W", "damage": 10}, {"name": "Sharp Fin", "cost": "CC", "damage": 20}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/BST/36", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/BST/BST_036_R_DE_LG.png", "rapidStrike": true},
  "PAR/33": {"name": "Remoraid", "species": "Remoraid", "type": "Water", "hp": 70, "stage": 0, "weakness": "Lightning", "resistance": "none", "retreat": 1, "attacks": [{"name": "Sprinkle Water", "cost": "C", "damage": 10}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/PAR/33", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAR/PAR_033_R_DE_LG.png"},
  "BST/37": {"name": "Octillery", "species": "Octillery", "type": "Water", "hp": 110, "stage": 1, "weakness": "Lightning", "resistance": "none", "retreat": 2, "attacks": [{"name": "Waterfall", "cost": "WCC", "damage": 50}], "kind": "pokemon", "evolvesFrom": "Remoraid", "ability": "Rapid Strike Search", "source": "https://limitlesstcg.com/cards/BST/37", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/BST/BST_037_R_DE_LG.png", "rapidStrike": true},
  "EVS/83": {"name": "Medicham V", "species": "Medicham V", "type": "Fighting", "hp": 210, "stage": 0, "weakness": "Psychic", "resistance": "none", "retreat": 2, "attacks": [{"name": "Yoga Loop", "cost": "CC", "damage": 0}, {"name": "Smash Uppercut", "cost": "FCC", "damage": 100}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/EVS/83", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/EVS/EVS_083_R_DE_LG.png", "rapidStrike": true},
  "BST/138": {"name": "Tower of Waters", "rule": "Tower of Waters", "kind": "Stadium", "source": "https://limitlesstcg.com/cards/BST/138", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/BST/BST_138_R_DE_LG.png", "rapidStrike": true},
  "BST/140": {"name": "Rapid Strike Energy", "rule": "Rapid Strike Energy", "kind": "Special Energy", "type": "Water", "source": "https://limitlesstcg.com/cards/BST/140", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/BST/BST_140_R_DE_LG.png", "rapidStrike": true}
,
  "EVS/102": {"name": "Zorua", "species": "Zorua", "type": "Darkness", "hp": 70, "stage": 0, "weakness": "Grass", "resistance": "none", "retreat": 1, "attacks": [{"name": "Rear Kick", "cost": "CC", "damage": 30}], "kind": "pokemon", "source": "https://limitlesstcg.com/cards/EVS/102", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/EVS/EVS_102_R_DE_LG.png"},
  "EVS/103": {"name": "Zoroark", "species": "Zoroark", "type": "Darkness", "hp": 120, "stage": 1, "weakness": "Grass", "resistance": "none", "retreat": 2, "attacks": [{"name": "Night Daze", "cost": "CC", "damage": 70}], "kind": "pokemon", "evolvesFrom": "Zorua", "ability": "Phantom Transformation", "source": "https://limitlesstcg.com/cards/EVS/103", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/EVS/EVS_103_R_DE_LG.png"},
  "ASR/62": {"name": "Gallade", "species": "Gallade", "type": "Psychic", "hp": 160, "stage": 2, "weakness": "Darkness", "resistance": "Fighting", "retreat": 2, "attacks": [{"name": "Swirling Slice", "cost": "PCC", "damage": 160}], "kind": "pokemon", "evolvesFrom": "Kirlia", "ability": "Buddy Catch", "source": "https://limitlesstcg.com/cards/ASR/62", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_062_R_DE_LG.png"},
  "PAF/12": {"name": "Camerupt", "species": "Camerupt", "type": "Fire", "hp": 130, "stage": 1, "weakness": "Water", "resistance": "none", "retreat": 3, "attacks": [{"name": "Super Singe", "cost": "R", "damage": 0}, {"name": "Cinder Cannon", "cost": "RRC", "damage": 120}], "kind": "pokemon", "evolvesFrom": "Numel", "source": "https://limitlesstcg.com/cards/PAF/12", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAF/PAF_012_R_DE_LG.png"},
  "EVS/120": {"name": "Flapple", "species": "Flapple", "type": "Dragon", "hp": 80, "stage": 1, "weakness": "none", "resistance": "none", "retreat": 1, "attacks": [{"name": "Acidic Mucus", "cost": "C", "damage": 0}, {"name": "Fighting Tackle", "cost": "GR", "damage": 80}], "kind": "pokemon", "evolvesFrom": "Applin", "source": "https://limitlesstcg.com/cards/EVS/120", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/EVS/EVS_120_R_DE_LG.png"},
  "ASR/85": {"name": "Kleavor", "species": "Kleavor", "type": "Fighting", "hp": 140, "stage": 1, "weakness": "Grass", "resistance": "none", "retreat": 2, "attacks": [{"name": "Rout", "cost": "CC", "damage": 10}, {"name": "Rocky Tackle", "cost": "FCC", "damage": 150}], "kind": "pokemon", "evolvesFrom": "Scyther", "source": "https://limitlesstcg.com/cards/ASR/85", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_085_R_DE_LG.png"},
  "PGO/20": {"name": "Slowbro", "species": "Slowbro", "type": "Water", "hp": 120, "stage": 1, "weakness": "Lightning", "resistance": "none", "retreat": 3, "attacks": [{"name": "Tumbling Tackle", "cost": "C", "damage": 20}, {"name": "Twilight Inspiration", "cost": "CC", "damage": 0}], "kind": "pokemon", "evolvesFrom": "Slowpoke", "source": "https://limitlesstcg.com/cards/PGO/20", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PGO/PGO_020_R_DE_LG.png"},
  "ASR/96": {"name": "Mightyena", "species": "Mightyena", "type": "Darkness", "hp": 110, "stage": 1, "weakness": "Grass", "resistance": "none", "retreat": 2, "attacks": [{"name": "Wild Tackle", "cost": "CCC", "damage": 160}], "kind": "pokemon", "evolvesFrom": "Poochyena", "ability": "Hustle Bark", "source": "https://limitlesstcg.com/cards/ASR/96", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_096_R_DE_LG.png"},
  "SVI/57": {"name": "Wugtrio", "species": "Wugtrio", "type": "Water", "hp": 90, "stage": 1, "weakness": "Lightning", "resistance": "none", "retreat": 2, "attacks": [{"name": "Headbutt", "cost": "W", "damage": 30}, {"name": "Undersea Tunnel", "cost": "CCC", "damage": 0}], "kind": "pokemon", "evolvesFrom": "Wiglett", "source": "https://limitlesstcg.com/cards/SVI/57", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_057_R_DE_LG.png"},
  "SVI/29": {"name": "Scovillain", "species": "Scovillain", "type": "Grass", "hp": 110, "stage": 1, "weakness": "Fire", "resistance": "none", "retreat": 1, "attacks": [{"name": "Hot Bite", "cost": "C", "damage": 20}, {"name": "Super Spicy Breath", "cost": "GCC", "damage": 90}], "kind": "pokemon", "evolvesFrom": "Capsakid", "source": "https://limitlesstcg.com/cards/SVI/29", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_029_R_DE_LG.png"},
  "LOR/153": {"name": "Arezu", "rule": "Arezu", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/LOR/153", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/LOR/LOR_153_R_DE_LG.png"},
  "LOR/167": {"name": "Thorton", "rule": "Thorton", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/LOR/167", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/LOR/LOR_167_R_DE_LG.png"},
  "BRS/138": {"name": "Cynthia's Ambition", "rule": "Cynthia's Ambition", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/BRS/138", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/BRS/BRS_138_R_DE_LG.png"},
  "EVS/164": {"name": "Zinnia's Resolve", "rule": "Zinnia's Resolve", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/EVS/164", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/EVS/EVS_164_R_DE_LG.png"},
  "PGO/55": {"name": "Snorlax", "species": "Snorlax", "type": "Colorless", "hp": 150, "stage": 0, "weakness": "Fighting", "resistance": "none", "retreat": 4, "attacks": [{"name": "Collapse", "cost": "CCCC", "damage": 150}], "kind": "pokemon", "ability": "Block", "source": "https://limitlesstcg.com/cards/PGO/55", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PGO/PGO_055_R_DE_LG.png"},
  "ASR/50": {"name": "Luxray V", "species": "Luxray", "type": "Lightning", "hp": 210, "stage": 0, "weakness": "Fighting", "resistance": "none", "retreat": 1, "attacks": [{"name": "Fang Snipe", "cost": "CC", "damage": 30}, {"name": "Radiating Pulse", "cost": "LLC", "damage": 120}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/ASR/50", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_050_R_DE_LG.png"},
  "PAL/40": {"name": "Chi-Yu ex", "species": "Chi-Yu", "type": "Fire", "hp": 190, "stage": 0, "weakness": "Water", "resistance": "none", "retreat": 1, "attacks": [{"name": "Jealously Singe", "cost": "R", "damage": 0}, {"name": "Flame Surge", "cost": "RR", "damage": 100}], "kind": "pokemon", "ruleBox": true, "prizeValue": 2, "source": "https://limitlesstcg.com/cards/PAL/40", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAL/PAL_040_R_DE_LG.png"},
  "PAL/97": {"name": "Mimikyu", "species": "Mimikyu", "type": "Psychic", "hp": 70, "stage": 0, "weakness": "Metal", "resistance": "none", "retreat": 1, "attacks": [{"name": "Ghost Eye", "cost": "PC", "damage": 0}], "kind": "pokemon", "ability": "Safeguard", "source": "https://limitlesstcg.com/cards/PAL/97", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAL/PAL_097_R_DE_LG.png"},
  "SVI/183": {"name": "Penny", "rule": "Penny", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/SVI/183", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_183_R_DE_LG.png"},
  "MEW/160": {"name": "Erika's Invitation", "rule": "Erika's Invitation", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/MEW/160", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/MEW/MEW_160_R_DE_LG.png"},
  "LOR/164": {"name": "Miss Fortune Sisters", "rule": "Miss Fortune Sisters", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/LOR/164", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/LOR/LOR_164_R_DE_LG.png"},
  "ASR/138": {"name": "Cyllene", "rule": "Cyllene", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/ASR/138", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/ASR/ASR_138_R_DE_LG.png"},
  "FST/241": {"name": "Sidney", "rule": "Sidney", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/FST/241", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/FST/FST_241_R_DE_LG.png"},
  "PAL/182": {"name": "Giacomo", "rule": "Giacomo", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/PAL/182", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAL/PAL_182_R_DE_LG.png"},
  "BST/123": {"name": "Cheryl", "rule": "Cheryl", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/BST/123", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/BST/BST_123_R_DE_LG.png"},
  "CRE/149": {"name": "Peonia", "rule": "Peonia", "kind": "Supporter", "source": "https://limitlesstcg.com/cards/CRE/149", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/CRE/CRE_149_R_DE_LG.png"},
  "PAL/173": {"name": "Bravery Charm", "rule": "Bravery Charm", "kind": "Tool", "source": "https://limitlesstcg.com/cards/PAL/173", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAL/PAL_173_R_DE_LG.png"},
  "PAR/162": {"name": "Defiance Vest", "rule": "Defiance Vest", "kind": "Tool", "source": "https://limitlesstcg.com/cards/PAR/162", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/PAR/PAR_162_R_DE_LG.png"},
  "SVI/169": {"name": "Defiance Band", "rule": "Defiance Band", "kind": "Tool", "source": "https://limitlesstcg.com/cards/SVI/169", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/SVI/SVI_169_R_DE_LG.png"},
  "EVS/161": {"name": "Stormy Mountains", "rule": "Stormy Mountains", "kind": "Stadium", "source": "https://limitlesstcg.com/cards/EVS/161", "image": "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/EVS/EVS_161_R_DE_LG.png"}
};
