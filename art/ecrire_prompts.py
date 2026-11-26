# Kevarcane : écrit prompts/*.txt pour la génération d'images (Codex).
# Usage : python3 ecrire_prompts.py   (dans le dossier de travail art, puis ./tout.sh)
import os
os.makedirs("prompts", exist_ok=True)
T = "Fond avec une VRAIE TRANSPARENCE (canal alpha), aucun décor, aucun sol, aucune ombre portée au sol, aucun texte, aucune lettre."
SEUL = "Format carré. Le sujet SEUL, entièrement visible avec une petite marge, centré. " + T
ADN = """PROJET : « Kevarcane », jeu mobile ORIGINAL de cartes roguelite. Une jeune Arcaniste de verre voyage à bord d'une caravane-lanterne à travers trois contrées pour rallumer le Phare-Monde éteint : les Dunes d'Opale (désert de sable nacré et d'obélisques), la Sylve de Verre (forêt d'arbres de cristal) et la Citadelle d'Éclipse (cité gothique suspendue dans une nuit d'encre). Sa magie vient de quatre Prismes : BRAISE (rouge-orangé, feu), MARÉE (bleu turquoise, eau et givre), SÈVE (vert émeraude, végétal) et ÉCLAT (or lumineux, lumière pure). Œuvre ORIGINALE : ne reprends aucun personnage, logo, carte, style signature ni élément d'un jeu, film ou dessin animé existant.

STYLE VERROUILLÉ (identique pour toutes les images du jeu) : illustration numérique peinte de jeu de cartes premium, inspirée du VITRAIL et de l'ART NOUVEAU : formes élégantes et lisibles, silhouettes fortes, fins contours sombres, reflets de verre coloré et lumière qui traverse la matière, dégradés lumineux riches, petites facettes cristallines, ornements dorés discrets. Rendu net et détaillé, contraste fort entre ombres profondes (bleu nuit, violet) et lumières saturées. Palette maîtresse : bleu nuit #141a3a, violet profond #3a2466, or #f2c45a, et les couleurs des Prismes : braise #ff6a3d, marée #3fd0e0, sève #5fdc8a, éclat #ffe08a. Ambiance merveilleuse, mystérieuse, chaleureuse. Pas de texte, pas de lettres, pas de signature, pas de filigrane."""
open("prompts/_ADN.txt", "w").write(ADN)


def w(i, txt):
    open(f"prompts/{i}.txt", "w").write(txt.strip() + "\n")


# ---------- Décors (portrait 2:3) ----------
FOND = "DÉCOR DE FOND en format PORTRAIT (2:3, vertical), sans personnage, sans créature, sans texte. Le tiers inférieur reste plus sombre et calme (les cartes s'y poseront) ; le centre est dégagé pour y placer des ennemis."
w("fond_dunes", f"{FOND} Les Dunes d'Opale au crépuscule : dunes de sable nacré aux reflets roses et turquoise, obélisques de cristal fendus, ruines d'arches ornées, ciel violet avec grande lune pâle et aurores dorées.")
w("fond_sylve", f"{FOND} La Sylve de Verre : forêt d'arbres de cristal émeraude et turquoise dont les troncs brillent de l'intérieur, feuilles de vitrail, lucioles dorées, brume bleutée au sol, rayons de lumière obliques.")
w("fond_citadelle", f"{FOND} La Citadelle d'Éclipse : cité gothique d'obsidienne suspendue dans une nuit d'encre, flèches aiguës, vitraux violets éteints, soleil noir éclipsé entouré d'une couronne dorée, escaliers flottants, ambiance oppressante mais belle.")
w("fond_titre", "ILLUSTRATION CLÉ D'ÉCRAN TITRE en format PORTRAIT (2:3, vertical), sans aucun texte. Une jeune Arcaniste de verre vue de dos, debout sur le toit d'une caravane-lanterne tirée sur des dunes nacrées, regarde au loin un immense phare de cristal éteint sous un ciel nocturne violet. Autour de sa main levée flottent quatre prismes lumineux (rouge braise, turquoise, émeraude, or). Laisse le tiers supérieur assez dégagé (ciel) pour y poser un logo.")
w("fond_carte", "DÉCOR de CARTE DE VOYAGE en format PORTRAIT (2:3, vertical), sans texte ni lettres : un vieux parchemin bleu nuit étoilé vu du dessus, gravures dorées très discrètes de constellations, de dunes, d'arbres de cristal et d'une citadelle, bordures art nouveau dorées. Surface calme et peu contrastée pour qu'on puisse dessiner des chemins dessus.")
w("fond_feu", f"{FOND} Un campement de nuit dans les dunes : feu de camp aux flammes multicolores (rouge, turquoise, vert, or), caravane-lanterne garée, tapis et coussins, étoiles. Ambiance chaleureuse et reposante.")
w("fond_marchand", f"{FOND} L'échoppe d'un marchand ambulant : chariot couvert de tentures violettes, étagères de fioles et de cartes lumineuses, lanternes de vitrail suspendues, sous un ciel étoilé.")

# ---------- Héroïne ----------
w("heroine", f"PERSONNAGE en pied : « l'Arcaniste », jeune femme d'environ 20 ans, peau brune chaleureuse, cheveux noirs bouclés relevés avec des mèches éclairées de reflets de verre, grande cape bleu nuit doublée d'or aux motifs de vitrail, gantelet de cristal à la main droite, petite lanterne prismatique à la ceinture, regard déterminé. Pose de combat dynamique de TROIS QUARTS tournée vers la DROITE, une main levée d'où jaillissent quatre petits prismes colorés. {SEUL}")
w("heroine_portrait", f"PORTRAIT buste de « l'Arcaniste » (même personnage : jeune femme, peau brune, cheveux noirs bouclés aux reflets de verre, cape bleu nuit doublée d'or à motifs de vitrail), sourire confiant, lumière dorée sur le visage. Regarde vers la DROITE. {SEUL}")

# ---------- Ennemis ----------
E = "CRÉATURE ENNEMIE en pied, menaçante mais stylée, tournée de TROIS QUARTS vers la GAUCHE. "
ennemis = {
    "scarabee_opale": "« Scarabée d'opale » : gros scarabée à carapace d'opale irisée rose et turquoise, mandibules de cristal, pattes dorées.",
    "nomade_sable": "« Nomade des sables » : silhouette humanoïde faite de sable doré tourbillonnant, voilée de tissus violets en lambeaux, yeux luisants orange, dague courbe de verre.",
    "golem_dune": "« Golem des dunes » : colosse trapu de grès rose et d'obélisques brisés, fissures lumineuses orange, mousse de sable, poings énormes.",
    "vautour_braise": "« Vautour de braise » : grand vautour aux plumes de braise rougeoyante et aux ailes déployées, braises qui s'envolent, bec d'obsidienne.",
    "sentinelle": "« Sentinelle d'obélisque » (élite) : gardien géant en forme d'obélisque vivant gravé de runes dorées, un unique œil de cristal turquoise, bras de pierre flottants, aura de lumière.",
    "reine_mirage": "« Reine Mirage » (boss) : souveraine immense et spectrale faite de chaleur ondoyante et de soie dorée, couronne en arc de soleil, visage de porcelaine serein et inquiétant, plusieurs reflets d'elle-même en transparence autour d'elle.",
    "cerf_verre": "« Cerf de verre » : cerf majestueux au corps de cristal émeraude transparent, bois en branches de vitrail lumineux, sabots dorés, regard froid.",
    "essaim_eclats": "« Essaim d'éclats » : nuée compacte de petits papillons coupants faits d'éclats de verre colorés, formant une silhouette menaçante avec deux yeux brillants.",
    "spectre_sylve": "« Spectre sylvestre » : esprit de forêt longiligne et voûté, corps de racines et de verre fumé, masque de bois blanc, lanternes de lucioles pendues à ses doigts.",
    "jardinier": "« Jardinier automate » : automate en laiton et vitrail vert, ciseaux de jardin géants à la place d'une main, arrosoir fumant, engrenages visibles, cœur de cristal.",
    "chimere": "« Chimère de cristal » (élite) : bête à corps de lion de quartz, ailes de vitrail turquoise, queue de serpent de verre émeraude, crinière de prismes.",
    "arbre_prisme": "« Arbre-Prisme ancien » (boss) : arbre colossal de cristal avec un visage dans le tronc, branches chargées de prismes lumineux multicolores, racines vivantes qui se tordent.",
    "chevalier_eclipse": "« Chevalier d'éclipse » : chevalier en armure d'obsidienne ornée d'or, cape déchirée, heaume à visière en croissant, épée noire bordée de lumière violette.",
    "oeil_vide": "« Œil du vide » : grande sphère flottante d'encre noire avec un œil doré au centre, tentacules d'ombre et anneaux de runes violettes autour.",
    "horloger": "« Horloger d'ombre » : silhouette maigre en redingote violette, visage en cadran d'horloge fendu, bras multiples tenant des aiguilles géantes comme des lances.",
    "mime_miroir": "« Mime-miroir » : figure humanoïde élancée au corps de miroir brisé reflétant des couleurs, masque souriant inquiétant, pose théâtrale.",
    "hydre_nuit": "« Hydre de nuit » (élite) : hydre à trois têtes faites d'encre et d'étoiles, écailles de vitrail violet, yeux dorés.",
    "souverain_eclipse": "« Le Souverain d'Éclipse » (boss final) : roi titanesque de ténèbres, couronne en soleil noir avec halo doré, manteau de nuit étoilée, visage masqué de porcelaine fendue, mains ouvertes d'où s'échappent des prismes éteints.",
}
for k, v in ennemis.items():
    w(k, E + v + " " + SEUL)

# ---------- Illustrations de cartes (carré, avec décor) ----------
C = "ILLUSTRATION DE CARTE DE JEU au format CARRÉ, cadrée serrée sur l'action, avec un fond simple et atmosphérique (pas de cadre, pas de bordure, pas de texte). Sujet : "
cartes = {
    "c_etincelle": "une étincelle rouge-orangé qui jaillit d'un gantelet de cristal et file comme une comète.",
    "c_trait_braise": "une flèche de feu rouge vif qui se divise en plusieurs traits de braise.",
    "c_souffle": "une vague de flammes orangées en éventail qui balaie des dunes nacrées.",
    "c_brasier": "un brasier rond qui s'embrase autour d'une cible, braises tourbillonnantes.",
    "c_fournaise": "un cœur de lave incandescent enfermé dans une cage de verre, pulsant de chaleur.",
    "c_lame_rouge": "une lame de verre rougeoyante tranchant l'air en arc enflammé.",
    "c_detonation": "une explosion de braise en étoile, onde de choc orange et éclats de verre.",
    "c_volcan": "un volcan de cristal qui entre en éruption de magma rouge et doré sous un ciel violet.",
    "c_cendres": "une pluie de cendres incandescentes tombant d'un nuage sombre.",
    "c_feu_interieur": "une silhouette en méditation dont la poitrine brûle d'une flamme orange intense.",
    "c_garde_ecume": "un bouclier rond fait d'écume et d'eau turquoise suspendu dans l'air.",
    "c_vague": "une vague turquoise stylisée art nouveau qui s'enroule et protège.",
    "c_ressac": "des vagues successives qui reviennent en spirale, de plus en plus hautes.",
    "c_givre": "des crocs de givre turquoise qui se referment, cristaux de glace.",
    "c_maree_haute": "un mur d'eau turquoise immense dressé comme un rempart.",
    "c_abysses": "une fosse marine bleu profond avec une lueur turquoise au fond, méduses lumineuses.",
    "c_pluie_cristal": "des gouttes de pluie en forme de petits cristaux turquoise qui tombent en scintillant.",
    "c_courant": "un courant d'eau en ruban qui serpente en emportant des cartes lumineuses.",
    "c_tempete": "une tempête de grêle et de vent glacé turquoise tourbillonnant.",
    "c_miroir_eau": "un disque d'eau parfaitement lisse reflétant la lune comme un miroir.",
    "c_fouet_ronce": "un fouet de ronces vertes épineuses qui claque en arc.",
    "c_ecorce": "une armure d'écorce et de feuilles de vitrail émeraude qui se referme.",
    "c_bourgeon": "un bourgeon lumineux émeraude qui s'ouvre dans une paume.",
    "c_seve_vive": "des épines vertes lumineuses qui poussent en couronne protectrice.",
    "c_croissance": "une jeune pousse qui grandit en spirale en arbre de cristal vert.",
    "c_racines": "des racines vertes qui surgissent du sol et enserrent une silhouette d'ombre.",
    "c_pollen": "un nuage de pollen doré-vert scintillant porté par le vent.",
    "c_spore": "des champignons lumineux qui relâchent des spores vertes.",
    "c_floraison": "une explosion de fleurs de vitrail émeraude et dorées.",
    "c_coeur_chene": "un énorme cœur de bois vivant gravé, pulsant de lumière verte.",
    "c_facette": "un prisme doré à facettes qui décompose un rayon de lumière en arc-en-ciel.",
    "c_lentille": "une lentille de cristal dorée qui dédouble un rayon lumineux.",
    "c_surcharge": "un cristal doré qui déborde d'énergie, éclairs dorés autour.",
    "c_rayon_or": "un rayon de lumière dorée concentré qui transperce l'obscurité.",
    "c_kaleidoscope": "une rosace kaléidoscopique de vitrail multicolore qui tourne.",
    "c_diffraction": "un faisceau doré qui se diffracte en dizaines de rayons colorés.",
    "c_cristallisation": "des prismes qui se soudent en une grande étoile cristalline.",
    "c_aube": "un soleil levant doré derrière un horizon de cristal, rayons immenses.",
    "c_arc_en_ciel": "un arc-en-ciel solide et éclatant qui s'abat comme une lame.",
    "c_eclipse": "un soleil noir entouré d'une couronne dorée éclatante.",
    "felure": "un prisme de verre fêlé et terne, fissures noires, lumière qui s'échappe faiblement.",
    "cendre": "un petit tas de cendres grises et froides d'où monte une fumée bleutée.",
}
for k, v in cartes.items():
    w(k, C + v)

# ---------- Talismans (icônes) ----------
R = "OBJET MAGIQUE (icône d'inventaire) dessiné seul, en légère vue de trois quarts, très lisible même en petit. Objet : "
talismans = {
    "t_lanterne": "une petite lanterne de vitrail à quatre faces colorées (rouge, turquoise, vert, or).",
    "t_sablier": "un sablier doré au sable nacré.",
    "t_coquillage": "un coquillage turquoise nacré orné d'or.",
    "t_braise": "une braise éternelle dans une petite coupelle de verre.",
    "t_gland": "un gland de cristal vert lumineux.",
    "t_bourse": "une bourse de velours violet débordant de pièces d'or.",
    "t_plume": "une plume de phénix rouge et or.",
    "t_oeil": "un œil de verre turquoise serti d'or.",
    "t_couronne": "une petite couronne de prismes multicolores.",
    "t_dague": "une dague de verre au manche doré.",
    "t_tisane": "une tasse fumante de tisane aux herbes lumineuses.",
    "t_sceau": "un sceau doré gravé d'un soleil.",
    "t_miroir": "un petit miroir à main art nouveau.",
    "t_graine": "une graine dorée qui germe.",
    "t_carte_ciel": "une carte du ciel roulée, nouée d'un ruban doré.",
}
for k, v in talismans.items():
    w(k, R + v + " " + SEUL)

# ---------- Icônes de carte du voyage ----------
N = "ICÔNE de CARTE DE VOYAGE, médaillon rond de vitrail cerclé d'or, symbole très lisible au centre. Symbole : "
noeuds = {
    "n_combat": "deux lames croisées.",
    "n_elite": "un crâne cornu menaçant, teinte rouge.",
    "n_feu": "un feu de camp aux flammes multicolores.",
    "n_marchand": "une bourse de pièces.",
    "n_evenement": "un point d'interrogation stylisé fait d'étoiles.",
    "n_tresor": "un coffre ouvert d'où sort de la lumière dorée.",
    "n_boss": "un soleil noir couronné, plus grand et plus orné.",
}
for k, v in noeuds.items():
    w(k, N + v + " " + SEUL)

# ---------- Logo ----------
w("logo", "LOGO du jeu : le mot « KEVARCANE » écrit en grandes lettres capitales art nouveau dorées et vitrail, avec un prisme lumineux qui remplace le A central, reflets de verre colorés rouge, turquoise, vert et or. ORTHOGRAPHE EXACTE : K-E-V-A-R-C-A-N-E. Format paysage 3:2. Fond avec une VRAIE TRANSPARENCE (canal alpha), aucun décor.")
print(len(os.listdir("prompts")))
