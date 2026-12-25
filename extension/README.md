# Mes fiches → Carrefour

Extension Chrome qui remplit ton panier carrefour.fr avec la liste de courses de Mes fiches.

## Installer (une fois)

Sans ce dossier sous la main : le bandeau de Mes fiches donne l'extension à télécharger (`npm run deploy` y met la dernière version), à décompresser d'abord.

1. Ouvre `chrome://extensions` dans Chrome.
2. Active **Mode développeur** (en haut à droite).
3. Clique **Charger l'extension non empaquetée** et choisis ce dossier `extension`.

## Utiliser

1. Sur carrefour.fr, connecte-toi et choisis **Drive** ou **Livraison** (et ton magasin) avec le bouton en haut du site. Sans ça, Carrefour refuse tout ajout au panier.
2. Dans Mes fiches, ouvre **Courses** et clique **Remplir mon panier Carrefour**.
3. Carrefour s'ouvre avec un panneau à droite. Pour chaque ingrédient, choisis un produit la première fois : l'extension le retient. Ajuste les quantités, ou « Je l'ai déjà ».
4. Clique **Ajouter … au panier**. Tu choisis ensuite ton créneau et tu commandes toi-même : l'extension ne paie jamais.

## Mettre à jour

Remplace les fichiers du dossier, puis clique la flèche ronde de l'extension dans `chrome://extensions`.

## Bon à savoir

- Tes choix de produits restent dans Chrome (stockage de l'extension), sur cet ordinateur.
- La liste passe dans l'adresse après `#` : elle reste dans ton navigateur et n'est pas envoyée aux serveurs de Carrefour.
- L'extension utilise la recherche et le panier que carrefour.fr utilise lui-même. Si Carrefour change son site, elle peut cesser de marcher.
