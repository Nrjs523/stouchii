# Stouchi : API (Node + Express + SQLite)

```bash
cp .env.example .env      # puis changer JWT_SECRET
npm install
npm run seed              # (optionnel) compte démo : demo@stouchi.tn / demo1234
npm run dev               # http://localhost:3000
npm test                  # tests de l'API
```

Tous les montants sont en **millimes** (12,500 DT = 12500). Toutes les routes sauf `/api/auth/*` et `/api/health` demandent `Authorization: Bearer <token>`.

| Méthode | Route | Rôle |
|---|---|---|
| POST | /api/auth/register | `{name, email, password}` → `{token, user}` |
| POST | /api/auth/login | `{email, password}` → `{token, user}` |
| GET | /api/state | `{user, transactions, budgets}` |
| GET | /api/transactions?month=YYYY-MM&type=expense | liste |
| POST | /api/transactions | `{type, amount, category, date, note}` |
| PUT / DELETE | /api/transactions/:id | modifier / supprimer |
| GET | /api/budgets | `{ "Café": 60000, ... }` |
| PUT | /api/budgets/:category | `{limit}` |
