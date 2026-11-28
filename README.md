# SabaiMai 🌿

> "Sabai mai?" A kind friend asking how you are.

<img 
    src="./frontend/public/sabaimai-logo.png"
    alt="Sabaimai logo"
    width="240"
/>

SabaiMai is a gentle wellness app for people going through
perimenopause. You can check in with your mood, energy, symptoms,
sleep and cycle, then see your patterns over time. Everything is
optional, and there is no pressure to track perfectly.

**Live app:** https://sabaimai.vercel.app

**API:** https://sabaimai-api.onrender.com/api/health

> SabaiMai is a wellness tool, not a medical service. It does not
> diagnose or replace advice from a healthcare professional.

<table>
  <tr>
    <th align="center">Welcome</th>
    <th align="center">Check-in</th>
    <th align="center">Dashboard</th>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/sabaimai-mobile-welcome.png" alt="Welcome" width="220"></td>
    <td align="center"><img src="docs/screenshots/sabaimai-mobile-checkin.png" alt="Check-in" width="220"></td>
    <td align="center"><img src="docs/screenshots/sabaimai-mobile-dashboard.png" alt="Dashboard" width="220"></td>
  </tr>
  <tr>
    <th align="center">History</th>
    <th align="center">Cycle</th>
    <th align="center">Support</th>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/sabaimai-mobile-history.png" alt="History" width="220"></td>
    <td align="center"><img src="docs/screenshots/sabaimai-mobile-cycle.png" alt="Cycle" width="220"></td>
    <td align="center"><img src="docs/screenshots/sabaimai-mobile-support.png" alt="Support" width="220"></td>
  </tr>
</table>

## Features

- **Accounts:** sign in with Supabase Auth
- **Check-ins:** mood, energy, a note and chosen symptoms (all optional)
- **Cycle log:** daily bleeding level with a monthly summary
- **Sleep log:** hours, quality and a note for each night
- **Water tracker:** a daily glass counter with undo
- **Walking calendar:** walks from the Tulenkki app (connected accounts only)
- **Dashboard:** mood, energy and sleep charts, plus a symptom heatmap
- **Support page:** a calm space with a daily quote and guided
  breathing exercises
- **Daily quote:** a gentle quote that changes each day
- **Breathing exercises:** calm breathing, box breathing
  and grounding breath

## Design principles

- One main action per screen
- Large touch targets and clear labels
- Soft, warm colors
- Kind wording, with no guilt
- Mobile-first, then desktop

## Tech stack

| Part | Tools |
|---|---|
| Frontend | React, Vite, React Router, Recharts, Lucide and React Icons |
| Backend | Python, FastAPI, SQLAlchemy, httpx |
| Database and auth | Supabase (PostgreSQL) |
| Hosting | Vercel (frontend), Render (backend) |

## Project structure

```text
sabaimai/
├── backend/
│   ├── app/
│   │   ├── main.py        # API routes
│   │   └── database.py    # database connection
│   └── requirements.txt
└── frontend/
    ├── src/               # pages, charts, components
    ├── public/
    └── vercel.json
```

## Run it on your computer

### 1. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Create `backend/.env`:

```text
DATABASE_URL=your_supabase_postgres_connection_string
SUPABASE_URL=[https://your-project.supabase.co](https://your-project.supabase.co)
SUPABASE_PUBLISHABLE_KEY=your_publishable_key

# Optional (walking feature)
WALKING_OWNER_USER_ID=
WALKING_DEMO_USER_ID=
TULENKKI_API_URL=
TULENKKI_API_KEY=
```

Start it:

```bash
uvicorn app.main:app --reload
```

Check it at http://127.0.0.1:8000/api/health

### 2. Frontend

```bash
cd frontend
npm install
```

Create `frontend/.env` with your Supabase URL, your publishable key
and the backend URL. [Use the same variable names as in
`.env.example`.]

```bash
npm run dev
```

Open http://localhost:5173

## Main API routes

| Method | Route | Purpose |
|---|---|---|
| GET | /api/health | Check the API is running |
| GET, POST | /check_ins | List or save check-ins |
| GET, PUT | /symptoms, /symptoms/tracked | Choose symptoms to track |
| GET | /symptom-entries | Symptom history |
| GET, POST | /bleeding-logs | Cycle log |
| GET, POST, DELETE | /sleep-logs | Sleep log |
| GET, POST, DELETE | /water-logs | Water tracker |
| GET | /walking | Walks from Tulenkki |
| GET | /daily-quote | Today's quote |

Every route except `/api/health` needs a signed-in user.

## Deployment

- **Frontend:** Vercel, root folder `frontend`. `vercel.json` sends
  all routes to `index.html` so React Router works.
- **Backend:** Render, root folder `backend`. Add the same
  environment variables as in `.env`.
- **Database:** Supabase free-tier PostgreSQL.

## Privacy

Users only see their own entries. Never commit `.env` files
or secret keys.

## Developer

**Mayuree Reunsati**
[LinkedIn](https://www.linkedin.com/in/mayuree-reunsati/) · [GitHub](https://github.com/mareerray)

