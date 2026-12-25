# Mettre l'app en ligne

Ce dossier contient ce qu'il faut en plus de `nos-fiches/` pour avoir l'app sur Internet : la connexion et la base partagée. Il ne sert qu'à François. Papa n'a rien à y faire, et son app marche sans.

- **Cloudflare** héberge l'app et la base (offre gratuite).
- **Google Cloud** donne seulement l'identifiant du bouton « Se connecter avec Google ». Rien n'y est hébergé.

Seules les adresses autorisées entrent. Chaque adresse est rattachée à un **espace** : deux adresses du même espace partagent notes, étoiles, rayons et liste de courses.

**Le dépôt est public : ne jamais y écrire une adresse e-mail, le code secret de Google ou un lien personnel.**

## Mise en ligne (une seule fois)

Dans ce dossier, avec Node 22.19 ou plus récent :

### 1. Se connecter à Cloudflare

```bash
npm install
```

```bash
npx wrangler login
```

Une page s'ouvre dans le navigateur : choisir le compte Cloudflare qui doit héberger l'app. Pour vérifier lequel est utilisé :

```bash
npx wrangler whoami
```

### 2. Créer la base, en Europe

```bash
npx wrangler d1 create nos-fiches --jurisdiction eu
```

Copier le `database_id` affiché dans `wrangler.jsonc`.

### 3. Mettre en ligne une première fois

```bash
npm run deploy
```

L'adresse du site s'affiche : `https://nos-fiches.<compte>.workers.dev`. La connexion Google ne marche pas encore.

### 4. Créer l'identifiant Google

Sur https://console.cloud.google.com/auth/clients, avec un compte Google de François :

1. Créer un projet « Nos fiches ».
2. **Branding** : nom de l'app « Nos fiches » et adresse de contact.
3. **Audience** : « External ». En mode test, ajouter comme utilisateurs de test les adresses Google autorisées.
4. **Clients**, « Create client », type « Web application ». Dans « Authorized redirect URIs », mettre l'adresse du site suivie de `/api/login/callback`.
5. Copier l'identifiant (« Client ID ») dans `GOOGLE_CLIENT_ID` de `wrangler.jsonc`.
6. Donner le code secret (« Client secret ») à Cloudflare. La commande le demande, il ne s'écrit nulle part ailleurs :

```bash
npx wrangler secret put GOOGLE_CLIENT_SECRET
```

Puis remettre en ligne :

```bash
npm run deploy
```

### 5. Autoriser les adresses

```bash
npm run compte -- ajouter prenom@gmail.com parents
```

Le dernier mot est le nom de l'espace. La personne va ensuite sur le site et se connecte avec Google, ou appuie sur « Créer un compte » et choisit un mot de passe. Les autres adresses sont refusées.

Le site ne vérifie pas que l'adresse est bien à la personne qui crée le compte : n'ajouter une adresse que peu avant qu'elle s'en serve. Une fois le compte créé, personne d'autre ne peut le reprendre.

Pour un mot de passe oublié, ou en cas de doute sur qui a créé le compte, créer un lien :

```bash
npm run compte -- lien prenom@yahoo.com https://nos-fiches.<compte>.workers.dev
```

La personne ouvre le lien, entre son adresse et choisit son mot de passe. Ensuite elle se connecte avec les deux, sur tous ses appareils. Le lien marche une fois, pendant 7 jours. Ne pas l'ouvrir à sa place, et ne l'envoyer qu'à elle.

Choisir un nouveau mot de passe déconnecte ses autres appareils. Le site n'envoie pas d'e-mails.

### 6. Reprendre les notes de papa

Sur son ordinateur : « Courses », « Param Magasin », « Sauvegarder les rayons et les notes ». Puis, sur le site en ligne, au même endroit : « Charger… » pour chacun des deux fichiers. La liste de courses en cours ne suit pas.

Ensuite, n'utiliser que le site en ligne : l'app de son ordinateur garde sa propre base, et les deux ne se parlent pas.

## Après

| Besoin | Commande |
|---|---|
| Mettre à jour l'app ou les recettes | `npm run deploy` |
| Voir qui a accès | `npm run compte -- liste` |
| Retirer quelqu'un (les notes restent dans l'espace) | `npm run compte -- retirer prenom@gmail.com` |
| Essayer sur cet ordinateur | `npm run dev`, puis `npm run compte -- … --local` |
| Lancer les tests | `npm run check` |

**Importer une recette** marche aussi en ligne, avec un lien HelloFresh. La recette est rangée dans la base (table `recipes`), pour l'espace de la personne seulement ; sa photo reste chez HelloFresh. Le programme ne fait qu'aller chercher la page : c'est le navigateur qui la lit, car l'offre gratuite laisse trop peu de temps de calcul.

Une recette importée sur l'ordinateur, elle, va dans les fichiers du projet : elle n'apparaît en ligne qu'après `npm run deploy`, et pour tous les espaces. « Portage App » n'existe que sur l'ordinateur.

Cloudflare garde l'historique de la base pendant 7 jours : `npx wrangler d1 time-travel info nos-fiches`.

Quelqu'un reste connecté 180 jours, prolongés à chaque utilisation. Les recettes (avec le nombre de commandes et la date de la dernière) et les photos sont lisibles par quiconque a l'adresse du site, comme dans le dépôt. Les notes, les rayons et les courses, non.
