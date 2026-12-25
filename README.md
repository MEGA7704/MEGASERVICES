# MEGA SERVICES ERP — V1.7.13 — En-tête acheteur horizontal

Application indépendante des anciens logiciels MEGA. Interface française, Cloudflare Pages Advanced Mode, API Worker, D1, KV et R2.

## Liaisons Cloudflare
| Binding dans le code | Ressource existante |
| --- | --- |
| DB | finalmega_d1 — 1112fd56-e5b4-4ea7-a5c8-a2027ba391d9 |
| KV | finalmega_kv — 2c56a84aca5249dba1a87984c94c6f71 |
| R2 | finalmega-r2 |

Les valeurs sont déjà inscrites dans wrangler.toml. Le compte Cloudflare qui déploie doit posséder ces ressources. Aucun jeton ni mot de passe n'est inclus.

## V1.7.13 — Logo et menu acheteur sur une seule ligne
Pour les acheteurs connectés, le logo MEGA BOUTIQUE est à gauche et les sept actions (huit avec Espace ERP) à droite, dans une seule rangée de grille. La barre utilise toute la largeur : libellés complets puis courts, pictogrammes sur les petits écrans ; le logo reste visible, sa signature textuelle se masque quand nécessaire. Le même en-tête est utilisé sur les pages historiques du marché sans modifier le menu des visiteurs. Aucun changement SQL, aucun changement des sessions. Redéployer public complet. Tests API/DOM et assertions CSS réussis ; test de dimensions Chromium fourni mais navigateur indisponible, déploiement distant non vérifié.

## V1.7.12 — Menu acheteur compact et paramètres regroupés
Le raccourci Mon espace boutique est retiré du catalogue public pour les comptes professionnels connectés. Espace ERP reste disponible. Les coordonnées de livraison sont intégrées à Paramètres, aux côtés du profil et du mot de passe, avec sauvegardes séparées. Les anciennes URL /client/livraison et /commerce/coordonnees-livraison restent accessibles et sélectionnent Paramètres ; les anciennes adresses multiples conservent leurs opérations. Le menu partagé comporte 7 actions pour les acheteurs et 8 avec session ERP, en une ligne sur toute la largeur, avec libellés courts puis icônes sur les écrans étroits. Aucun changement SQL ni modification des liaisons. Redéployer public complet. Tests API et DOM simulé réussis ; navigateur réel et déploiement distant non vérifiés.

## V1.7.11 — Deux sessions, deux actions indépendantes
Si le compte professionnel et le compte acheteur sont connectés, le menu affiche à la fois Espace ERP et Déconnexion. Espace ERP conserve les deux sessions et retourne à l'espace du rôle professionnel. Déconnexion appelle exclusivement POST /api/market/logout : le cookie et le jeton acheteur sont révoqués, le compte professionnel reste actif. Le catalogue réaffiche alors Connexion et Espace ERP. Un acheteur sans session professionnelle dispose de Déconnexion seule ; un professionnel sans session acheteur dispose d'Espace ERP et de Connexion. Le menu partagé des anciens et nouveaux parcours tient sur une ligne : 8 ou 9 colonnes, libellés raccourcis puis icônes accessibles sur écrans étroits. Aucun changement SQL. Redéployer le dossier public complet. Tests API et DOM simulé réussis ; navigateur réel indisponible dans cet environnement, déploiement distant non vérifié.

## V1.7.10 — Retour ERP depuis l’espace commercial
Le catalogue MEGA BOUTIQUE et les pages acheteur historiques détectent séparément la session professionnelle (API /api/me, sans exiger un abonnement Boutique). Si elle est active, le menu propose Espace ERP à la place de Déconnexion ; les administrateurs, agents et utilisateurs lecture seule reviennent à Mes logiciels, le Super Admin à son tableau de bord. Si une session acheteur est également active, les huit actions et les données acheteur restent disponibles, seule la dernière action change. Le lien de retour n'appelle aucune API de déconnexion. Les visiteurs conservent la connexion acheteur et les acheteurs seuls conservent Déconnexion. Aucune nouvelle migration ; redéployer public complet. Tests locaux API/DOM, pas de déploiement distant.

## V1.7.9 — Menu ERP horizontal et groupé
Le menu latéral du portail connecté /espace/* est remplacé par une barre horizontale unique, sans défilement horizontal, avec groupes Logiciels, Abonnements, Administration (administrateur uniquement), Espace commercial et Compte. Le menu Super Admin est également regroupé en Pilotage, Logiciels, Abonnements, Administration et Compte. Chaque sous-menu se ferme à la sélection, au clic extérieur, à Échap ou à l’ouverture d’un autre groupe. Le profil, le changement de mot de passe et la déconnexion ERP restent accessibles dans Compte. Les libellés deviennent courts sur petits écrans. Les menus métier des 16 logiciels et leur volet rétractable restent intacts. Les routes, droits, données, abonnements et sessions sont conservés. Aucune migration nouvelle. Déployer public complet. Tests API et DOM simulé ; rendu navigateur réel et déploiement Cloudflare non vérifiés.

## V1.7.8 — Sortie du logiciel sans déconnexion ERP
Dans chaque logiciel, le bouton Quitter le logiciel revient à Mes logiciels (Espaces logiciels pour le Super Admin), sans révoquer le cookie ou la session ERP. Dans MEGA BOUTIQUE, le bouton retour attend les sauvegardes en cours avant de naviguer. L’ancienne API de déconnexion vendeur ne révoque plus la session ERP, y compris pour les anciennes pages encore en cache. La déconnexion générale reste disponible dans l’espace ERP avec le bouton Déconnexion ERP et révoque réellement la session professionnelle. La déconnexion acheteur reste indépendante. Les délais d’expiration, la révocation et les protections de compte en cas de changement de mot de passe sont inchangés. Pas de nouvelle migration. Redéployer public complet, dont _worker.js. Tests locaux API et interface simulée ; aucun déploiement distant.

## V1.7.7 — Volet ERP dans tous les logiciels
L’étiquette ESPACE ERP est désormais affichée sur chaque page des 16 logiciels professionnels, y compris MEGA BOUTIQUE intégrale et ses anciennes rubriques. Les interactions sont partagées dans public/erp-drawer.js. Le menu est adapté au rôle : administrateur local, agent/lecture seule (sans liens de gestion des utilisateurs, demandes de mot de passe ou audit), Super Admin (rubriques de la super-administration). Les routes et leurs contrôles serveur sont inchangés. Le volet se referme à la sélection, au second clic, au clic extérieur, à Échap et à tout changement de page. Les menus métier sont conservés, avec déplacement des raccourcis Mes logiciels et demandes de mot de passe dans le volet. Une marge latérale protège les commandes du menu métier. Le volet n’est pas affiché sur les pages publiques ni dans l’espace acheteur. Redéployer le dossier public complet. Aucun SQL nouveau. Tests locaux des 16 logiciels et des rôles ; pas de déploiement distant.

## V1.7.6 — Volet ERP rétractable
Dans la gestion MEGA BOUTIQUE, le menu horizontal ne présente plus les liens Mes logiciels MEGA, Demandes de mot de passe et Anciennes commandes (V1.5). L’étiquette ESPACE ERP au milieu du bord gauche déploie verticalement les liens de l’espace professionnel (logiciels, catalogue, abonnements, paiements, profil, utilisateurs, demandes de mot de passe, journal d’audit, espace commercial, changement de mot de passe et accueil). Le volet se replie à la sélection, à un second clic, au clic extérieur ou à Échap. Les liens utilisent les routes ERP existantes et attendent les sauvegardes vendeur en cours avant navigation. Le lien des anciennes commandes est retiré, mais leurs données et leur ancienne route sont conservées. Aucun changement aux droits, aux commandes, ni aux liaisons D1/KV/R2. Déployer public complet. Aucune nouvelle migration. Tests locaux, pas de déploiement distant.

## V1.7.5 — Popup de connexion professionnelle
Le menu public du portail contient Espace commercial, Nos logiciels et Connexion (plus de bouton Créer un compte dans le menu). Connexion ouvre un dialogue natif responsive avec deux modes, connexion et inscription. Le bouton d’inscription dans la bannière ouvre directement le mode inscription. Le formulaire professionnel unique utilise les API existantes /api/login et /api/register. Aucune sélection de rôle : le rôle enregistré côté serveur ouvre le tableau de bord Super Admin, le catalogue administrateur ou Mes logiciels pour agent/lecture seule. Les retours protégés valides sont conservés ; les contrôles de rôle et d’abonnement restent actifs. L’inscription publique crée uniquement un espace indépendant avec son administrateur. Les comptes des utilisateurs internes sont toujours créés par leur administrateur. Affichage/masquage du mot de passe et récupération professionnelle conservés. Les anciennes URL directes /connexion et /inscription restent fonctionnelles et les pages de récupération accessibles. Le popup acheteur reste indépendant. Aucune nouvelle migration ; redéployer public complet. Tests locaux API/DOM, pas de déploiement distant.

## V1.7.4 — Accès direct à MEGA SERVICES
Le bouton « Gérer ma boutique » du catalogue public pointe vers la racine du site (https://megaservices.pages.dev/), sans passage par le formulaire professionnel. Connexion acheteur, menus connectés, gestion des boutiques et données inchangés. Déployer le dossier public complet. Aucune nouvelle migration SQL.

## V1.7.3 — Correction de l’accès client
La V1.7.2 masquait les erreurs de chargement après une connexion acceptée. Le nouvel endpoint /api/boutique-pro/client/session vérifie le cookie acheteur et charge le registre dans une même réponse, sans basculer vers l’identité professionnelle. Le formulaire affiche désormais l’erreur réelle et le menu client apparaît après vérification de la session. Une table gg_client_state manquante est créée avec le schéma 0007 ; un registre absent est initialisé sans écraser les registres existants. Les données invalides sont signalées, jamais supprimées automatiquement.
Déployer le dossier public COMPLET, y compris _worker.js et boutique-pro-assets. Aucune migration nouvelle si 0001 à 0008 sont installées. Catalogue : https://megaservices.pages.dev/boutique-pro?v=1.7.3. Diagnostic après connexion : /api/boutique-pro/client/session (ne pas partager la réponse contenant des données personnelles). Si une erreur CLIENT_STATE subsiste, vérifier la migration 0007 et les liaisons D1. Tests locaux ; pas de déploiement distant.

## V1.7.2 — Menu du client connecté
Dès la réussite de la connexion acheteur, le menu est remplacé dans la page par les huit actions : Accueil, Mon panier (compteur), Mes commandes, Mes favoris, Mon historique d’achats, Mes coordonnées de livraison, Paramètres, Déconnexion. Le nom du client, Connexion, Créer un compte et le bouton Logiciels ne figurent pas dans le menu connecté. La barre commune est une grille d'une seule ligne ; sur les écrans moyens les libellés sont courts et sur téléphone les actions utilisent des icônes étiquetées. Les anciennes pages /commerce/ conservent leurs données et destinations historiques, mais adoptent la même présentation ; les liens historiques sont également accessibles dans les rubriques correspondantes du nouvel espace /client/. Les menus professionnels ne sont pas modifiés.
Déployer le dossier public complet, aucune nouvelle migration SQL si 0008 est déjà en place. Catalogue : https://megaservices.pages.dev/boutique-pro?v=1.7.2. Tests de rendu DOM simulé et API SQLite réussis, sans contrôle visuel dans un navigateur réel ni déploiement distant.

## V1.7.1 — Accès acheteur sur le catalogue public
Le menu public MEGA BOUTIQUE ne contient plus « Mes logiciels MEGA ». « Connexion » ouvre un dialogue natif (popup) proposant connexion et création d'un compte acheteur. L'inscription et la connexion utilisent exclusivement les API existantes /api/market/register et /api/market/login, avec le cookie acheteur distinct ; aucun accès professionnel n'est créé. Le dialogue dispose d'une fermeture, de l'affichage/masquage du mot de passe et d'erreurs intégrées. Après connexion, la page produit, le catalogue ou l'espace client initial est rechargé. Le lien « Gérer ma boutique » conserve sa destination professionnelle. Les liens ERP sont conservés dans les espaces de gestion.
Déployer le dossier public complet. Aucune migration nouvelle si 0008 est déjà appliquée. Catalogue : https://megaservices.pages.dev/boutique-pro?v=1.7.1. Les tests d'API SQLite et de rendu DOM simulé sont réussis ; le rendu en navigateur réel et le déploiement restent à vérifier. Aucun circuit de récupération de mot de passe acheteur n'est ajouté ; le circuit professionnel V1.7.0 reste inchangé.

## V1.7.0 — Connexion professionnelle et mot de passe oublié

La page /connexion est remaniée en bleu et blanc, avec formulaire responsive, libellés, boutons alignés et commande Afficher/Masquer. Les formulaires professionnels et les champs de mot de passe du portail utilisent la même commande. La destination initiale du logiciel est conservée après connexion ou récupération.

### Installation
1. Sauvegarder la base D1.
2. Si 0001 à 0007 sont déjà appliquées, exécuter **uniquement migrations/0008_password_recovery.sql** dans la console D1 (copier le SQL, pas le nom du fichier). Aucune table existante n'est supprimée. La migration crée une table, deux index et un déclencheur. « Cette requête n'a renvoyé aucune donnée » sans erreur est normal.
3. Vérifier avec : `SELECT name FROM sqlite_master WHERE name IN ('password_recovery','password_recovery_open','password_recovery_status','password_recovery_identity_change');` — quatre lignes attendues.
4. Déployer le dossier public complet. Garder les trois bindings existants. Aucun secret supplémentaire ni service d'envoi nécessaire.
5. Accéder à /connexion?v=1.7.0.

### Fonctionnement réel
- Demande depuis /mot-de-passe-oublie, avec l'adresse professionnelle. Réponse générique pour ne pas révéler l'existence d'un compte. Demande en attente pendant 7 jours maximum.
- Super Admin : /superadmin/demandes-mot-de-passe, demandes des administrateurs.
- Administrateur : /espace/demandes-mot-de-passe, demandes des agents et utilisateurs en lecture seule de sa propre entreprise. L'administration locale ne peut plus créer, modifier ni promouvoir un autre administrateur ; ces opérations relèvent du Super Admin.
- Le responsable vérifie l'identité via un canal déjà connu, coche la confirmation et génère un code aléatoire de 32 caractères, affiché une seule fois et valable 30 minutes. Il le transmet hors plateforme au demandeur vérifié. Les codes sont hachés côté D1. Aucun envoi SMS, e-mail ni WhatsApp automatique n'est configuré.
- Le demandeur ouvre /reinitialiser-mot-de-passe, saisit son adresse, le code et un nouveau mot de passe (12 caractères minimum). La consommation du code, le changement de mot de passe, la suppression des sessions précédentes et la journalisation sont regroupés dans une transaction D1. Un code utilisé, expiré, refusé ou révoqué ne peut pas servir. Un changement d'identité ou de mot de passe invalide les demandes ouvertes.
- Le Super Admin lui-même et les acheteurs du marché ne sont pas concernés par ce circuit professionnel ; récupération du Super Admin via procédure d'exploitation distincte, non ajoutée ici.

Tests : `node tests/routes.cjs`, `node tests/smoke.mjs`, `node tests/auth-render.cjs`, `node tests/boutique-render.cjs`, `node --experimental-vm-modules tests/catalogue-render.cjs`. Les API sont testées avec SQLite et les interfaces avec DOM simulé. Le navigateur Chromium réel n'est pas installé dans cet environnement et le déploiement Cloudflare n'a pas été effectué.

## Correctif V1.6.3 — Catalogue public

Le module public appelait une fonction inexistante (`shuffleCatalog`). Elle est désormais exportée et importée explicitement par le module de pagination. Le mélange aléatoire ne modifie pas les données ni les identifiants. Les pages et filtres utilisent le même ordre au cours d'une consultation. Les fiches produit et service sont recherchées directement dans les offres disponibles, sans dépendre du mélange. Logo réduit et lien de retour au catalogue rétabli. La connexion acheteur conserve la fiche d'origine ; le lien de gestion professionnelle conserve sa destination.

- Déployer le dossier `public` entier. Aucune nouvelle migration SQL si 0007 est déjà appliquée.
- Catalogue : https://megaservices.pages.dev/boutique-pro?v=1.6.3
- Gestion : https://megaservices.pages.dev/gestion/dashboard?v=1.6.3
- Les tests locaux exécutent les vrais modules avec 53 offres et vérifient trois pages, recherche, catalogue vide, produit, service, vitrine, panier, favoris et accès invité. Exécuter `node --experimental-vm-modules tests/catalogue-render.cjs`. Les tests API et de gestion sont également réalisés. Le test Chromium réel a été tenté, mais le binaire du navigateur est absent ; le test de rendu utilise un DOM simulé. Aucun déploiement distant n'a été effectué.

## Correctif V1.6.2 — Initialisation des registres Boutique

L'erreur `db.obligations is undefined` provenait du chargement d'une ancienne sauvegarde incomplète après l'initialisation des registres. Le serveur et le navigateur partagent désormais une normalisation du schéma, avant tout rendu ou traitement. Les onze registres sont complétés s'ils sont absents, sans écraser les données existantes ; une valeur de registre malformée est signalée plutôt qu'effacée. Les données complétées sont persistées lors d'une sauvegarde normale.

- Aucune migration SQL supplémentaire si 0007 est déjà appliquée. Ne pas réinitialiser D1.
- Déployer le dossier public complet, notamment `_worker.js`, `_routes.json` et `boutique-pro-assets/schema.js`.
- Ouvrir https://megaservices.pages.dev/gestion/dashboard?v=1.6.2 après déploiement.
- Vérifications locales : `node tests/routes.cjs`, `node tests/smoke.mjs`, `node tests/boutique-render.cjs`. Ce dernier teste l'initialisation du vrai JavaScript de gestion et le rendu des quinze rubriques avec un DOM simulé, sur des données anciennes et renseignées. Aucun contrôle visuel en navigateur réel ni déploiement distant n'a été effectué.

## Correctif V1.6.1 — Page indisponible

Le chemin signalé sur megaservices.pages.dev était `/boutique-pro-assets/gestion`. La V1.6 demandait à ASSETS le fichier `gestion.html` ; Cloudflare Pages redirige les fichiers HTML vers leur chemin public sans extension, ce qui faisait ensuite tomber cette adresse interne dans le routeur ERP. Le Worker demande désormais les chemins canoniques `/boutique-pro-assets/gestion` et `/boutique-pro-assets/` directement à ASSETS et sert la réponse HTML correcte sur les routes Boutique, sans relayer les redirections de fichiers. Les anciennes adresses de fichiers sont acceptées pour les favoris et redirections mémorisées.

- Déployer intégralement le dossier `public`, y compris `_worker.js`, `_routes.json`, `boutique-pro-assets/gestion.html` et `boutique-pro-assets/gestion.js`.
- Aucun changement dans les migrations SQL, les données, les bindings ni les règles de vente. Si 0007 a déjà été exécutée, **ne pas la rejouer**.
- Ouvrir `https://megaservices.pages.dev/gestion/dashboard?v=1.6.1` après le déploiement, ou cliquer MEGA BOUTIQUE depuis Mes logiciels. Le paramètre de révision évite une ancienne redirection éventuellement conservée en cache.
- Les réponses HTML Boutique annoncent `X-Mega-Boutique-Version: 1.6.1`. Les scripts de gestion sont servis depuis un fichier JS dédié, avec une politique CSP limitée aux gestionnaires d'événements HTML de l'interface fournie. Une erreur de base/session s'affiche explicitement au lieu d'une boucle de reconnexion.
- Les tests reproduisant l'adresse signalée et les chemins sans extension sont réussis. Le site public n'a pas été redéployé par l'assistant et le contrôle navigateur réel n'a pas été réalisé dans cet environnement.

## Mise à jour V1.5 vers V1.6 — reprise intégrale du logiciel fourni

Cette version intègre les écrans et le moteur commercial de DIABOBOUTIQUE-main.zip (V10.14.0), avec la marque MEGA BOUTIQUE. Ce n'est plus l'ancien générateur de formulaires génériques. Le code de gestion, caisse, facturation, produits/services, clients, créances, mouvements de stock, trésorerie, dépenses, obligations, clôture, rapports, audit, étiquettes QR, sauvegarde et paramètres du logiciel fourni est repris. Les sites ne sont pas reliés à un domaine externe. Le moteur est assemblé dans public/_worker.js pour Cloudflare Pages et utilise DB et R2 de MEGA SERVICES.

### Installation
1. Faire une sauvegarde D1.
2. Si 0001 à 0006 sont déjà appliquées, exécuter **migrations/0007_boutique_integrale.sql uniquement**. Sinon exécuter les migrations manquantes jusqu'à 0007, en ordre numérique. La nouvelle migration ne supprime aucune table. Si la console indique « Cette requête n'a renvoyé aucune donnée » sans erreur, contrôler les tables avec :
```sql
SELECT name FROM sqlite_master WHERE type='table' AND name IN ('gg_shops','gg_data','gg_public','gg_orders','gg_client_state','gg_delivery_config','mega_boutique_notifications') ORDER BY name;
```
3. Déployer l'intégralité du dossier public (pas seulement index.html). Conserver DB = finalmega_d1, KV = finalmega_kv, R2 = finalmega-r2. Aucun secret ni mot de passe supplémentaire.
4. Connexion via MEGA SERVICES, abonnement MEGA BOUTIQUE actif, puis Mes logiciels > MEGA BOUTIQUE. La gestion s'ouvre sur /gestion/dashboard.
5. Configurer Paramètres > Paiement · Livraison · Expéditions (ville, quartiers, autres villes, transporteurs, lien Wave marchand, WhatsApp). Les plans ne sont plus gérés dans le module commercial : le bouton Mon abonnement renvoie au portail MEGA.
6. Enregistrer et publier produits/prestations. Le catalogue commun est /boutique-pro (le lien Espace commercial du portail y conduit). Les comptes clients MEGA existants sont utilisés.
7. L'acheteur remplit son panier, confirme le devis de réception par boutique. Chaque boutique reçoit sa propre commande, valide, attend la déclaration, vérifie et confirme réellement les fonds. À l'encaissement, la vente est créée dans sa caisse avec facture et mouvement de stock. Les frais de réception de la boutique sont inclus dans la facture et neutralisés par un coût direct équivalent. Le commerçant suit préparation, retrait/expédition/livraison ou prestation terminée, imprime le bordereau et marque les notifications manuelles envoyées. Le Super Admin ne peut ni consulter ces commandes ni encaisser ni modifier les ventes du nouveau module. Il conserve les comptes, abonnements, formules et la modération des vitrines.
8. Les tarifs de livraison locaux et hors ville proviennent de la logique de DIABO BOUTIQUE directe, pas de la tarification centralisée de V10.14. Aucune collecte ni reversement central.

### Données historiques
Au premier accès d'un administrateur boutique, les produits, services et clients existants de MEGA V1.5 sont copiés une fois dans le nouveau registre, avec leur stock actuel. Les anciens enregistrements ne sont pas effacés. Les anciennes ventes/dépenses, commandes, justificatifs et photos ne sont pas automatiquement fusionnés dans la nouvelle comptabilité. Le lien « Anciennes commandes (V1.5) » ouvre l'ancien espace ; les commandes acheteur historiques restent sur /commerce/commandes. Les nouvelles commandes sur l'ancien catalogue sont bloquées pour une boutique déjà migrée afin d'éviter une double gestion du stock. Avant bascule, clôturer les commandes V1.5 en cours ; si une annulation historique intervient après import, rapprocher manuellement le stock. Les photos anciennes et coordonnées Wave (qui n'étaient pas des liens marchands) doivent être réimportées/reconfigurées. Contrôler le stock et les soldes d'ouverture avant mise en exploitation. Les données JSON de la boutique sont isolées et protégées par version ; seul le compte administrateur professionnel de l'entreprise peut accéder au nouveau module.

### Vérification
`node tests/routes.cjs` et `node tests/smoke.mjs` : réussis localement sur SQLite, sessions, deux boutiques, commande multi-vendeurs, validation, déclaration et confirmation de paiement, facture et mouvement de stock, protection contre paiement double, livraison, notifications par étape, modération, interdiction de gestion centrale. Le moteur reprend les fonctions et formulaires du ZIP fourni ; le contrôle visuel Chromium n'a pas pu être exécuté (binaire absent de l'environnement), et aucun déploiement distant n'a été effectué. Toutes les pages et tous les boutons ne peuvent donc pas être déclarés vérifiés en situation réelle. Le paiement Wave est déclaré puis validé manuellement ; les notifications sont manuelles, aucune API de transfert d'argent ou envoi automatique n'est intégrée. Aucun entrepôt, reversement ou journal financier central n'est activé.

### Reconstruction du Worker
```sh
cat public/catalog.js market-core.js public/boutique-pro-assets/schema.js boutique-engine.js boutique-bridge.js worker-core.js > public/_worker.js
```

## Mise à jour V1.4 vers V1.5 — MEGA BOUTIQUE PRO

Inspirée des fonctionnalités du projet utilisateur DIABO BOUTIQUE V9.9.1, sans dépendance ni redirection vers l'ancien logiciel. Les 16 logiciels, leurs comptes et les abonnements sont conservés.

1. Sauvegarder D1. Si 0001 à 0005 sont déjà appliquées, appliquer uniquement `migrations/0006_boutique_pro.sql` avant le déploiement. Sur une base neuve, appliquer 0001 à 0006 dans l'ordre. Via Wrangler : `npx wrangler d1 migrations apply finalmega_d1 --remote` (si les migrations précédentes ont été suivies par Wrangler). Si elles ont été lancées manuellement, utiliser la console D1 uniquement pour la migration manquante. Une requête DDL peut retourner « aucune donnée » : c'est normal si aucune erreur n'apparaît.
2. Déployer le dossier public complet et conserver les bindings DB, KV, R2. Aucun changement de secret requis.
3. Dans MEGA BOUTIQUE > Paramètres, renseigner le titulaire et numéro Wave, autoriser les espèces, renseigner le WhatsApp international si souhaité. Chaque nouvelle commande conserve les coordonnées applicables au moment de son enregistrement. Par défaut les espèces sont disponibles ; aucun numéro Wave inventé.
4. Dans Vitrine, publier les produits et prestations. Les prestations au tarif entier positif sont vendues sans stock ; une commande uniquement de services n'exige pas de livraison.
5. Dans Commandes > Commandes en ligne, accepter la commande, puis attendre la déclaration du règlement de l'acheteur. Vérifier effectivement le montant reçu avant de confirmer ; un refus permet une nouvelle déclaration. Une référence confirmée ne peut pas être réutilisée dans la même boutique. Les commandes antérieures à cette migration conservent leur ancien parcours.
6. Une fois le règlement confirmé, la boutique peut préparer et terminer la commande. Les notifications WhatsApp et SMS sont ouvertes manuellement, puis marquées envoyées explicitement ; elles se réactivent au changement d'étape. Un règlement confirmé bloque l'annulation simple : un remboursement doit être traité hors plateforme avant un éventuel développement dédié.
7. Finances > Trésorerie en ligne : journal des encaissements confirmés, filtre mensuel, impression ; justificatif de règlement imprimable depuis la commande. Ce journal est séparé des écritures génériques de caisse, pour éviter tout double enregistrement.
8. Le Super Admin conserve les entreprises, utilisateurs, formules, abonnements et modération des vitrines ; les routes opérationnelles de commande, paiement, trésorerie et notification sont réservées aux comptes de la boutique. Les pages générales de gestion ERP ne sont pas révoquées.

**Périmètre :** aucun prélèvement ni confirmation Wave automatisée, aucun envoi SMS automatique, aucune commission ou taxe par produit. Les frais éventuels de livraison sont convenus séparément entre acheteur et boutique et ne sont pas inclus dans les recettes de la commande ; les barèmes détaillés par quartier et transporteur de DIABO BOUTIQUE, le rapprochement complet avec la caisse comptoir et les remboursements automatisés ne sont pas repris à ce stade. La migration et les API sont testées localement, pas sur une instance Cloudflare réelle. Le navigateur réel n'a pas été vérifié.

Pour vérifier le schéma après migration :
```sql
SELECT name FROM sqlite_master WHERE name IN ('market_shop_payment','market_order_terms','market_order_payments','market_order_notifications') ORDER BY name;
```

## Mise à jour V1.3 vers V1.4

Si les migrations précédentes sont installées, sauvegarder D1 puis exécuter uniquement migrations/0005_buyer_account.sql. Cette migration ajoute market_favorites et market_addresses avec leurs index. Elle ne supprime aucune donnée. Redéployer le dossier public complet, conserver les liaisons Cloudflare et tous les comptes existants.

Le menu acheteur affiche après connexion : Accueil, Mon panier (nombre d’articles), Mes commandes, Mes favoris, Mon historique d’achats, Mes coordonnées de livraison, Paramètres, Déconnexion. Les pages disposent de routes directes, d’un état actif et d’une navigation responsive. Le visiteur non connecté conserve Accueil, Mon panier, Connexion et Créer un compte.

- Favoris : ajouter/retirer des produits depuis leur fiche ou le catalogue, persistance dans D1 et isolation par compte acheteur. Un favori indisponible reste retirable sans révéler les informations privées du vendeur.
- Historique : commandes terminées uniquement, total des produits, pagination, liens vers les détails. Un statut terminé n'est pas une preuve de paiement : règlement direct auprès du vendeur.
- Coordonnées de livraison : créer, modifier, supprimer et définir une adresse par défaut ; nom du destinataire, téléphone, localité, quartier, repère, instructions. Le client peut sélectionner son adresse sauvegardée ou saisir une adresse manuellement lors de la commande ; le vendeur reçoit le destinataire et l’adresse de la commande sans accéder au carnet privé.
- Paramètres : modifier le nom et le téléphone, consulter l’adresse e-mail, changer le mot de passe avec vérification de l’ancien et révocation des sessions acheteur. Pas de changement d'e-mail ni de récupération par e-mail automatisée.
- Les favoris et adresses sont synchronisés entre appareils par D1 ; le panier reste local au navigateur.
- Paiements et livraisons restent gérés directement par les boutiques, sans intégration automatique de paiement à ce stade.

Tests locaux V1.4 : routes, favoris privés, historique des commandes terminées, adresses multiples et par défaut, contrôle de propriété des adresses, utilisation de l'adresse dans une commande, modification du profil, révocation des sessions après changement de mot de passe. Le navigateur réel et le déploiement Cloudflare restent à vérifier.

## Mise à jour V1.2 vers V1.3

Exécuter UNIQUEMENT migrations/0004_marketplace.sql si les migrations précédentes sont déjà installées. Sauvegarder d’abord la D1. Cette migration additive crée les tables, la vue publique et les déclencheurs de réservation/annulation du stock. Puis redéployer le dossier public intégral de cette version. Ne pas réinitialiser le super administrateur. Les trois liaisons Cloudflare sont inchangées.

### Vendeur : MEGA BOUTIQUE
1. Activer ou disposer d’un abonnement MEGA BOUTIQUE.
2. Ouvrir Produits. Créer les produits avec une désignation, catégorie, prix de vente entier positif en F CFA, et stock entier positif.
3. Ouvrir Vitrine commerciale. Renseigner le nom public, le téléphone commercial et la localité. Cocher Publier la vitrine et enregistrer.
4. Les produits admissibles sont désormais exposés automatiquement dans le catalogue partagé. La publication doit être activée par la boutique : elle protège les stocks et informations privées des autres entreprises.
5. Personnaliser la description, masquer un produit, importer une photo JPEG/PNG/WebP (4 Mo, stockée dans R2). Les prix d’achat et autres données internes ne sont pas publics.
6. Ouvrir Commandes en ligne pour accepter, refuser, préparer, indiquer prête, terminer ou annuler selon le statut. Le client et le vendeur conviennent du paiement et des frais éventuels de livraison directement.
7. La réservation de stock est atomique dès l’envoi de la commande ; une annulation ou un refus admissible restitue les quantités une seule fois. Les modifications du produit vérifient que le stock n’a pas changé entre l’ouverture et l’enregistrement.

### Acheteur
- Accéder à /commerce via le bouton Espace commercial. Parcourir le catalogue mélangé, rechercher et filtrer par catégorie ou boutique. Les images réelles sont ajoutées par les vendeurs.
- Consulter la fiche d’un produit ou la vitrine d’une boutique.
- Créer un compte acheteur gratuit à /commerce/inscription ; indépendant du compte professionnel ERP. Le panier est sauvegardé localement dans le navigateur (pas synchronisé entre appareils).
- Ajouter des produits de vendeurs différents, choisir retrait ou demander une livraison, confirmer la commande. Chaque boutique reçoit uniquement sa propre commande et les coordonnées nécessaires.
- Consulter /commerce/commandes et suivre les statuts. Une commande en attente peut être annulée directement par l'acheteur ; après acceptation, contacter la boutique.
- Les montants affichés sont les sous-totaux des produits. Aucun paiement automatique, tarif de livraison, commission marketplace, facture fiscale ou service de livraison centralisé n'est imposé. La caisse et les mouvements génériques du module boutique ne sont pas encore automatiquement rapprochés avec les ventes marketplace.
- L’assurance de réception d’une commande dépend de la consultation de Commandes en ligne ; aucune notification SMS/e-mail automatique n’est intégrée. Pas de vérification e-mail ou réinitialisation acheteur automatisée à ce stade.

### Super administration
Accéder à Superadmin > Espace commercial. Consulter les compteurs de clients, produits et commandes, superviser les vitrines et suspendre/réautoriser une boutique. Les commandes et données existantes sont conservées après suspension.

### Tests V1.3
Les tests locaux vérifient deux vendeurs, confidentialité des prix d’achat, isolation acheteur/vendeur, prix et stock contrôlés côté serveur, création atomique multi-boutiques, requête idempotente, restitution du stock une seule fois, lutte contre les écrasements de stock concurrent, modération et routes. Le navigateur réel et Cloudflare distant n’ont pas été vérifiés.

## Mise à jour V1.1 vers V1.2

Aucune migration SQL supplémentaire. Ne pas réexécuter les migrations déjà installées. Ne pas supprimer les tables ou réinitialiser le Super Administrateur. Déployer uniquement le dossier public de cette version avec les mêmes liaisons D1, KV et R2.

- Vraies adresses pour l'accueil, le catalogue public, les fiches des logiciels, connexion et inscription, espace client, super administration, les 16 logiciels et 144 rubriques.
- Les liens utilisent History API, avec retour et avance du navigateur, rechargement et ouverture dans un nouvel onglet. Le Worker renvoie le document d'entrée pour les routes HTML, sans réécrire les API ni les ressources statiques.
- Les fiches, formulaires et confirmations possèdent une adresse avec action et identifiant stable ; exemple /apps/banque/clients?action=fiche&id=IDENTIFIANT.
- L'accès direct aux pages privées renvoie vers la connexion lorsqu'aucune session n'est active, puis vers la destination initiale après authentification. L'API vérifie encore l'abonnement, l'entreprise et le rôle. Les liens de superadministration vers un logiciel comportent la référence de l'entreprise.
- Une adresse d'action ne modifie pas automatiquement les données : les confirmations et enregistrements exigent une action explicite. Imprimer, exporter, archiver une sélection et déconnexion restent des commandes fonctionnelles.
- La pagination et la taille de page sont enregistrées dans l'URL ; les recherches contenant potentiellement des données personnelles ne sont pas ajoutées à l'adresse.
- Voir ROUTES.md pour les adresses relatives.

Tests V1.2 : node tests/routes.cjs et node tests/smoke.mjs réussis. Le script facultatif tests/navigation.mjs permet un test Chromium avec Playwright et un navigateur installé (variable CHROMIUM_PATH si nécessaire). Le navigateur Chromium n'était pas installé correctement dans l'environnement de test ; ce test visuel de bout en bout n'a pas pu être exécuté. Le déploiement Cloudflare réel reste à vérifier.

## Mise à jour V1.0 vers V1.1

Pour conserver votre installation déjà opérationnelle : sauvegarder la D1 existante, exécuter UNIQUEMENT le contenu de migrations/0003_self_service.sql dans la console D1 (si 0001 et 0002 ont déjà été exécutées), puis redéployer le dossier public de cette version. Ne pas réinitialiser le Super Administrateur et ne pas supprimer les anciennes tables. Les bindings et identifiants restent inchangés. Si vous utilisez le suivi des migrations Wrangler depuis le début, utilisez la commande migrations apply uniquement pour les migrations en attente.

## Nouveautés V1.1

- Inscription publique gratuite : nom, contact, e-mail, mot de passe et organisation facultative. Création atomique de l'espace, du compte administrateur local et de la session.
- Catalogue client : accès aux 16 modules activés par le Super Administrateur ; choix individuel de logiciel ; accès effectif si abonnement actif.
- Essai FREE sur demande, par logiciel et par espace, une seule fois. La durée est issue de la formule FREE (7 jours par défaut), si cette formule reste active et gratuite. Aucun renouvellement automatique ou prélèvement.
- Demande de souscription/renouvellement payant : prix et durée relevés au moment de la demande, mode et référence de paiement, suivi, annulation de la demande en attente.
- Super Admin > Demandes d’abonnement : contrôle manuel du règlement, validation ou rejet, commentaire, enregistrement du paiement et activation atomique de l'abonnement. Une validation ne peut pas être exécutée deux fois.
- Clients : historique des abonnements, règlements, échéances, résiliation immédiate sans effacement des données ou remboursement automatique, gestion du profil.
- Un renouvellement validé de même formule prolonge l'échéance active ; un changement de formule commence au moment de la validation. Une souscription sans échéance active ne peut pas être renouvelée automatiquement.
- IMPORTANT : configurer les tarifs positifs des formules STANDARD, BUSINESS, ULTIMATE dans Super Admin > Formules et tarifs. Les prix des installations précédentes sont conservés, les plans payants à 0 F ne sont pas commercialisés en libre-service. Configurer également le contact du portail et communiquer les instructions de paiement officielles aux clients. Aucun numéro de paiement n'est inventé.
- Paiements manuels : l'application ne débite pas les comptes Mobile Money. Une référence de règlement est requise pour valider une demande. Aucun envoi d'e-mail de vérification ni CAPTCHA n'est intégré. La protection de fréquence KV est indicative ; ajouter un contrôle anti-abus renforcé avant ouverture publique à grande échelle.

## Installation par Wrangler
1. Extraire cette archive et ouvrir un terminal dans le répertoire contenant wrangler.toml.
2. Installer Node.js compatible avec Wrangler et se connecter à Cloudflare :

    npx wrangler login

3. Créer le projet Pages si celui-ci n'existe pas déjà :

    npx wrangler pages project create finalmega

4. Appliquer les cinq migrations à la base existante (sauvegarder d'abord si elle contient des données) :

    npx wrangler d1 migrations apply finalmega_d1 --remote

5. Dans le projet Pages finalmega, configurer un secret de production MEGA_SETUP_SECRET avec une valeur longue, aléatoire et privée, via Cloudflare ou :

    npx wrangler pages secret put MEGA_SETUP_SECRET --project-name finalmega

6. Déployer :

    npx wrangler pages deploy public --project-name finalmega

Vérifier les bindings DB, KV et R2 dans les paramètres de production et de prévisualisation. Le nom du projet proposé est finalmega ; le domaine sera celui attribué par Cloudflare. En cas de déploiement Git, répertoire de sortie public, aucune compilation nécessaire. Les migrations doivent être appliquées séparément. Le dossier public contient _worker.js : ne le supprimer ni ne le déplacer.

Si vous utilisez la console D1 plutôt que Wrangler, exécutez dans l'ordre le contenu des fichiers migrations/0001_initial.sql, 0002_admin.sql, 0003_self_service.sql, 0004_marketplace.sql puis 0005_buyer_account.sql dans la console SQL D1. Ne réappliquez pas manuellement des migrations déjà enregistrées via Wrangler.

## Premier super administrateur
- Ouvrir l'application.
- Cliquer sur Connexion puis Initialiser le super administrateur.
- Indiquer nom, adresse e-mail, mot de passe d'au moins 12 caractères et secret MEGA_SETUP_SECRET.
- L’initialisation est verrouillée dès la création du premier super administrateur.
- Se connecter avec l'adresse e-mail et le mot de passe créés. Retirer le secret d'initialisation après succès si souhaité.
- Créer une entreprise, configurer les tarifs, attribuer les abonnements, puis créer les administrateurs et agents.
- Les clients peuvent aussi s'inscrire eux-mêmes depuis le portail public et gérer leurs demandes d'abonnement.
- Le changement de mot de passe invalide les sessions précédentes. La récupération par e-mail n'est pas intégrée : un administrateur autorisé peut réinitialiser un utilisateur d'entreprise.
- Les données d'une entreprise sont isolées côté API. Les administrateurs locaux doivent être des personnes habilitées. Le superadmin global n'accède pas aux consultations médicales et analyses.

## Fonctionnalités réalisées
- Catalogue public des 16 applications, personnalisation du titre, description et du contact.
- Super administration : entreprises, suspension, utilisateurs, rôles, activation globale des logiciels, abonnements, échéances, formules/tarifs, suivi manuel des paiements, journaux d'audit.
- Espace entreprise avec les logiciels autorisés par abonnement.
- Modules métiers de gestion de dossiers : formulaires spécifiques, listes, recherche, pagination, modification, archivage groupé, impression et CSV de la page courante, pièces jointes privées R2 avec contrôle d'accès.
- MEGA BANQUE : clients, types de comptes, types de mouvements, création de comptes, statuts, dépôts/retraits, calcul atomique du solde via triggers D1, contrôle du solde, reçu, rapport des frais, obligations et demandes de correction. Les comptes avec historique sont protégés ; les mouvements validés sont immuables. Contre-passation disponible pour les opérations sans frais et si le solde le permet.
- KV met en cache le catalogue public à courte durée et assure une limitation indicative des essais de connexion ; le cache n'est pas utilisé pour les soldes. R2 stocke les pièces jointes de 10 Mo maximum.
- Interface responsive sans CDN, ni dépendance d'exécution externe.
- Aucun jeu de données fictif inséré.

## Limites et évolutions nécessaires
Ce ZIP est une V1 de démarrage opérationnelle, pas une suite ERP sectorielle intégralement certifiée. Les écrans des 15 autres logiciels construisent des registres et des formulaires, mais les automatismes métier complexes (stock synchronisé, caisse multiproduit, paie, comptabilité en partie double, échéanciers AVEC, calcul de partage automatisé, notes/bulletins, réservation anti-conflit, facturation fiscale, workflows médicaux et logistiques) restent à développer et valider. Les montants et statuts des dossiers génériques sont saisis manuellement. Les virements intercomptes atomiques et contre-passations avec frais ne sont pas implémentés.

Les plans et tarifs sont configurables ; la durée du plan est appliquée lors de la validation d'une nouvelle demande. La limite max utilisateurs reste indicative ; l'accès dépend du statut et de l'expiration explicite de l'abonnement. Paiements enregistrés manuellement, sans API Mobile Money. Pas de 2FA, d'envoi d'e-mails, de PWA hors ligne, d'éditeur de modèles, ni d'export Excel natif à ce stade. L'impression papier ou PDF utilise le navigateur. CSV des lignes affichées. Le journal d'audit ne constitue pas un dispositif réglementaire complet.

Ne pas utiliser les modules bancaires, médicaux, comptables ou fiscaux pour traiter de vraies données sensibles sans revue de sécurité, conformité, sauvegardes, tests de charge et validation professionnelle. Ne pas utiliser le module médical pour automatiser les diagnostics/prescriptions. Aucune conformité réglementaire n'est certifiée. Ajouter une authentification renforcée, des rôles professionnels distincts et des validations métier avant exploitation.

## Vérifications locales

    node --check public/app.js
    node --check public/_worker.js
    node tests/smoke.mjs

Le test utilise SQLite locale et adaptateurs KV/R2 en mémoire (Node récent, module node:sqlite). Il vérifie aussi l'inscription, l'essai unique, la validation du paiement, le renouvellement, la résiliation et l'isolement du profil. Il vérifie l'initialisation du superadmin, les permissions, le cloisonnement, les abonnements, les opérations bancaires, le blocage du découvert, l'immutabilité, le dépôt privé de documents et l'accès aux pièces jointes.

Le déploiement distant et les ressources Cloudflare n'ont pas été vérifiés depuis un compte réel.

## Sources
- public/catalog.js : catalogue et champs.
- public/app.js : interfaces.
- public/style.css : design.
- public/_worker.js : API Advanced Mode autonome.
- worker-core.js : source API à concaténer si modifiée :
  cat public/catalog.js market-core.js public/boutique-pro-assets/schema.js boutique-engine.js boutique-bridge.js worker-core.js > public/_worker.js
- migrations : scripts D1.
- wrangler.toml : trois liaisons.
- tests : test local.
