# Nos fiches HelloFresh

Le site de recettes de papa et maman : toutes les recettes déjà commandées, la liste de courses, le mode cuisine pas à pas.

Installation pas à pas et état du projet : voir [HANDOFF.md](HANDOFF.md).

## Lancer le site

Il faut Node.js 22.13 ou plus récent (https://nodejs.org, version « LTS »).

```bash
npm run dev
```

Le site s'ouvre dans le navigateur sur http://localhost:5173. Pour l'arrêter : Ctrl + C dans le terminal.

## Mettre à jour

```bash
git pull
npm run dev
```

## Pour l'agent qui aide

- Le site est dans `nos-fiches/` (Vue 3 + TypeScript). Lire `nos-fiches/README.md` et `nos-fiches/CLAUDE.md`.
- `npm run dev` à la racine installe ce qu'il faut puis lance le site.
- Ce que papa saisit (mots, étoiles, rayons, liste de courses) est dans une base SQLite sur l'ordinateur, hors du dépôt : dossier `nos-fiches-donnees`, voir HANDOFF.md.
- Les recettes et photos sont déjà dans le dépôt (`nos-fiches/public/`), rien à télécharger d'autre.
