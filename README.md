# MEGA SERVICES ERP — V1.2 — Navigation par liens

Application indépendante des anciens logiciels MEGA. Interface française, Cloudflare Pages Advanced Mode, API Worker, D1, KV et R2.

## Liaisons Cloudflare
| Binding dans le code | Ressource existante |
| --- | --- |
| DB | finalmega_d1 — 1112fd56-e5b4-4ea7-a5c8-a2027ba391d9 |
| KV | finalmega_kv — 2c56a84aca5249dba1a87984c94c6f71 |
| R2 | finalmega-r2 |

Les valeurs sont déjà inscrites dans wrangler.toml. Le compte Cloudflare qui déploie doit posséder ces ressources. Aucun jeton ni mot de passe n'est inclus.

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

4. Appliquer les trois migrations à la base existante (sauvegarder d'abord si elle contient des données) :

    npx wrangler d1 migrations apply finalmega_d1 --remote

5. Dans le projet Pages finalmega, configurer un secret de production MEGA_SETUP_SECRET avec une valeur longue, aléatoire et privée, via Cloudflare ou :

    npx wrangler pages secret put MEGA_SETUP_SECRET --project-name finalmega

6. Déployer :

    npx wrangler pages deploy public --project-name finalmega

Vérifier les bindings DB, KV et R2 dans les paramètres de production et de prévisualisation. Le nom du projet proposé est finalmega ; le domaine sera celui attribué par Cloudflare. En cas de déploiement Git, répertoire de sortie public, aucune compilation nécessaire. Les migrations doivent être appliquées séparément. Le dossier public contient _worker.js : ne le supprimer ni ne le déplacer.

Si vous utilisez la console D1 plutôt que Wrangler, exécutez dans l'ordre le contenu des fichiers migrations/0001_initial.sql, 0002_admin.sql puis 0003_self_service.sql dans la console SQL D1. Ne réappliquez pas manuellement des migrations déjà enregistrées via Wrangler.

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
  cat public/catalog.js worker-core.js > public/_worker.js
- migrations : scripts D1.
- wrangler.toml : trois liaisons.
- tests : test local.
