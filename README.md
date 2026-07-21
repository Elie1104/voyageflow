# VoyageFlow — Express, PostgreSQL et MVC

Application web complète de gestion de voyages, conçue avec une structure MVC simple pour débutant.

## Fonctionnalités

- Accueil public avec liste dynamique des voyages.
- Inscription, connexion et déconnexion sécurisées avec `bcrypt` et `express-session`.
- Deux rôles : `user` et `admin`.
- Création des destinations uniquement par l’administrateur.
- Modification complète des voyages existants : destination, dates, prix, capacité, description et photos.
- Import de 1 à 4 photos JPG, PNG ou WEBP par voyage.
- Choix visuel du siège depuis le navigateur.
- Sièges en attente ou confirmés automatiquement verrouillés.
- Protection SQL contre les doubles réservations en cas de clic simultané.
- Toute réservation commence au statut `pending`.
- Validation ou refus par l’administrateur.
- Création automatique et idempotente des tables au démarrage.

## Dépendances backend

Le projet utilise :

- `express`
- `pg`
- `bcrypt`
- `express-session`
- `dotenv`


## Structure

```text
voyageflow-render/
├── config/
│   ├── db.js
│   └── sessionStore.js
├── controllers/
│   ├── adminController.js
│   ├── authController.js
│   ├── publicController.js
│   └── userController.js
├── database/
│   └── schema.sql
├── middleware/
│   └── auth.js
├── models/
│   ├── Reservation.js
│   ├── Trip.js
│   └── User.js
├── public/
│   ├── css/style.css
│   ├── js/
│   ├── admin.html
│   ├── dashboard.html
│   ├── index.html
│   ├── login.html
│   └── register.html
├── routes/
├── scripts/
│   ├── createAdmin.js
│   └── initDb.js
├── .env.example
├── app.js
├── render.yaml
└── server.js
```

## Routes principales

### Publiques

```text
GET  /api/trips
GET  /api/trips/:id
GET  /api/trips/:id/seats
GET  /api/images/:imageId
```

### Authentification

```text
POST /api/auth/register
POST /api/auth/login
POST /api/auth/logout
GET  /api/auth/me
```

### Voyageur

```text
GET    /api/user/reservations
POST   /api/user/reservations
DELETE /api/user/reservations/:id
```

### Administrateur

```text
GET    /api/admin/stats
GET    /api/admin/trips
GET    /api/admin/trips/:id
POST   /api/admin/trips
PATCH  /api/admin/trips/:id
DELETE /api/admin/trips/:id
GET    /api/admin/reservations
PATCH  /api/admin/reservations/:id
GET    /api/admin/users
```

