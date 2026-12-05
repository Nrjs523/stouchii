# Stouchi

```
stouchi/
├── client/   React + Vite + Tailwind   (http://localhost:5173 en développement)
├── server/   Node + Express + SQLite   (http://localhost:3000)
├── package.json   scripts de build/démarrage pour l'hébergement
└── render.yaml    configuration Render (optionnelle)
```

## Développement local (2 terminaux)

**Terminal 1 : backend**
```bash
cd server
copy .env.example .env     # Windows (Mac/Linux : cp). Puis changer JWT_SECRET
npm install
npm run seed               # compte démo : demo@stouchi.tn / demo1234
npm run dev
```

**Terminal 2 : frontend**
```bash
cd client
npm install
npm run dev
```
Ouvrir http://localhost:5173.

## Production (un seul serveur)

```bash
npm run build     # compile le front dans client/dist et installe le serveur
npm start         # http://localhost:3000 : le serveur envoie aussi le front
```

Variables d'environnement : `JWT_SECRET` (obligatoire en ligne), `PORT`, `DB_FILE`, `SEED_DEMO=true` (recrée le compte démo au démarrage).
