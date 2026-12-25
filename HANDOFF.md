# Passation : le site « Nos fiches HelloFresh » de papa et maman

Ce document a deux parties : une pour papa (installer et lancer le site), une pour l'agent qui l'aide (où en est le projet).

---

## 1. Pour papa : installer le site sur ton ordinateur

### En deux mots

Le site de recettes n'est pas sur Internet : il tourne **sur ton ordinateur**. Pour ça, il faut une fois pour toutes installer deux petits programmes, puis copier le site depuis Internet sur ton ordinateur. Ensuite, chaque fois que tu veux t'en servir, tu tapes une commande et le site s'ouvre dans ton navigateur (Safari, Chrome…), comme un site normal.

### La façon la plus simple : demander à Claude

Ouvre Claude Code et écris-lui exactement ceci :

> « Installe et lance le site de recettes de la branche papamaman de https://github.com/francisaustere/hellofresh. Lis le fichier HANDOFF.md et guide-moi pas à pas. »

Il fera les étapes à ta place. Quand il te demande quelque chose (autoriser une action, taper ton mot de passe de l'ordinateur pour installer un programme), c'est normal : lis ce qu'il dit et réponds. En cas de doute, demande-lui « qu'est-ce que ça fait ? » avant d'accepter.

### Si tu veux le faire toi-même, pas à pas

Quelques mots qui reviennent :

- **Le Terminal** : une fenêtre où l'on tape des commandes au lieu de cliquer. Tu écris une ligne, tu appuies sur la touche **Entrée**, l'ordinateur l'exécute et affiche du texte. C'est normal qu'il y ait beaucoup de texte : seules les lignes avec le mot « error » sont un problème.
- **Une commande** : une ligne de texte à taper dans le Terminal. Le plus sûr est de la **copier-coller** depuis ce document plutôt que de la retaper.
- **Node.js** : un programme qui fait tourner le site sur ton ordinateur. On l'installe une fois, puis on l'oublie.
- **Git** : un programme qui copie le site depuis Internet et qui récupère ensuite les nouvelles recettes.

#### Étape 1 : ouvrir le Terminal

- **Sur Mac** : appuie en même temps sur **Cmd + Espace**, tape `Terminal`, puis appuie sur **Entrée**. Une fenêtre avec du texte s'ouvre.
- **Sur Windows** : ce sera « Git Bash », un programme installé à l'étape 3. Fais d'abord les étapes 2 et 3.

#### Étape 2 : installer Node.js (une seule fois)

1. Va sur https://nodejs.org avec ton navigateur.
2. Clique sur le gros bouton de téléchargement marqué **LTS** (la version stable).
3. Ouvre le fichier téléchargé et clique sur **Continuer** / **Suivant** jusqu'à la fin, sans rien changer. L'ordinateur peut te demander ton mot de passe : c'est celui que tu tapes pour allumer ta session.
4. Pour vérifier : dans le Terminal, colle cette commande et appuie sur Entrée :

   ```bash
   node --version
   ```

   Tu dois voir un numéro qui commence par **v22** ou plus (par exemple `v22.13.0`). Si tu vois « command not found », ferme le Terminal, rouvre-le et réessaie.

#### Étape 3 : installer Git (une seule fois)

- **Sur Mac** : dans le Terminal, colle `git --version` et appuie sur Entrée. Si une fenêtre propose d'installer des « outils de développement en ligne de commande », clique sur **Installer** et attends la fin (quelques minutes). Si un numéro s'affiche, Git est déjà là.
- **Sur Windows** : va sur https://git-scm.com, clique sur **Download for Windows**, ouvre le fichier et clique sur **Next** jusqu'à la fin sans rien changer. Ensuite, ouvre le programme **Git Bash** (menu Démarrer) : c'est ton Terminal pour la suite.

#### Étape 4 : copier le site sur ton ordinateur (une seule fois)

Dans le Terminal, colle cette commande (c'est une seule longue ligne) et appuie sur Entrée :

```bash
git clone --branch papamaman --single-branch https://github.com/francisaustere/hellofresh.git nos-fiches-hellofresh
```

Ça télécharge environ 100 Mo (surtout les photos des recettes) et crée un dossier **nos-fiches-hellofresh** dans ton dossier personnel. Attends que le texte s'arrête et que tu puisses de nouveau taper.

#### Étape 5 : ouvrir le site

Colle ces deux commandes, l'une après l'autre (Entrée après chacune) :

```bash
cd nos-fiches-hellofresh
```

```bash
npm run dev
```

La première commande « entre » dans le dossier du site. La deuxième le démarre. **La première fois, attends une ou deux minutes** : il installe ce dont il a besoin. Ensuite le site s'ouvre tout seul dans ton navigateur. S'il ne s'ouvre pas, tape à la main dans la barre d'adresse du navigateur : **http://localhost:5173**

**Important : ne ferme pas la fenêtre du Terminal tant que tu utilises le site.** Le Terminal fait tourner le site ; si tu le fermes, la page arrête de marcher. Tu peux le réduire (le mettre de côté) sans problème.

#### Étape 6 : fermer le site

Quand tu as fini : clique dans la fenêtre du Terminal, appuie en même temps sur **Ctrl + C**, puis ferme la fenêtre.

### Les fois suivantes

Plus besoin des étapes 2 à 4. Ouvre le Terminal, puis :

```bash
cd nos-fiches-hellofresh
```

```bash
npm run dev
```

### Quand François ajoute de nouvelles recettes

Ouvre le Terminal, puis colle une par une :

```bash
cd nos-fiches-hellofresh
```

```bash
git pull
```

```bash
npm run dev
```

`git pull` va chercher les nouveautés sur Internet. Si tu vois « Already up to date », c'est qu'il n'y avait rien de nouveau.

**Si `git pull` affiche une erreur** (avec les mots « conflict », « would be overwritten » ou « diverged »), c'est que ton dossier contient des changements faits avec ton IA. Ne tape rien d'autre. Ouvre ton IA dans le dossier du site et écris-lui : « Lis la section *Remettre le dossier de papa d'aplomb* de HANDOFF.md et fais-la avec moi. »

### Bon à savoir

- **Tout ce que tu fais dans le site est gardé sur cet ordinateur** : tes mots sur les plats, tes étoiles, « reproduite », les fiches retirées, tes rayons et la liste de courses. C'est dans un dossier à part, **nos-fiches-donnees**, dans ton dossier personnel. Tu peux changer de navigateur ou effacer ton historique : rien ne disparaît. **N'efface pas ce dossier.**
- Le site en fait une copie chaque jour où tu t'en sers, dans **nos-fiches-donnees**, puis **sauvegardes**.
- Pour en garder une copie ailleurs (clé USB) : ferme le site, puis copie le dossier **nos-fiches-donnees**. Tu peux aussi passer par « Courses », puis « Param Magasin », puis « Sauvegarder les rayons et les notes » : ça crée deux fichiers, à garder en dehors du dossier du site. Pour les reprendre, c'est au même endroit : « Charger… ».
- Si le site affiche « Vos derniers changements ne sont pas encore enregistrés », c'est que le Terminal est fermé. Relance le site : il les enregistrera tout seul.
- Au démarrage, le Terminal affiche une ligne avec « ExperimentalWarning: SQLite ». C'est normal.
- Le site ne marche que sur cet ordinateur, et seulement quand le Terminal le fait tourner. Pour l'avoir aussi sur le téléphone, utilise le site en ligne : demande l'adresse à François. Le site et cet ordinateur gardent chacun leurs notes, donc mieux vaut n'utiliser que le site.
- Si quelque chose bloque, copie le message affiché dans le Terminal et donne-le à Claude ou à François.

---

## 2. Pour l'agent : où en est le projet (25 décembre 2026)

### Comment parler à papa

Papa n'est pas informaticien : il ne connaît ni le Terminal, ni Node, ni npm, ni Git, ni Vue. Chaque fois que tu lui demandes de faire quelque chose de technique :

- **Une étape à la fois.** Dis-lui exactement quoi faire (où cliquer, quoi coller, sur quelle touche appuyer), attends qu'il te dise que c'est fait, puis passe à la suivante.
- **Explique en une phrase simple** à quoi sert l'étape avant de la donner (« ça installe le programme qui fait tourner le site »).
- **Dis-lui ce qu'il va voir** et ce qui est normal (beaucoup de texte, une demande de mot de passe de l'ordinateur), et ce qui serait un problème.
- **Pas de jargon** : si un mot technique est inévitable, explique-le. Parle en français, tutoie-le.
- Fais toi-même tout ce que tu peux faire (installer, lancer, vérifier) et ne lui demande que ce qu'il est le seul à pouvoir faire (cliquer sur un installeur, taper son mot de passe, autoriser une action). Explique-lui chaque autorisation que tu demandes.
- La partie 1 de ce document est le parcours de référence : suis-la.
- Papa est sur **Windows** : son Terminal est **Git Bash**. Donne des commandes qui marchent dans Git Bash.

### Remettre le dossier de papa d'aplomb (à faire une fois, après le 25 décembre 2026)

Le 25 décembre 2026, papa a envoyé sa version du site à François dans un zip. **C'est elle qui est maintenant sur `papamaman`** : elle remplace la reprise que François avait faite en novembre. François l'a ensuite relue et corrigée, sans retirer de fonction ni toucher à son tableau de rayons (voir « Ce qui a changé après la version de papa »). Le dossier local de papa n'est pas relié à cette version : `git pull` peut donc refuser de marcher.

Avec lui, une étape à la fois, dans le dossier du site :

1. Explique-lui ce qui va se passer : on met son dossier actuel de côté, sans rien effacer, puis on récupère la même version depuis GitHub.
2. Fais-lui faire une sauvegarde de ses notes et de ses rayons depuis le site (« Courses » → « Param Magasin » → « Exporter ingrédients (CSV) + Sauvegarde notes (JSON) »), rangée hors du dossier du site. C'est le nom du bouton dans son ancienne version ; dans la nouvelle, il s'appelle « Sauvegarder les rayons et les notes ».
3. Demande-lui s'il a importé des recettes ou modifié le site **après le 25 décembre 2026 à 11 h**. Si oui, arrête-toi : il doit d'abord l'envoyer à François, sinon ces ajouts ne seront plus dans le site.
4. `git status`. Si Git répond que ce n'est pas un dépôt, ne force rien : renomme le dossier (par exemple en ajoutant `-ancien`) et reprends l'étape 4 de la partie 1.
5. `git fetch origin`
6. `git branch papa-sauvegarde-decembre` : ses commits locaux restent accessibles sur cette branche.
7. `git stash push --include-untracked -m "dossier de papa avant mise à jour"` : ses changements non commités sont rangés, pas supprimés.
8. `git reset --hard origin/papamaman` : le dossier devient identique à GitHub.
9. `npm run dev` : vérifie avec lui que le site s'ouvre avec 499 recettes et qu'il retrouve ses étoiles, ses compteurs et ses rayons. Au premier lancement, l'app les reprend toute seule du navigateur et les met dans la base (voir « Où sont les données de papa »). Il faut pour ça le même navigateur que d'habitude et la même adresse (`http://localhost:5173`). Sinon : « Param Magasin » → charger les deux fichiers de l'étape 2.

### Comment bien travailler sur ce projet

Ce qui a coincé jusqu'ici, à ne pas refaire :

- **Choisis un modèle capable.** Un modèle local de 3 ou 7 milliards de paramètres (qwen2.5, qwen2.5-coder) ne tient pas ce code en tête. Il invente des fichiers (`path/to/Recipe.js`) et des champs qui n'existent pas (`recipe.season`), et il rend du code qui ne compile pas. Utilise Claude Code (partie 1), ou Aider avec un modèle Claude via l'API Anthropic. Si papa tient à un modèle local, limite-le à de petites demandes très précises et vérifie tout.
- **Lis avant d'écrire.** `nos-fiches/CLAUDE.md` contient les règles, quel que soit l'outil (Claude Code, Aider, AiderDesk). Avant de toucher un composant, lis-le en entier, ainsi que les composables qu'il utilise (`useNotes`, `useBasket`, `useAisles`, `useAppActor`).
- **Une donnée gardée = un champ du schéma.** Ce que papa saisit (mot, étoiles, compteur) va dans `RecipeNote` (`src/core/notes/RecipeNote.ts`) et passe par `saveNote`. Ajoute chaque nouveau champ au schéma. Pour le reste (réglage, liste), `useSavedSetting` dans `src/composables/useSavedData.ts`. Jamais `localStorage`, et pas deux endroits pour la même chose : les étoiles et « reproduite » ont été enregistrées deux fois pendant un temps, et les deux listes ne disaient plus la même chose.
- **Une logique, un seul endroit.** Les calculs vont dans `src/engine/` (sans Vue) et ne sont jamais copiés d'un composant à l'autre. Exemple : la saison est calculée dans `engine/season.utils.ts`.
- **Tous les textes dans `src/locales/fr.json`**, via `t()`. **Les couleurs du thème** (`text-muted`, `bg-surface`, `text-accent`…), jamais `text-black` ni `green-700` : sinon le texte disparaît en mode sombre.
- **Ce qu'on clique reste un `<button>`**, pour le clavier et le lecteur d'écran.
- **Git est la sauvegarde.** Pas de copies `Fichier.vue.txt` dans `src/` : on fait un commit par petite étape qui marche, avec un message clair en français. Pour revenir en arrière : `git restore <fichier>` (avant commit) ou `git revert` (après). Avec Aider, chaque modification est commitée automatiquement : relis le commit, et annule-le avec `/undo` s'il est faux.
- **Vérifie avant de dire « c'est fait »** : dans `nos-fiches/`, `npm run type-check && npm run lint && npm run build`, puis teste dans le navigateur sur ordinateur et en largeur téléphone. Les trois commandes passent sans erreur ni avertissement : garde-les ainsi.
- **Identité Git** : les commits de papa étaient signés « Your Name <you@example.com> ». Règle `git config user.name` avec un nom qu'il choisit. Le dépôt est public, donc pas d'adresse e-mail personnelle : laisse l'adresse par défaut, ou utilise l'adresse « noreply » de GitHub s'il a un compte.
- **Transmettre son travail à François.** Papa n'a pas les droits pour pousser sur GitHub. Ne lui fais créer ni compte ni jeton sans l'accord de François. Quand une modification est prête et vérifiée, crée des fichiers de patch avec `git format-patch origin/papamaman -o ../pour-francois`, et aide-le à les envoyer à François par e-mail. Si François l'ajoute un jour au dépôt, pousse sur une branche `papa/<sujet>`, jamais directement sur `papamaman`.

### Ta mémoire d'une session à l'autre

Le fichier **`MEMOIRE.md`**, à la racine, est ta mémoire pour ce projet : ce qu'il faut savoir de papa, ce qui est en cours, ce qui a été décidé. Lis-le au début de chaque session et mets-le à jour à la fin (quelques lignes datées, pas de roman). Il est versionné : François le lit aussi.

- **Claude Code** lit `CLAUDE.md`, qui renvoie vers `MEMOIRE.md`. Sa mémoire automatique (ce qu'il retient de lui-même, rangé dans le dossier utilisateur) peut garder les préférences de papa. Mais ce qui concerne le projet va dans `MEMOIRE.md`, pour que François le voie.
- **Aider** n'a pas de mémoire entre deux sessions. Le fichier `.aider.conf.yml` à la racine lui fait lire à chaque lancement `CLAUDE.md`, `nos-fiches/CLAUDE.md`, `HANDOFF.md` et `MEMOIRE.md`, en lecture seule. Pour mettre la mémoire à jour, ajoute `MEMOIRE.md` à la conversation (`/add MEMOIRE.md`). Le fichier `.aiderignore` lui cache les photos et les données, pour que sa carte du code reste petite.
- **AiderDesk** : s'il propose des règles ou une mémoire de projet, mets-y simplement « Lis CLAUDE.md, nos-fiches/CLAUDE.md, HANDOFF.md et MEMOIRE.md avant toute chose ».

### Le dépôt

- https://github.com/francisaustere/hellofresh, **public**.
- Branche `papamaman` : la version des parents (celle-ci). Branche `main` : le site personnel de François, sans les fichiers des parents. Ne pas fusionner `papamaman` dans `main`, ne pas pousser sur `main`.
- À la racine, `package.json` est un workspace npm sur `nos-fiches/` : `npm run dev` installe (`predev`) puis lance le site avec `--open`. Node ≥ 22.13 (`.nvmrc`).

### Ce qui est fait

- `nos-fiches/` : le site en Vue 3 + TypeScript strict + Vite + Tailwind 4 + XState + GSAP + vue-i18n + zod. Toutes les fonctions de l'ancien artefact y sont : galerie (recettes les plus commandées d'abord, recherche, filtres), fiche (badge cœur et remplacements, mot sur le plat, ingrédients selon le nombre de personnes, étapes, recettes avec les mêmes courses), mode cuisine pas à pas, liste de courses fusionnée, retrait d'une fiche avec annulation, liens directs `#r-<id>`.
- **Version de papa du 25 décembre 2026** :
  - **Importer une recette** depuis un lien HelloFresh ou une page `.html` enregistrée (en haut de la galerie). Le serveur de `npm run dev` fait le travail (`scripts/dev-api.mjs`, puis `scripts/import-recipe.mjs`) : il lit les données HelloFresh de la page (quantités pour 1 à 6 personnes, allergènes, ustensiles), écrit dans `../site-parents/data.json`, range la photo dans `img/imports/`, puis copie le tout dans l'app. Réimporter une recette la met à jour en gardant ses commandes et ses photos. Seuls un lien de recette hellofresh.fr ou un fichier `.html` sont acceptés. Ça ne marche donc pas sur un site mis en ligne.
  - **Temps** (corrigé le 25 décembre 2026, ils étaient inversés) : dans les données HelloFresh, `prepTime` est le « Temps total » de la page et `totalTime` le temps en cuisine. `scripts/hellofresh.mjs` les remet dans le bon sens ; ne pas les inverser à nouveau.
  - **Badge « cœur » des recettes importées** : l'import applique les règles de `../scripts/heart.mjs` avec le sel et les graisses saturées donnés par la page. S'il manque une de ces valeurs, le badge est **« Pas encore évalué »** (gris, niveau `unknown`), **jamais vert par défaut**. À garder absolument.
  - **Deux rangées d'étoiles** : « Note Perso » (celle de papa) et « Fréquence » (commandes + reproduite). Boutons − / + pour « reproduite » sur les cartes.
  - **Saisons** : une recette peut en avoir plusieurs (`engine/season.utils.ts`). Bouton « Saison » : Multi-saisons, Liste complète, Printemps, Été, Automne, Hiver. **Les saisons viennent du tableau de rayons de papa (colonne « Saison ») : c'est lui qui décide. Ne rien y corriger ni y deviner**, même si « courge » ou « courgette » semble mal classé : il ne veut pas qu'on y touche. Sans tableau, l'app devine avec des mots-clés.
  - **Bouton « Afficher »** : Fréquence, Les Mieux Notées, Les Plus Rapides, Ordre Alphabétique.
  - **Liste de courses** : nombre de personnes par recette, lignes regroupées par rayon, partage ou fichier texte avec +1 « reproduite ».
  - **« Param Magasin »** : charger ou sauvegarder les rayons (CSV) et les notes (JSON), « Portage App » (copie des recettes + sauvegarde).
- **Ce qui a changé après la version de papa** (relecture de François, 25 décembre 2026) :
  - Les étoiles et « reproduite » sont dans les notes, à un seul endroit. Au premier lancement, l'app reprend toute seule les anciennes clés et les laisse en place comme copie de secours. Les anciennes sauvegardes JSON se chargent toujours.
  - La « Fréquence » est la même sur la carte et sur la fiche. L'ordre des cartes ne bouge plus pendant qu'on appuie sur − / +.
  - Une recherche signale les fiches rangées dans les autres saisons, avec un bouton pour les voir.
  - Courses : « reproduite » n'augmente que si la liste a vraiment été enregistrée ou partagée. Vider la liste, retirer une recette ou effacer les rayons peut s'annuler.
  - Les 16 recettes importées ont été relues depuis leur page : vraies quantités pour chaque nombre de personnes, allergènes, « Poivre et sel » dans le placard et non à acheter. Le « Chow mein : nouilles sautées aux crevettes » a retrouvé ses 6 commandes.
  - Les étiquettes internes de HelloFresh (« pork-free », « season-winter »…) ne s'affichent plus.
- **À décider avec François** : le badge « cœur » ne tient pas compte de la friture ni de la panure (les wraps aux falafels et le durum kebab avec des frites sont verts). Rien n'est changé pour l'instant.
- Vérifié le 25 décembre 2026 dans le navigateur, avec le tableau et la sauvegarde de papa : 499 recettes, notes et étoiles, recherche, fiche, courses par rayon, partage, import (fichier et lien), ordinateur et largeur téléphone, clair et sombre. Les saisons sont les mêmes qu'avant pour les 499 recettes, et son tableau ressort identique. Pas testé : Windows.
- **Uniquement les recettes des parents** : vérifié le 25 décembre 2026 avec les historiques des deux comptes HelloFresh. Les 480 recettes d'origine ont toutes été livrées aux parents ; les 15 autres ont été importées par papa. Le site personnel de François (`site/`, `recipes.txt`, `manual/`) a été retiré de cette branche, il reste sur `main`. Ne pas le remettre ici. **Exception choisie par François** : 4 recettes à lui, bonnes pour le cœur à un petit remplacement près, ajoutées avec 0 commande (saumon en papillote & pistou, salade de grenailles & poulet grillé, wraps aux falafels, rigatoni au pesto verde).
- Les données sont dans le dépôt : `nos-fiches/public/data.json` (499 recettes) et `nos-fiches/public/img/` (photos). Rien à télécharger d'autre.

### Où sont les données de papa

Un seul fichier SQLite, **hors du dépôt** (il est public) et hors du dossier du site (qui peut être remplacé) : `nos-fiches-donnees/nos-fiches.db`, dans le dossier personnel de l'utilisateur (`C:\Users\<nom>` sur Windows). La variable `NOS_FICHES_DATA_DIR` permet d'utiliser un autre dossier : **mets-la pour tes essais**, pour ne pas écrire dans les vraies notes de papa.

- **Reprise des anciennes données** : à l'ouverture, l'app donne à la base ce que le navigateur est seul à avoir (notes, étoiles, rayons, liste de courses des versions d'avant). Pour une même note, la plus récente gagne. Rien n'est effacé du navigateur : ça reste comme copie de secours.
- **Copies** : une par jour d'utilisation, faite avant le premier changement du jour, dans `nos-fiches-donnees/sauvegardes/` (les 30 dernières).
- **Reprendre une copie** : arrêter le site, renommer `nos-fiches.db` (ne pas l'effacer), copier la sauvegarde voulue à sa place sous le nom `nos-fiches.db`, relancer.
- **Si le site est coupé pendant que la page est ouverte**, les changements attendent dans le navigateur et partent dans la base à la prochaine ouverture.

### Choix faits, à respecter

- **Les recettes viennent du JSON, ce que papa saisit va dans la base de l'ordinateur** (demandé par François le 25 décembre 2026, à la place du navigateur). Voir « Où sont les données de papa ». Le site est aussi en ligne depuis le 25 décembre 2026, avec sa propre base (`en-ligne/`). Seul François le met à jour.
- **Santé :** le site montre un badge cœur coloré et des remplacements d'ingrédients, **jamais de note chiffrée ni de quantité de sel**. Les conseils restent généraux et renvoient au médecin.
- `nos-fiches/public/data.json` et `img/` sont générés par les scripts de `scripts/` puis copiés avec `npm run sync-data` (dans `nos-fiches/`) ; l'import y ajoute des recettes. Ne pas les modifier à la main.
- **`scripts/build-parents.mjs` recrée `site-parents/data.json` et `img/` de zéro : le lancer tel quel effacerait les recettes importées par papa.** Les remettre ensuite (elles ont une photo dans `img/imports/`), ou les ajouter à `parents/recipes.txt` avant.
- Les sauvegardes de notes (`recettes-notes-backup-*.json`) sont personnelles et le dépôt est public : elles sont dans `.gitignore`, ne jamais les commiter.

### À lire avant de toucher au code

1. `MEMOIRE.md` (racine) : ta mémoire de projet, voir plus haut.
2. `README.md` (racine) puis `nos-fiches/README.md` : commandes et organisation du code.
3. `nos-fiches/CLAUDE.md` : règles du projet (conventions de code, vérifications avant de rendre la main, public visé).
4. `nos-fiches/docs/database.md` : seulement si on parle de mettre le site en ligne.

### Ce qui reste possible (rien n'est en cours)

- Mettre à jour les recettes après de nouvelles livraisons. C'est François qui le fait depuis son ordinateur, avec la chaîne `scripts/prefetch.mjs` → `build-data.mjs` → `build-parents.mjs`, puis `npm run sync-data`, puis un push sur `papamaman` (attention aux recettes importées, voir « Choix faits »). De ton côté : `git pull`. Si papa a importé des recettes entre-temps, `data.json` sera en conflit : fais-les d'abord envoyer à François.
- Importer les recettes **sur le site en ligne** : elles sont tout de suite sur tous les appareils des parents. Une recette importée sur l'ordinateur n'apparaît en ligne qu'après une mise à jour par François. Ne rien lancer dans `en-ligne/`.

### Si quelque chose ne marche pas

- `npm run dev` refuse de démarrer : vérifier `node --version` (22.13 ou plus ; avant, il manque la base de données intégrée, « No such built-in module: node:sqlite »).
- Page blanche ou « Les fiches n'ont pas pu être chargées » : vérifier que `nos-fiches/public/data.json` existe (`git status`, `git pull`).
- `git pull` refuse de marcher : voir « Remettre le dossier de papa d'aplomb ».
- « Les fiches n'ont pas pu être chargées » alors que `data.json` est là : la base ne s'ouvre pas. Le Terminal affiche la raison (ligne `[local-api] /api/load-data`). L'app préfère s'arrêter plutôt que d'afficher un site vide.
- Les notes ont disparu : elles sont dans `nos-fiches-donnees`, pas dans le navigateur. Reprendre une copie comme expliqué dans « Où sont les données de papa ».
