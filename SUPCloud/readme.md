# SUPCloud

Application web de stockage cloud sécurisée et hautement disponible.

## 📋 Description

SUPCloud est une application de type "cloud storage" similaire à Dropbox ou Google Drive. Chaque utilisateur dispose d'un compte personnel avec un quota de stockage de 30 Go. L'application permet une gestion complète des fichiers et dossiers via une interface web moderne et réactive.

## 🌐 Dépôt Git

https://github.com/adnanaal/-Projet_SUPCloud-

## 🚀 Stack Technologique

### Backend
- **Runtime**: Node.js 24
- **Framework**: Express.js
- **Base de données**: PostgreSQL
- **ORM**: Prisma
- **Authentification**: JWT + Passport.js
- **OAuth2**: Passport avec Google, GitHub et Microsoft
- **Upload**: Multer
- **Compression**: Archiver (ZIP)
- **Validation**: Zod
- **Sécurité**: Helmet, express-rate-limit, bcrypt

### Frontend
- **Framework**: React 18+
- **Build tool**: Vite
- **Routing**: React Router v6
- **State management**: Redux Toolkit
- **UI library**: Tailwind CSS
- **HTTP client**: Axios
- **File icons**: lucide-react
- **PDF viewer**: react-pdf
- **Video player**: HTML5 video

### Infrastructure
- **Conteneurisation**: Docker + Docker Compose
- **Serveur web**: nginx (fichiers statiques et transmission de `/api` et `/auth` au backend)
- **Volumes**: Persistants pour PostgreSQL, les fichiers et les secrets

## ✨ Fonctionnalités Principales

### Gestion des utilisateurs
- Inscription et connexion
- Authentification locale (email/mot de passe)
- Authentification OAuth2 (Google, GitHub, Microsoft)
- Page de paramètres utilisateur
- Modification du mot de passe
- Gestion des connexions OAuth2
- Affichage du quota de stockage (30 Go par utilisateur)

### Gestion des fichiers et dossiers
- Création de dossiers
- Upload de fichiers (avec barre de progression)
- Upload multiple de fichiers
- Téléchargement de fichiers
- Renommage de fichiers et dossiers
- Déplacement de fichiers et dossiers (drag-and-drop)
- Suppression de fichiers et dossiers
- Téléchargement de dossiers en ZIP (compression serveur à la volée)

### Prévisualisation de fichiers
- Images (JPEG, PNG, GIF)
- Vidéos (MP4, WEBM)
- Fichiers texte (TXT, Markdown)
- PDF

### Corbeille
- Suppression vers la corbeille (conservation de 30 jours)
- Liste des éléments supprimés
- Restauration depuis la corbeille
- Suppression définitive et vidage de la corbeille

### Recherche et partage
- Recherche par nom avec suggestions
- Partage par lien public d'un fichier ou d'un dossier, sans compte pour le destinataire
- Options : durée de validité et « aperçu seul » ou téléchargement
- Page « Partagés » pour gérer tous ses liens

### Interface
- Interface web moderne et réactive
- Navigation intuitive
- Design responsive
- Thème cohérent

## 📁 Structure du projet

```
SUPCloud/
├── backend/           # API REST backend
│   ├── src/
│   │   ├── config/       # Configuration (JWT, Passport, etc.)
│   │   ├── controllers/  # Contrôleurs Express
│   │   ├── middleware/    # Middleware (auth, validation, etc.)
│   │   ├── models/       # Modèles Prisma
│   │   ├── routes/       # Routes API
│   │   ├── services/     # Logique métier
│   │   ├── utils/        # Utilitaires
│   │   ├── validators/   # Schémas de validation (Zod)
│   │   └── index.js      # Point d'entrée
│   ├── prisma/
│   │   ├── schema.prisma # Schéma de la base de données
│   │   └── migrations/   # Migrations
│   ├── uploads/          # Fichiers uploadés
│   ├── tests/            # Tests
│   └── README.md         # Documentation backend
├── frontend/          # Application React
│   ├── src/
│   │   ├── assets/       # Images, icônes
│   │   ├── components/   # Composants React
│   │   │   ├── common/   # Composants réutilisables
│   │   │   └── layout/   # Composants de layout
│   │   ├── hooks/        # Custom hooks
│   │   ├── pages/        # Pages de l'application
│   │   ├── services/     # Services API
│   │   ├── store/        # Redux store
│   │   ├── types/        # Types TypeScript
│   │   ├── utils/        # Utilitaires
│   │   ├── App.jsx       # Composant racine
│   │   └── main.jsx      # Point d'entrée
│   └── README.md         # Documentation frontend
├── docs/              # Documentation
│   ├── tech/            # Documentation technique
│   └── user/            # Manuel utilisateur et captures d'écran
├── PLAN_DEVELOPPEMENT.md # Plan de développement
├── sujet.txt          # Sujet du projet
└── readme.md          # Ce fichier
```

## 🔧 Installation et lancement

### Avec Docker (recommandé)

Prérequis : Docker et Docker Compose (inclus dans Docker Desktop). Aucune autre installation n'est nécessaire.

```bash
git clone https://github.com/adnanaal/-Projet_SUPCloud-.git
cd -Projet_SUPCloud-/SUPCloud   # dossier qui contient docker-compose.yml
docker compose up -d --build
```

L'application est alors accessible sur **http://localhost:5173** (une seule adresse, un seul port : nginx transmet `/api` et `/auth` au backend, qui n'est pas exposé).

- La base est vide au premier lancement : créer d'abord un compte avec le bouton d'inscription.
- Aucune configuration n'est nécessaire : la clé des jetons et le mot de passe de la base sont générés au premier démarrage et conservés dans un volume.
- Les données (base, fichiers, secrets) sont conservées après `docker compose down`. Seul `docker compose down -v` les efface.
- Réglages facultatifs (port, adresse publique des liens de partage, connexions Google/GitHub/Microsoft) : copier `.env.example` en `.env`.

Commandes utiles :

```bash
docker compose ps -a          # état des services
docker compose logs backend   # journaux d'un service
docker compose down           # arrête et supprime les conteneurs (données conservées)
```

Si le port 5173 est déjà utilisé, définir un autre port avant le lancement (PowerShell : `$env:APP_PORT = 5273`).

### Mode développement (sans Docker)

Prérequis : Node.js 24, PostgreSQL et un fichier `backend/.env` (modèle : `backend/.env.example`).

```bash
# Terminal 1 : backend
cd backend
npm install
npx prisma migrate deploy
npm run dev

# Terminal 2 : frontend
cd frontend
npm install
npm run dev
```

Le site est sur http://localhost:5173 ; le serveur de développement transmet `/api` et `/auth` au backend (port 3000). Les deux modes utilisent les mêmes ports : ne pas les lancer en même temps.

## 📊 Architecture

L'application suit une architecture 3-tiers :

1. **Frontend** : Client React qui consomme l'API REST
2. **Backend** : API REST Express.js qui implémente la logique métier
3. **Base de données** : PostgreSQL pour stocker les métadonnées

Les fichiers eux-mêmes sont stockés sur le système de fichiers (volume Docker en production).

## 🔐 Sécurité

- Hachage des mots de passe avec bcrypt
- Authentification JWT (clé obligatoire, aucune valeur par défaut)
- Middleware d'authentification sur les routes protégées
- Validation de toutes les entrées avec Zod
- Limitation des tentatives de connexion, en-têtes de sécurité (Helmet)
- OAuth2 pour l'authentification tierce, rattachement par e-mail seulement si l'adresse est vérifiée par le fournisseur
- Pas de secrets en clair dans le code, les images ni l'historique Git

## 📝 Documentation

- [Documentation technique](docs/tech/documentation_technique.pdf)
- [Manuel utilisateur](docs/user/manuel_utilisateur.pdf)
- [Plan de développement](PLAN_DEVELOPPEMENT.md)
- [Documentation backend](backend/README.md)
- [Documentation frontend](frontend/README.md)

## 🤝 Contribution

Ce projet est réalisé dans le cadre d'un projet universitaire. Pour toute question ou suggestion, veuillez ouvrir une issue sur le dépôt Git.

## 📄 Licence

Ce projet est soumis aux termes de la licence du projet universitaire.

## 👨‍💻 Auteurs

- [Adnane Aal](https://github.com/adnanaal)
