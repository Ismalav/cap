# Cap

Suivi d'objectifs personnel, gratuit et local, sur PC et Android : sport, stream ou vidéo de la semaine, japonais, repas, emploi du temps, budget et voyage au Japon, avec des streaks.

| Nuit violette | Heure bleue | Encre noire |
| --- | --- | --- |
| ![Accueil en Nuit violette](docs/nuit.webp) | ![Accueil en Heure bleue](docs/heure-bleue.webp) | ![Accueil en Encre noire](docs/encre-noire.webp) |

**Télécharger :** [dernière version](https://github.com/Ismalav/cap/releases/latest). Android : le fichier `.apk`. Windows : le `.zip`, à décompresser, puis lancer `Cap.exe`. Les versions suivantes se proposent dans l'application.

Projet créé par Ismalav. Une IA a aidé à la création de l'application.

## Installer et mettre à jour

- PC, depuis le code : fermer Cap (icône près de l'horloge, « Quitter »), puis `npm run install:pc`.
- Téléphone : `npm run dist:android`, puis `npm run install:pc`. Dans Cap sur le PC : Réglages, Synchro, « Installer l'application sur le téléphone ».
- Synchro (une seule fois) : `npm run relais`. La commande ouvre la connexion à Cloudflare (compte gratuit), installe le relais et le relie au PC. Ensuite : Réglages, Synchro, « Relier le téléphone ».

## Essayer et vérifier

- `npm test` : règles de calcul (streaks, jokers, planning, budget, voyage, synchro, import CSV).
- `npm run build`, puis `npx electron scripts/essai.cjs --mode=neuf` (puis `relance`, `rempli`, `v3`, `v5`, `rappel`) : vraie application, données jetables, captures dans `captures/`. Le mode `v4` fait de vraies recherches de prix.
- `node scripts/essai-telephone.mjs relier` (puis `hors-ligne`, `retour`, `rappel`, `prix`) : téléphone ou émulateur branché, avec un relais local (`wrangler dev` dans `relais/`). Efface les données de Cap sur l'appareil branché.
- `npx electron scripts/essai.cjs --mode=v6` et, en même temps, `npx electron scripts/essai-carnet.cjs` : lien avec Carnet.

## Où sont les choses

- Nom de l'application : `app.config.json` (champ `name`). Ne pas changer `dataDir` ni `appId`.
- Données du PC : `%APPDATA%\CapDonnees\donnees\donnees.db`, sauvegardes dans `sauvegardes\` (7 jours).
- `src/core/` : règles pures et testées. `src/pages/` : écrans. `src/store/` : stockage, synchro, rappels, prix. `electron/` : fenêtre, SQLite, rappels, recherche de prix, lien avec Carnet. `relais/` : relais Cloudflare. `android/` : application Android.
- `src/pays/japon.json` : villes, devise, postes et niveaux de confort. Un autre pays = un autre fichier.

## Thèmes

- La liste est dans `src/themes/index.ts` ; chaque thème a son CSS (`[data-habillage="…"]`) et ses icônes (`npm run icons`). Chaque appareil garde le sien (Réglages, Thème).
- « Nuit violette » (`src/themes/nuit/`) : `scenes.ts` contient les modèles 3D, `style.ts` leur rendu tramé.
- « Heure bleue » (`src/themes/bleue/`) : mêmes fichiers, rendu en aplats avec reflets d'eau. Modèles, sons et icône originaux, dans l'esprit des menus de jeux de rôle japonais.
- « Encre noire » (`src/themes/encre/`) : affiche en noir sur papier. `scenes.ts` décrit les cases (image et cadrages), `images.ts` les gravures, préparées par `scripts/gravures.mjs`.
- Commun à tous (`src/themes/`) : `moteur.ts` (three.js), `outils3d.ts`, `sons.ts` (sons fabriqués par l'appli), `effets.ts` (changement de page, tâche cochée). Après avoir ajouté un mot japonais, l'inscrire dans `scripts/polices.mjs` et lancer ce script.
- Ajouter un thème : une ligne dans `index.ts`, un dossier avec CSS, `style.ts` et `scenes.ts`, ses sons,  un dessin dans `scripts/make-icons.cjs`, et un alias dans `AndroidManifest.xml` et `IconePlugin.java` pour l'icône du téléphone.
- Essais : `npx electron scripts/essai.cjs --mode=theme` (ou `palier`, et `CAP_THEME=bleue` devant pour essayer Heure bleue), et `node scripts/essai-theme-tel.mjs` sur un téléphone de test (après `node scripts/android.cjs --essai`).
- Images : estampes du domaine public de Yoshitoshi (accueil) et Hokusai (voyage), prises sur Wikimedia Commons puis retouchées. Encre noire : gravures de Dürer (Saint Michel, Les Quatre Cavaliers, Le Chevalier, la Mort et le Diable), Redon (Apocalypse, La Fleur du marécage, Parsifal) et John Martin, publiées en CC0 par le Cleveland Museum of Art ; Œil-ballon de Redon et portrait de Charles Dana Gibson, domaine public, Wikimedia Commons. Polices Archivo, Dela Gothic One, Inter Tight, Host Grotesk et Zen Kaku Gothic New (licence OFL).

## Mises à jour

- `npm run release -- minor "Ce qui change"` fabrique la version et écrit `release/version.json` : Cap installé sur ce PC propose « Mettre à jour », se ferme, se remplace et se relance (`electron/maj.cjs`, `maj.ps1`).
- Ensuite, `npm run release -- envoyer` met en ligne ce qui vient d'être fabriqué. L'appli et l'APK vont dans le dépôt `depot` de `app.config.json` ; le téléphone les propose alors à son tour. Aucune donnée n'est envoyée.
- L'APK est signé avec une clé gardée hors du projet (`~/android-dev/cap-cle.jks`). Sans elle, le téléphone refuse les mises à jour.

## Données

Tout est un journal de changements (`src/core/journal.ts`). Chaque changement a une étiquette de temps unique : le rejouer ne crée pas de doublon, et pour un même champ le plus récent gagne, l'ancien restant dans le journal. Streaks, jokers, soldes et estimations ne sont jamais stockés : ils sont recalculés. Les montants sont des centimes entiers.

## Ce qui sort de l'appareil

- La synchro : chiffrée sur l'appareil (AES-GCM). Le relais ne voit que des paquets illisibles.
- La recherche de prix, depuis le PC : villes, dates, durée, confort et ville de départ. Avec l'abonnement, Claude Code y joint l'adresse du compte Claude et le dossier utilisé. La clé API, facultative, est chiffrée par Windows dans `cle-ia.bin` et ne quitte jamais le PC, sauf vers Anthropic.
- La recherche de mise à jour : une demande anonyme à GitHub, au lancement puis toutes les 4 h, sur Android même quand l'application est fermée (`MajWorker.java`), pour envoyer une notification.
- Le taux de change : une demande anonyme « euro vers yen » à frankfurter.dev.

## Lien avec Carnet

Cap écoute uniquement sur `127.0.0.1`, avec un mot de passe renouvelé à chaque lancement (`lien.json`). Carnet peut lire les tâches du jour, en cocher une et ouvrir Cap. Il ne garde aucune donnée.
