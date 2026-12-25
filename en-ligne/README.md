# Mes fiches en ligne

`site/` est la page, `en-ligne/` ce qu'il faut en plus sur Internet : les comptes et la base partagée. Cloudflare héberge les deux (offre gratuite). Google ne fournit que le bouton « Se connecter avec Google ».

Seules les adresses autorisées entrent. Chaque adresse est rattachée à un **espace** : deux adresses du même espace partagent notes, fiches retirées et liste de courses.

**Le dépôt est public : ne jamais y écrire une adresse e-mail, le code secret de Google, un lien personnel ni l'adresse du site.**

Même système que le site des parents (branche `papamaman`), avec une base à part : une correction faite dans l'un est à reporter dans l'autre.

| Besoin | Commande, dans ce dossier |
|---|---|
| Essayer sur cet ordinateur | `npm run dev`, puis http://localhost:8737 |
| Autoriser une adresse | `npm run compte -- ajouter prenom@gmail.com maison` |
| Mot de passe oublié | `npm run compte -- lien prenom@gmail.com https://mes-fiches.<compte>.workers.dev` |
| Voir qui a accès | `npm run compte -- liste` |
| Retirer quelqu'un (les notes restent dans l'espace) | `npm run compte -- retirer prenom@gmail.com` |
| Mettre à jour la page ou les recettes | `npm run deploy` |
| Lancer les tests | `npm run check` |

Ajouter `--local` aux commandes `compte` pour la base d'essai de cet ordinateur.

La personne autorisée va sur le site et se connecte avec Google, ou appuie sur « Créer un compte » et choisit un mot de passe. Le site ne vérifie pas que l'adresse est bien à elle : n'ajouter une adresse que peu avant qu'elle s'en serve. Une fois le compte créé, personne d'autre ne peut le reprendre.

Le lien de mot de passe marche une fois, pendant 7 jours. Ne l'envoyer qu'à la personne, et ne pas l'ouvrir à sa place.

## Refaire l'installation

1. `npm install`, puis `npx wrangler login`.
2. `npx wrangler d1 create mes-fiches --jurisdiction eu`, et copier le `database_id` dans `wrangler.jsonc`.
3. `npm run deploy`.
4. Bouton Google, sur https://console.cloud.google.com/auth/clients : ajouter l'adresse du site suivie de `/api/login/callback` dans « Authorized redirect URIs », puis `npx wrangler secret put GOOGLE_CLIENT_SECRET`.

Les recettes et les photos sont lisibles par quiconque a l'adresse du site, comme dans le dépôt. Les notes et les courses, non.
