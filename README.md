# TOURÉ FAMILY HERITAGE

Plateforme de préservation généalogique, historique et culturelle de la Grande Famille TOURÉ.

Le site public (niveau C0) est consultable sans compte. L’espace famille exige Clerk. L’autorisation applicative (C0–C3) est distincte de l’authentification.

## Démarrage

```bash
npm install
copy .env.example .env.local
```

Renseignez ensuite :

1. Une `DATABASE_URL` Neon / PostgreSQL
2. Les clés Clerk (`pk_test_...` et `sk_test_...`)

```bash
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev
```

Ouvrez [http://localhost:3000](http://localhost:3000).

## Ce que couvre cette première version

- Socle Next.js 16, TypeScript, Tailwind, shadcn/ui
- Confidentialité C0–C3 contrôlée côté serveur
- Clerk (connexion / inscription / profil)
- Généalogie : personnes, branches, parents, conjoints, homonymes
- Arbre descendant depuis **Lanfia TOURÉ**
- Tableau de bord authentifié
- Vie de famille (V2) : réunions, événements, discussions/votes, caisse, notifications
- Héritage (MVP 3) : sources, témoignages oraux, documents, médias, comité de validation et procès-verbaux
- Administration (MVP 4) : l’administrateur corrige une fiche et met à jour le rôle, le statut et le rattachement d’un compte
- Plateforme avancée (V3) : chronologie, carte des lieux, recherche élargie, statistiques, médiathèque, publications, export CSV et journal d’audit, sans réécrire le schéma de base.
- Site public : actualités, événements publics distincts des événements familiaux, annonces validées par l’administration. La rédaction se fait dans `/espace/redaction`.
