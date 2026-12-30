// Private curated collection: exactly the 23 user-supplied lists.
// Print references are transcribed, not independently verified. No player names.
const raw = [
['mew-fusion-strike','mew-vmax','Mew VMAX','Fusion Strike','Malaysia Regional League Vol.3',3,[13,40,7],
"4 Mew V FST 113;3 Mew VMAX FST 114;4 Genesect V FST 185;1 Meloetta FST 124;1 Eiscue BRS 44",
"2 Elesa's Sparkle FST 233;2 Boss's Orders PAL 172;1 Judge SVI 176;1 Iono PAL 185;4 Power Tablet FST 236;4 Battle VIP Pass FST 225;4 Ultra Ball SVI 196;3 Cram-o-matic FST 229;3 Lost Vacuum LOR 162;2 Escape Rope BST 125;1 Switch SVI 194;1 Pal Pad SVI 182;1 Hisuian Heavy Ball ASR 146;1 Nest Ball SVI 181;3 Forest Seal Stone SIT 156;2 Box of Disaster LOR 154;1 Choice Belt PAL 176;1 Technical Machine: Devolution PAR 177;2 Path to the Peak CRE 148;1 Town Store OBF 196",
"4 Fusion Strike Energy FST 244;3 Double Turbo Energy BRS 151"],
['roaring-moon','roaring-moon','Roaring Moon ex','Turbo','Regional Vancouver',13,[10,40,10],
"4 Roaring Moon ex PAR 124;2 Galarian Moltres V CRE 97;1 Mew ex MEW 151;1 Squawkabilly ex PAL 169;1 Radiant Greninja ASR 46;1 Morpeko PAR 121",
"3 Professor Sada's Vitality PAR 170;2 Professor's Research SVI 189;1 Iono PAL 185;1 Boss's Orders PAL 172;4 Battle VIP Pass FST 225;4 Energy Switch SVI 173;4 Dark Patch ASR 139;3 Pokémon Catcher SVI 187;3 Ultra Ball SVI 196;2 Trekking Shoes ASR 156;2 Earthen Vessel PAR 163;2 Switch Cart ASR 154;1 Escape Rope BST 125;1 Pal Pad SVI 182;1 Forest Seal Stone SIT 156;1 Emergency Jelly SIT 155;1 Ancient Booster Energy Capsule TEF 140;3 PokéStop PGO 68;1 Town Store OBF 196",
"8 Darkness Energy SVE 7;2 Water Energy SVE 3"],
['miraidon-flaaffy','miraidon','Miraidon ex','Flaaffy','Malaysia Regional League Vol.3',16,[12,33,15],
"2 Miraidon ex SVI 81;2 Mareep EVS 54;2 Flaaffy EVS 55;1 Iron Hands ex PAR 70;1 Raichu V BRS 45;1 Raikou V BRS 48;1 Zapdos PGO 29;1 Squawkabilly ex PAL 169;1 Mew ex MEW 151",
"3 Boss's Orders PAL 172;3 Professor's Research SVI 189;3 Judge SVI 176;1 Arven OBF 186;1 Peony CRE 150;4 Electric Generator SVI 170;3 Ultra Ball SVI 196;2 Nest Ball SVI 181;2 Lost Vacuum LOR 162;2 Escape Rope BST 125;1 Switch SVI 194;1 Super Rod PAL 188;2 Exp. Share SVI 174;1 Forest Seal Stone SIT 156;1 Technical Machine: Devolution PAR 177;3 Path to the Peak CRE 148",
"14 Lightning Energy SVE 4;1 Double Turbo Energy BRS 151"],
['gardevoir','gardevoir','Gardevoir ex','Standard','Regional Vancouver',3,[19,29,12],
"4 Ralts ASR 60;3 Kirlia SIT 68;1 Kirlia CRE 60;2 Gardevoir ex SVI 86;2 Gardevoir CRE 61;1 Zacian V CEL 16;1 Scream Tail PAR 86;1 Cresselia LOR 74;1 Manaphy BRS 41;1 Radiant Greninja ASR 46;1 Lumineon V BRS 40;1 Jirachi PAR 126",
"4 Iono PAL 185;1 Worker SIT 167;1 Avery CRE 130;1 Boss's Orders PAL 172;1 Professor Turo's Scenario PAR 171;4 Level Ball BST 129;4 Ultra Ball SVI 196;3 Fog Crystal CRE 140;3 Super Rod PAL 188;2 Counter Catcher PAR 160;1 Rare Candy SVI 191;1 Nest Ball SVI 181;1 Pal Pad SVI 182;1 Collapsed Stadium BRS 137;1 Artazon PAL 171",
"10 Psychic Energy SVE 5;2 Reversal Energy PAL 192"],
['giratina-lost-zone','lost-box','Lost Box','Giratina','Regional Vancouver',7,[14,33,13],
"4 Comfey LOR 79;3 Giratina V LOR 130;3 Giratina VSTAR LOR 131;1 Sableye LOR 70;1 Cramorant LOR 50;1 Radiant Greninja ASR 46;1 Spiritomb PAL 89",
"4 Colress's Experiment LOR 155;2 Boss's Orders PAL 172;2 Roxanne ASR 150;4 Mirage Gate LOR 163;4 Battle VIP Pass FST 225;3 Nest Ball SVI 181;2 Pokégear 3.0 SVI 186;2 Super Rod PAL 188;2 Counter Catcher PAR 160;2 Switch SVI 194;2 Switch Cart ASR 154;4 Path to the Peak CRE 148",
"4 Psychic Energy SVE 5;4 Jet Energy PAL 190;3 Grass Energy SVE 1;2 Water Energy SVE 3"],
['charizard-pidgeot','charizard','Charizard ex','Pidgeot','Regional Vancouver',8,[18,35,7],
"2 Charmander PAF 7;1 Charmander OBF 26;1 Charmander PR-SV 47;1 Charmeleon PAF 8;3 Charizard ex OBF 125;2 Pidgey MEW 16;2 Pidgeot ex OBF 164;1 Radiant Charizard CRZ 20;1 Mew CEL 11;1 Jirachi PAR 126;1 Manaphy BRS 41;1 Rotom V LOR 58;1 Lumineon V BRS 40",
"3 Boss's Orders PAL 172;3 Arven OBF 186;3 Iono PAL 185;1 Professor's Research SVI 189;4 Battle VIP Pass FST 225;4 Ultra Ball SVI 196;4 Rare Candy SVI 191;2 Super Rod PAL 188;1 Level Ball BST 129;1 Nest Ball SVI 181;1 Switch SVI 194;1 Lost Vacuum LOR 162;1 Counter Catcher PAR 160;1 Forest Seal Stone SIT 156;1 Vitality Band SVI 197;1 Justified Gloves CRE 143;1 Collapsed Stadium BRS 137;1 Artazon PAL 171;1 Lost City LOR 161",
"7 Fire Energy SVE 2"],
['iron-valiant-entei','iron-valiant','Iron Valiant ex','Entei V','Regional Vancouver',10,[14,38,8],
"4 Iron Valiant ex PAR 89;3 Entei V BRS 22;2 Bidoof CRZ 111;2 Bibarel BRS 121;1 Moltres BRS 21;1 Radiant Charizard CRZ 20;1 Squawkabilly ex PAL 169",
"4 Professor's Research SVI 189;2 Boss's Orders PAL 172;2 Iono PAL 185;4 Battle VIP Pass FST 225;4 Escape Rope BST 125;4 Switch Cart ASR 154;4 Switch SVI 194;3 Ultra Ball SVI 196;1 Earthen Vessel PAR 163;2 Future Booster Energy Capsule TEF 149;2 Technical Machine: Devolution PAR 177;2 Forest Seal Stone SIT 156;4 Magma Basin BRS 144",
"5 Fire Energy SVE 2;3 Jet Energy PAL 190"],
['zoroark-toolbox','zoroark','Zoroark','Toolbox','Regional Vancouver',18,[25,27,8],
"4 Zorua EVS 102;4 Zoroark EVS 103;3 Ralts ASR 60;3 Kirlia SIT 68;1 Gallade ASR 62;1 Camerupt PAF 12;1 Flapple EVS 120;1 Mew CEL 11;1 Jirachi PAR 126;1 Kleavor ASR 85;1 Slowbro PGO 20;1 Manaphy BRS 41;1 Mightyena ASR 96;1 Wugtrio SVI 57;1 Scovillain SVI 29",
"3 Arezu LOR 153;3 Iono PAL 185;1 Boss's Orders PAL 172;1 Thorton LOR 167;1 Cynthia's Ambition BRS 138;1 Zinnia's Resolve EVS 164;1 Professor's Research SVI 189;4 Battle VIP Pass FST 225;3 Level Ball BST 129;3 Super Rod PAL 188;2 Ultra Ball SVI 196;1 Counter Catcher PAR 160;3 Artazon PAL 171",
"4 Reversal Energy PAL 192;3 Jet Energy PAL 190;1 Double Turbo Energy BRS 151"],
['chien-pao-baxcalibur','chien-pao','Chien-Pao ex','Baxcalibur','Regional Charlotte, NC',58,[14,38,8],
"3 Chien-Pao ex PAL 61;2 Frigibax PAL 57;1 Frigibax PAL 58;2 Bidoof CRZ 111;2 Bibarel BRS 121;2 Baxcalibur PAL 60;1 Radiant Greninja ASR 46;1 Spiritomb PAL 89",
"4 Irida ASR 147;1 Iono PAL 185;4 Battle VIP Pass FST 225;4 Ultra Ball SVI 196;4 Superior Energy Retrieval PAL 189;4 Cross Switcher FST 230;4 Nest Ball SVI 181;3 Rare Candy SVI 191;2 Super Rod PAL 188;2 Canceling Cologne ASR 136;1 Earthen Vessel PAR 163;1 Hisuian Heavy Ball ASR 146;4 PokéStop PGO 68",
"8 Water Energy SVE 3"],
['rapid-strike-urshifu-inteleon','rapid-strike','Rapid Strike','Urshifu / Inteleon','Regional Vancouver',37,[19,32,9],
"3 Inteleon V FST 78;3 Inteleon VMAX FST 79;2 Rapid Strike Urshifu V BST 87;2 Rapid Strike Urshifu VMAX BST 88;1 Remoraid BST 36;1 Remoraid PAR 33;2 Octillery BST 37;1 Radiant Alakazam SIT 59;1 Spiritomb PAL 89;1 Medicham V EVS 83;1 Lumineon V BRS 40;1 Squawkabilly ex PAL 169",
"4 Iono PAL 185;2 Professor's Research SVI 189;1 Klara CRE 145;1 Irida ASR 147;1 Korrina's Focus BST 128;1 Melony CRE 146;1 Arven OBF 186;4 Ultra Ball SVI 196;3 Nest Ball SVI 181;2 Energy Retrieval SVI 171;2 Escape Rope BST 125;1 Earthen Vessel PAR 163;1 Hisuian Heavy Ball ASR 146;1 Battle VIP Pass FST 225;2 Technical Machine: Devolution PAR 177;2 Forest Seal Stone SIT 156;3 Tower of Waters BST 138",
"5 Water Energy SVE 3;4 Rapid Strike Energy BST 140"],
['lost-box-roaring-moon-kyogre','lost-box','Lost Box','Roaring Moon / Kyogre','Regional Vancouver',40,[12,37,11],
"4 Comfey LOR 79;2 Roaring Moon ex PAR 124;1 Cramorant LOR 50;1 Sableye LOR 70;1 Iron Hands ex PAR 70;1 Manaphy BRS 41;1 Kyogre CEL 3;1 Radiant Greninja ASR 46",
"4 Colress's Experiment LOR 155;4 Mirage Gate LOR 163;4 Escape Rope BST 125;4 Switch Cart ASR 154;4 Nest Ball SVI 181;4 Battle VIP Pass FST 225;3 Super Rod PAL 188;2 Energy Recycler BST 124;2 Pokégear 3.0 SVI 186;1 Hisuian Heavy Ball ASR 146;1 Pal Pad SVI 182;1 Counter Catcher PAR 160;3 PokéStop PGO 68",
"4 Water Energy SVE 3;3 Darkness Energy SVE 7;2 Lightning Energy SVE 4;2 Psychic Energy SVE 5"],
['lost-box-heavy-kyogre','lost-box','Lost Box','Dragonite / Kyogre','Regional Vancouver',45,[12,38,10],
"4 Comfey LOR 79;1 Dragonite V PR-SW 154;1 Pidgeot V LOR 137;1 Sableye LOR 70;1 Kyogre CEL 3;1 Radiant Greninja ASR 46;1 Cramorant LOR 50;1 Manaphy BRS 41;1 Mawile LOR 71",
"4 Colress's Experiment LOR 155;1 Boss's Orders PAL 172;1 Roxanne ASR 150;4 Battle VIP Pass FST 225;4 Mirage Gate LOR 163;4 Switch Cart ASR 154;3 Nest Ball SVI 181;3 Super Rod PAL 188;2 Escape Rope BST 125;1 Energy Recycler BST 124;1 Counter Catcher PAR 160;1 Pal Pad SVI 182;1 Hisuian Heavy Ball ASR 146;1 Pokégear 3.0 SVI 186;1 Switch SVI 194;1 Lost Vacuum LOR 162;1 Canceling Cologne ASR 136;2 Forest Seal Stone SIT 156;2 PokéStop PGO 68",
"5 Water Energy SVE 3;3 Lightning Energy SVE 4;2 Psychic Energy SVE 5"],
['lost-box-sablezard','lost-box','Lost Box','Sablezard','Regional Vancouver',49,[12,42,6],
"4 Comfey LOR 79;2 Cramorant LOR 50;2 Sableye LOR 70;1 Radiant Charizard CRZ 20;1 Drapion V LOR 118;1 Jirachi PAR 126;1 Manaphy BRS 41",
"4 Colress's Experiment LOR 155;2 Raihan EVS 152;2 Roxanne ASR 150;2 Klara CRE 145;1 Boss's Orders PAL 172;4 Nest Ball SVI 181;4 Battle VIP Pass FST 225;4 Switch Cart ASR 154;3 Escape Rope BST 125;2 Counter Catcher PAR 160;2 Super Rod PAL 188;2 Pokégear 3.0 SVI 186;2 Lost Vacuum LOR 162;1 Mirage Gate LOR 163;1 Hisuian Heavy Ball ASR 146;2 Technical Machine: Devolution PAR 177;1 Technical Machine: Crisis Punch PAF 90;2 Beach Court SVI 167;1 Artazon PAL 171",
"3 Psychic Energy SVE 5;2 Fire Energy SVE 2;1 Double Turbo Energy BRS 151"],
['lost-box-paradox','lost-box','Lost Box','Paradox Toolbox','Regional Vancouver',52,[11,37,12],
"4 Comfey LOR 79;1 Tropius EVS 6;1 Cramorant LOR 50;1 Roaring Moon ex PAR 124;1 Radiant Greninja ASR 46;1 Iron Hands ex PAR 70;1 Galarian Moltres V CRE 97;1 Sableye LOR 70",
"4 Colress's Experiment LOR 155;1 Raihan EVS 152;1 Boss's Orders PAL 172;1 Roxanne ASR 150;4 Switch Cart ASR 154;4 Mirage Gate LOR 163;4 Nest Ball SVI 181;4 Battle VIP Pass FST 225;3 Super Rod PAL 188;3 Escape Rope BST 125;1 Hisuian Heavy Ball ASR 146;1 Switch SVI 194;1 Lost Vacuum LOR 162;2 Supereffective Glasses ASR 152;1 Forest Seal Stone SIT 156;2 Town Store OBF 196",
"4 Darkness Energy SVE 7;3 Water Energy SVE 3;2 Lightning Energy SVE 4;2 Grass Energy SVE 1;1 Psychic Energy SVE 5"],
['gholdengo','gholdengo','Gholdengo ex','Palkia','Regional Vancouver',68,[13,37,10],
"3 Gimmighoul PAR 88;1 Gimmighoul PAR 87;4 Gholdengo ex PAR 139;1 Origin Forme Palkia V ASR 39;1 Origin Forme Palkia VSTAR ASR 40;1 Radiant Greninja ASR 46;1 Manaphy BRS 41;1 Spiritomb PAL 89",
"3 Worker SIT 167;2 Irida ASR 147;1 Avery CRE 130;1 Roxanne ASR 150;4 Battle VIP Pass FST 225;4 Superior Energy Retrieval PAL 189;4 Cross Switcher FST 230;3 Nest Ball SVI 181;3 Ultra Ball SVI 196;2 Earthen Vessel PAR 163;1 Canceling Cologne ASR 136;1 Lost Vacuum LOR 162;1 Super Rod PAL 188;1 Pal Pad SVI 182;1 Energy Retrieval SVI 171;1 Letter of Encouragement OBF 189;3 PokéStop PGO 68;1 Lost City LOR 161",
"6 Water Energy SVE 3;4 Metal Energy SVE 8"],
['palkia-ice-rider','palkia','Palkia VSTAR','Ice Rider Calyrex','Regional Vancouver',70,[15,37,8],
"3 Origin Forme Palkia V ASR 39;2 Origin Forme Palkia VSTAR ASR 40;1 Ice Rider Calyrex V CRE 45;1 Ice Rider Calyrex VMAX CRE 46;1 Spiritomb PAL 89;1 Mew CEL 11;1 Mew ex MEW 151;1 Radiant Greninja ASR 46;1 Suicune V EVS 31;1 Lumineon V BRS 40;1 Chien-Pao ex PAL 61;1 Articuno SIT 36",
"4 Irida ASR 147;4 Melony CRE 146;1 Boss's Orders PAL 172;1 Roxanne ASR 150;1 Raihan EVS 152;4 Cross Switcher FST 230;4 Battle VIP Pass FST 225;3 Earthen Vessel PAR 163;3 Ultra Ball SVI 196;2 Escape Rope BST 125;2 Switch SVI 194;2 Lost Vacuum LOR 162;1 Energy Switch SVI 173;1 Canceling Cologne ASR 136;1 Nest Ball SVI 181;1 Hisuian Heavy Ball ASR 146;1 Super Rod PAL 188;1 Lost City LOR 161",
"8 Water Energy SVE 3"],
['lugia-colorless','lugia','Lugia VSTAR','Colorless','Regional Vancouver',74,[18,26,16],
"4 Archeops SIT 147;3 Lugia V SIT 138;2 Lugia VSTAR SIT 139;2 Iron Hands ex PAR 70;2 Lumineon V BRS 40;1 Mew ex MEW 151;1 Shaymin V BRS 13;1 Radiant Charizard CRZ 20;1 Pumpkaboo EVS 76;1 Drapion V LOR 118",
"4 Boss's Orders PAL 172;3 Professor's Research SVI 189;2 Iono PAL 185;1 Klara CRE 145;1 Professor Burnet PR-SW 167;4 Ultra Ball SVI 196;4 Capturing Aroma SIT 153;2 Great Ball PAL 183;2 Earthen Vessel PAR 163;2 Mesagoza SVI 178;1 Collapsed Stadium BRS 137",
"4 Double Turbo Energy BRS 151;4 Jet Energy PAL 190;3 Gift Energy LOR 171;2 Lightning Energy SVE 4;1 V Guard Energy SIT 169;1 Fire Energy SVE 2;1 Luminous Energy PAL 191"],
['klawf-electrode','klawf','Klawf','Hisuian Electrode','Regional Goiânia',4,[15,41,4],
"3 Klawf PAR 105;3 Hisuian Electrode V PR-SW 294;2 Brute Bonnet PAR 123;2 Bidoof CRZ 111;2 Bibarel BRS 121;1 Radiant Hisuian Sneasler LOR 123;1 Squawkabilly ex PAL 169;1 Spiritomb PAL 89",
"3 Arven OBF 186;3 Iono PAL 185;3 Boss's Orders PAL 172;2 Professor's Research SVI 189;4 Spicy Seasoned Curry ASR 151;4 Ultra Ball SVI 196;4 Nest Ball SVI 181;3 Battle VIP Pass FST 225;3 Switch SVI 194;2 Escape Rope BST 125;1 Hisuian Heavy Ball ASR 146;1 Super Rod PAL 188;1 Counter Catcher PAR 160;3 Ancient Booster Energy Capsule PAR 159;1 Forest Seal Stone SIT 156;2 Path to the Peak CRE 148;1 Town Store OBF 196",
"4 Double Turbo Energy BRS 151"],
['arceus-armarouge','arceus','Arceus VSTAR','Armarouge','Regional Vancouver',93,[21,26,13],
"4 Arceus V BRS 122;3 Arceus VSTAR BRS 123;3 Charcadet SVI 40;2 Armarouge SVI 41;1 Bidoof CRZ 111;1 Bibarel BRS 121;1 Squawkabilly ex PAL 169;1 Radiant Heatran ASR 27;1 Delphox V LOR 27;1 Drapion V LOR 118;1 Spiritomb PAL 89;1 Heatmor FST 41;1 Mew ex MEW 151",
"4 Iono PAL 185;3 Professor's Research SVI 189;3 Boss's Orders PAL 172;4 Nest Ball SVI 181;4 Ultra Ball SVI 196;2 Capturing Aroma SIT 153;1 Escape Rope BST 125;1 Switch SVI 194;4 Magma Basin BRS 144",
"9 Fire Energy SVE 2;4 Double Turbo Energy BRS 151"],
['pidgeot-control','pidgeot-control','Pidgeot Control','Control','Regional Goiânia',1,[12,44,4],
"2 Pidgey MEW 16;2 Pidgeot ex OBF 164;1 Snorlax PGO 55;1 Luxray V ASR 50;1 Rotom V LOR 58;1 Radiant Charizard CRZ 20;1 Chi-Yu ex PAL 40;1 Mimikyu PAL 97;1 Spiritomb PAL 89;1 Mawile LOR 71",
"4 Arven OBF 186;3 Penny SVI 183;1 Iono PAL 185;1 Boss's Orders PAL 172;1 Erika's Invitation MEW 160;1 Miss Fortune Sisters LOR 164;1 Klara CRE 145;1 Cyllene ASR 138;1 Sidney FST 241;1 Giacomo PAL 182;1 Cheryl BST 123;1 Peonia CRE 149;3 Pal Pad SVI 182;3 Counter Catcher PAR 160;3 Nest Ball SVI 181;2 Rare Candy SVI 191;2 Pokégear 3.0 SVI 186;1 Battle VIP Pass FST 225;1 Ultra Ball SVI 196;1 Hisuian Heavy Ball ASR 146;1 Switch Cart ASR 154;1 Lost Vacuum LOR 162;2 Bravery Charm PAL 173;1 Forest Seal Stone SIT 156;1 Defiance Vest PAR 162;1 Defiance Band SVI 169;2 Stormy Mountains EVS 161;1 Artazon PAL 171;1 Magma Basin BRS 144",
"2 Double Turbo Energy BRS 151;2 Fire Energy SVE 2"],
['regigigas','regigigas','Regigigas','Regis','Special Event Utrecht',36,[12,37,11],
"2 Regidrago ASR 118;1 Regidrago EVS 124;2 Regigigas ASR 130;2 Regirock ASR 75;2 Regieleki EVS 60;2 Registeel ASR 108;1 Regice ASR 37",
"4 Professor's Research SVI 189;4 Iono PAL 185;2 Boss's Orders PAL 172;1 Serena SIT 164;4 Nest Ball SVI 181;4 Earthen Vessel PAR 163;4 Super Rod PAL 188;4 Ultra Ball SVI 196;3 Switch Cart ASR 154;1 Hisuian Heavy Ball ASR 146;1 Escape Rope BST 125;1 Counter Catcher PAR 160;3 Artazon PAL 171;1 PokéStop PGO 68",
"2 Lightning Energy SVE 4;2 Fighting Energy SVE 6;2 Metal Energy SVE 8;2 Grass Energy SVE 1;1 Gift Energy LOR 171;1 Luminous Energy PAL 191;1 Fire Energy SVE 2"],
['mew-dte','mew-vmax','Mew VMAX','Double Turbo','Special Event Utrecht',47,[11,43,6],
"4 Mew V FST 113;3 Mew VMAX FST 114;4 Genesect V FST 185",
"3 Judge SVI 176;2 Boss's Orders PAL 172;1 Iono PAL 185;1 Elesa's Sparkle FST 233;4 Battle VIP Pass FST 225;4 Cram-o-matic FST 229;4 Power Tablet FST 236;4 Ultra Ball SVI 196;4 Lost Vacuum LOR 162;1 Escape Rope BST 125;1 Feather Ball ASR 141;1 Pal Pad SVI 182;1 Nest Ball SVI 181;1 Switch SVI 194;1 Switch Cart ASR 154;3 Forest Seal Stone SIT 156;2 Box of Disaster LOR 154;1 Choice Belt PAL 176;3 Path to the Peak CRE 148;1 Lost City LOR 161",
"4 Double Turbo Energy BRS 151;2 Fusion Strike Energy FST 244"],
['banette','banette','Banette ex','Gardevoir','Regional Dortmund',31,[20,34,6],
"4 Shuppet SVI 87;3 Banette ex SVI 88;1 Banette LOR 73;3 Ralts SIT 67;3 Kirlia SIT 68;2 Gardevoir ex SVI 86;1 Mew ex MEW 151;1 Radiant Alakazam SIT 59;1 Spiritomb PAL 89;1 Dreepy FST 128",
"4 Iono PAL 185;2 Professor Turo's Scenario PAR 171;2 Boss's Orders PAL 172;2 Professor's Research SVI 189;4 Ultra Ball SVI 196;4 Trekking Shoes ASR 156;4 Battle VIP Pass FST 225;4 Fog Crystal CRE 140;2 Level Ball BST 129;2 Counter Catcher PAR 160;1 Lost Vacuum LOR 162;1 Super Rod PAL 188;2 Calamitous Wasteland PAL 175",
"6 Psychic Energy SVE 5"],
["crimson-mind","crimson-mind","Crimson Mind","Glurak / Guardevoir",null,null,[20,28,12],
"3 Ralts ASR 60;1 Ralts SIT 67;3 Kirlia SIT 68;2 Gardevoir ex SVI 86;1 Gardevoir CRE 61;3 Charmander MEW 4;1 Charmeleon OBF 27;2 Charizard ex OBF 125;1 Mew ex MEW 151;1 Scream Tail PAR 86;1 Radiant Greninja ASR 46;1 Manaphy BRS 41",
"4 Iono PAL 185;2 Boss's Orders PAL 172;2 Arven SVI 166;1 Worker SIT 167;4 Battle VIP Pass FST 225;4 Ultra Ball SVI 196;3 Rare Candy SVI 191;2 Level Ball BST 129;2 Super Rod PAL 188;1 Bravery Charm PAL 173;1 Technical Machine: Evolution PAR 178;1 Artazon PAL 171;1 Lost Vacuum LOR 162",
"7 Psychic Energy SVE 5;4 Fire Energy SVE 2;1 Reversal Energy PAL 192"]
];
export const HISTORICAL_CATEGORIES=Object.freeze(['pokemon','trainer','energy']);
const basicEnergy=/^(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal) Energy$/;
const total=cards=>cards.reduce((n,c)=>n+c.count,0);
export const HISTORICAL_LISTS=Object.freeze(raw.map(([id,groupId,groupName,variant,tournament,placement,counts,...sections])=>{
  const cards=Object.freeze(sections.flatMap((section,index)=>section.split(';').map(line=>{
    const match=line.match(/^(\d+) (.+) ([A-Z0-9-]+) (\d+)$/);
    if(!match)throw new Error('Invalid historical list line: '+line);
    const [,quantity,name,set,number]=match;
    return Object.freeze({count:Number(quantity),name,set,number,cardId:set+'/'+number,category:HISTORICAL_CATEGORIES[index]});
  })));
  return Object.freeze({id,groupId,groupName,variant,name:groupName+' / '+variant,format:'BST-PAF',playable:false,printIdsVerified:false,source:Object.freeze(id==='crimson-mind'?{type:'original-deck',releaseRange:'BST-PAR'}:{type:'user-supplied',tournament,placement}),counts:Object.freeze(counts),cards});
}));
export function historicalListIssues(list){
  const errors=[];
  if(list?.format!=='BST-PAF'||!Array.isArray(list?.cards))return ['Invalid format or cards'];
  const names=new Map(),ids=new Set();
  for(const c of list.cards){
    if(!c||!Number.isInteger(c.count)||c.count<=0||typeof c.name!=='string'||!c.name||!HISTORICAL_CATEGORIES.includes(c.category)||typeof c.set!=='string'||!/^[A-Z0-9-]+$/.test(c.set)||typeof c.number!=='string'||!/^\d+$/.test(c.number)||c.cardId!==c.set+'/'+c.number){errors.push('Invalid card entry');continue}
    if(ids.has(c.cardId))errors.push('Duplicate print: '+c.cardId);
    ids.add(c.cardId);names.set(c.name,(names.get(c.name)||0)+c.count);
  }
  if(errors.includes('Invalid card entry'))return errors;
  if(total(list.cards)!==60)errors.push('Expected 60 cards');
  for(const [name,count] of names)if(count>4&&!basicEnergy.test(name))errors.push('More than four copies: '+name);
  if(!Array.isArray(list.counts)||list.counts.length!==3||HISTORICAL_CATEGORIES.some((cat,i)=>total(list.cards.filter(c=>c.category===cat))!==list.counts[i]))errors.push('Category totals differ from supplied list');
  return errors;
}
export function validateHistoricalList(list){return historicalListIssues(list).length===0;}
export function canLoadHistoricalList(list){return validateHistoricalList(list)&&list.playable===true&&list.printIdsVerified===true;}
export function historicalPrintsRequiringReview(list){return list.cards.filter(c=>c.set==='TEF'&&!['TEF/140','TEF/149'].includes(c.cardId));}
const groups=new Map();
for(const deck of HISTORICAL_LISTS){
  if(!groups.has(deck.groupId))groups.set(deck.groupId,{id:deck.groupId,name:deck.groupName,variants:[]});
  groups.get(deck.groupId).variants.push(deck);
}
export const HISTORICAL_GROUPS=Object.freeze([...groups.values()].map(g=>Object.freeze({...g,variants:Object.freeze(g.variants)})));
export function historicalVariant(groupId,deckId){return HISTORICAL_GROUPS.find(g=>g.id===groupId)?.variants.find(d=>d.id===deckId)??null;}
