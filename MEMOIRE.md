# Mémoire de l'agent de papa

Ce que l'agent qui aide papa doit savoir d'une session à l'autre. À lire au début de chaque session, à compléter à la fin : quelques lignes datées, les plus récentes en haut de chaque partie. Le dépôt est public : pas de données personnelles ni de santé ici.

## Papa

- Pas informaticien. Sur Windows ; son Terminal est Git Bash. Son dossier du site est sur le Bureau.
- Il a utilisé Aider et AiderDesk avec Ollama (qwen2.5 7B et qwen2.5-coder 3B). Ces modèles sont trop petits pour ce code : voir « Comment bien travailler » dans HANDOFF.md.
- Ses mots, à garder dans le site : « Note Perso », « Fréquence », « reproduite », « Les Mieux Notées », « Param Magasin ».
- Il ne peut pas pousser sur GitHub. Il transmet son travail à François par fichiers de patch (voir HANDOFF.md).

## Décisions

- 2026-12-25 : **ne pas toucher aux saisons ni au tableau de rayons de papa** (fichier CSV des ingrédients), même quand un classement semble faux (courge, courgette…). C'est son tableau, il le corrige lui-même.
- 2026-12-25 : à la demande de François, tout ce que papa saisit est gardé dans une base sur l'ordinateur (dossier `nos-fiches-donnees`), plus dans le navigateur. Ses anciennes données sont reprises au premier lancement. Détail dans HANDOFF.md, « Où sont les données de papa ».
- 2026-12-25 : relecture complète du code par François. Les étoiles et « reproduite » sont rangées à un seul endroit (les notes), les 16 recettes importées ont été relues depuis HelloFresh. Détail dans HANDOFF.md, « Ce qui a changé après la version de papa ».
- 2026-12-25 : papa ne veut que ses recettes dans son site, pas celles de François. Le site de François a été retiré de `papamaman`. Ne jamais y ajouter une recette qui ne vient ni des livraisons des parents ni d'un import de papa. Exception : 4 recettes de François, bonnes pour le cœur, ajoutées à sa demande le même jour (0 commande). Si papa n'en veut pas, il les retire avec le bouton de la fiche.
- 2026-12-25 : la version de papa (zip du 25 décembre) remplace celle de François sur `papamaman`. Les deux décisions du 8 novembre sur les étoiles et la saison ne sont plus valables : deux rangées d'étoiles (« Note Perso » et « Fréquence »), boutons sur les cartes, plusieurs saisons par recette.
- 2026-12-25 : une recette importée n'a jamais un badge « cœur » vert par défaut. Elle est évaluée par `scripts/heart.mjs`, ou marquée « Pas encore évalué ».
- 2026-11-08 : François a repris le travail d'Aider de papa sur `papamaman` (saison, note perso, « reproduite », tri, filtre saison, « Tout retirer », partage de la liste). Le dossier local de papa doit être remis d'aplomb une fois (HANDOFF.md, « Remettre le dossier de papa d'aplomb »).
- 2026-11-08 : une seule rangée d'étoiles = note perso de papa, ou à défaut les étoiles tirées des commandes HelloFresh. « reproduite » ne change pas les étoiles, il pèse seulement dans le tri « Les plus réalisées ». Les cartes ne se modifient pas : tout se change sur la fiche (bloc du bas).
- 2026-11-08 : la saison d'une recette est lue dans ses produits frais seulement, et « Toutes saisons » veut dire « affiche tout ».

## En cours

- Remettre le dossier de papa d'aplomb (HANDOFF.md, version de décembre) : à faire à sa prochaine session.
- À la première ouverture chez papa : vérifier avec lui qu'il retrouve ses étoiles et ses rayons, et que le dossier `nos-fiches-donnees` existe.
- Le site est en ligne depuis le 25 décembre 2026 (connexion Google, ou adresse e-mail et mot de passe, notes partagées entre papa et maman). Les notes de papa du 25 décembre y sont. Il ne partage rien avec l'app de l'ordinateur : ce que papa note ici après cette date n'arrive pas sur le site. Seul François met le site à jour (`en-ligne/`). Ne pas écrire l'adresse du site dans le dépôt.
