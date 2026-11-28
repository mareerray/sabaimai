# How SabaiMai Works 🌿

A simple guide to the flow of the SabaiMai app: what happens when you
open it, sign in, check in and look at your charts.

> **Tip:** The diagrams use [Mermaid](https://mermaid.js.org/). GitHub
> and VS Code (with a Mermaid extension) draw them as pictures.

---

## 1. The big picture

SabaiMai has **three main parts**. Think of a small café:

| Part | Café version | In SabaiMai |
|---|---|---|
| **Frontend** | The dining room where you order | React app in your browser ([frontend/src/](frontend/src/)) |
| **Backend** | The kitchen that prepares the order | FastAPI server in Python ([backend/app/main.py](backend/app/main.py)) |
| **Database** | The pantry where food is stored | Supabase PostgreSQL |

Supabase also works as the **doorman**: it checks who you are when you
sign in.

```mermaid
flowchart LR
    U["🙂 You<br/>(phone or laptop)"]
    F["🖥️ Frontend<br/>React + Vite<br/>(Vercel)"]
    B["⚙️ Backend<br/>FastAPI<br/>(Render)"]
    A["🔑 Supabase Auth<br/>(sign-in)"]
    D[("🗄️ Supabase<br/>PostgreSQL")]
    T["🚶 Tulenkki API<br/>(walks, optional)"]

    U -->|clicks and taps| F
    F -->|sign in / sign up| A
    F -->|"requests + token"| B
    B -->|"is this token real?"| A
    B -->|"SQL: read / save"| D
    B -.->|walks| T
```

**In one sentence:** you tap something in the browser → the frontend asks
the backend → the backend checks who you are → reads or saves in the
database → sends the answer back → the frontend shows it.

---

## 2. The pages (screens)

These are all the pages, set up in [App.jsx](frontend/src/App.jsx).

```mermaid
flowchart TD
    W["🏠 Welcome page<br/>/"]
    AB["ℹ️ About<br/>/about"]
    S["🔑 Sign in<br/>/signin"]

    subgraph M["🔒 Members only (inside AppLayout)"]
        D["📊 Dashboard<br/>/dashboard"]
        C["📝 Check in<br/>/check-in"]
        CY["📅 Cycle<br/>/cycle"]
        SU["💛 Support<br/>/support"]
        H["🗓️ History<br/>/history"]
        BR["🌬️ Breathing<br/>/breathing/:exerciseId"]
    end

    W -->|"Check in button<br/>(not signed in)"| S
    W -->|"Check in button<br/>(signed in)"| C
    W --> AB
    S -->|"signed in ✅"| D
    C -->|"saved ✅"| D
    D -->|"Browse by month"| H
    SU -->|"pick an exercise"| BR
```

The bottom menu ([AppLayout.jsx](frontend/src/AppLayout.jsx)) always shows
four tabs for signed-in users:

```text
┌──────────────────────────────────────────────┐
│  SabaiMai                     ℹ️ About   ⎋    │
├──────────────────────────────────────────────┤
│                                              │
│            (the page you chose)              │
│                                              │
├───────────┬───────────┬───────────┬──────────┤
│ 📊        │ 📅        │ 💛        │ 📝       │
│ Dashboard │ Cycle     │ Support   │ Check in │
└───────────┴───────────┴───────────┴──────────┘
```

Any unknown address (like `/abc`) sends you back to the Welcome page.

---

## 3. Starting the app

When the browser opens SabaiMai, this happens:

```mermaid
flowchart TD
    A["Browser loads index.html"] --> B["main.jsx starts React<br/>and the router"]
    B --> C["App.jsx asks Supabase:<br/>'Is someone signed in?'"]
    C --> D{"Waiting for answer"}
    D -->|still waiting| E["Show 'One moment…'"]
    D -->|answer arrives| F["Save the session<br/>(or null if no one)"]
    F --> G["Show the page for the<br/>current address"]
```

- [main.jsx](frontend/src/main.jsx) puts the app on the page.
- [App.jsx](frontend/src/App.jsx) listens with
  `supabase.auth.onAuthStateChange`. Every time you sign in or out, the
  app hears about it and updates `session`.
- [supabaseClient.js](frontend/src/supabaseClient.js) creates the
  Supabase helper using the URL and public key from `.env`.

---

## 4. Signing in

```mermaid
sequenceDiagram
    actor You
    participant Form as AuthForm.jsx
    participant Auth as Supabase Auth
    participant App as App.jsx

    You->>Form: Type email + password, press Sign in
    Form->>Auth: signInWithPassword()
    Auth-->>Form: ✅ session (with access token)
    Auth-->>App: "Someone signed in!"
    App->>App: session = new session
    App-->>You: Go to /dashboard
```

Good to know:

- **Sign up** works the same way with `signUp()`. Supabase may ask you
  to confirm your email first.
- There is a **demo button** that signs in with a shared demo account.
- The **access token** is like a wristband at a festival. You show it
  every time you ask the backend for something.

### The guard at the door 🚪

Member pages sit inside `AppLayout`. Its first job is simple:

```text
Is there a session?
   ├── No  → send to /signin
   └── Yes → show the menu and the page
```

The sign-in page does the opposite: if you are already signed in, it
sends you to `/dashboard`.

---

## 5. How one request travels (the most important part!)

Every page that shows or saves data follows **the same pattern**. Here it
is with the Support page loading today's quote:

```mermaid
sequenceDiagram
    participant Page as React page
    participant SB as Supabase (browser helper)
    participant API as FastAPI backend
    participant Auth as Supabase Auth
    participant DB as PostgreSQL

    Page->>SB: getSession()
    SB-->>Page: access token
    Page->>API: GET /daily-quote<br/>Authorization: Bearer <token>
    API->>Auth: GET /auth/v1/user (with token)
    Auth-->>API: { id: "user-123" }
    API->>DB: SELECT ... WHERE user_id = 'user-123'
    DB-->>API: rows
    API-->>Page: JSON
    Page->>Page: Show it on screen
```

The five steps in plain words:

1. **Get the wristband.** The page asks Supabase for the access token.
2. **Ask the kitchen.** The page calls the backend with `fetch()` and
   puts the token in the `Authorization` header.
3. **Check the wristband.** The backend function `get_current_user_id`
   sends the token to Supabase. Supabase replies with your user id.
   If the token is bad, the backend answers **401 "Please sign in to
   continue."**
4. **Use the pantry.** The backend runs SQL, always with
   `WHERE user_id = <your id>`. This is why **you only see your own
   data**.
5. **Serve the dish.** The backend sends JSON back, and React shows it.

```text
  Browser                 Backend                      Database
 ─────────               ─────────                    ──────────
  token  ───────────▶  "who is this?"
                       ask Supabase  ──▶ user-123
                       SQL WHERE user_id = user-123 ─▶  📦 your rows only
  JSON   ◀───────────  return rows   ◀──────────────
```

---

## 6. Flow: making a check-in 📝

The check-in page ([MoodCheckIn.jsx](frontend/src/MoodCheckIn.jsx)) is the
heart of the app. Every field is optional, but you need at least one.

```text
┌──────────────────────────────┐
│  Sabai mai?                  │  ← mood (1–5)
│  [Not great][Low][Okay]...   │
│                              │
│  Energy  [1][2][3][4][5]     │  ← energy (1–5)
│                              │
│  Symptoms                    │  ← severity 0–3 for each
│  Hot flashes   ○ ▂ ▅ ▇       │    symptom you track
│  [Manage symptoms]           │
│                              │
│  [ Anything to add? ]        │  ← note
│                              │
│  Bleeding today?             │  ← cycle
│  [None][Spotting][Light]...  │
│                              │
│  [ Save check-in ]           │
│ ──────────────────────────── │
│  Sleep last night            │  ← separate small form
│  [ Save sleep ]              │
└──────────────────────────────┘
```

### What happens when the page opens

```mermaid
flowchart LR
    A["Page opens"] --> B["GET /symptoms"]
    B --> C["Backend joins the<br/>symptom list with the<br/>ones YOU track"]
    C --> D["Show tracked symptoms<br/>with severity buttons"]
```

### What happens when you press "Save check-in"

```mermaid
flowchart TD
    A["Press Save check-in"] --> B{"Did you fill<br/>anything?"}
    B -->|No| X["'Would you like to add<br/>something before saving?'"]
    B -->|Yes| C{"Did you pick a<br/>bleeding level?"}
    C -->|Yes| D["POST /bleeding-logs<br/>→ table cycle_logs"]
    C -->|No| E
    D --> E["POST /check_ins<br/>mood, energy, note, symptoms"]
    E --> F["Backend saves in ONE transaction:<br/>1 row in check_ins<br/>+ 1 row per symptom in symptom_entries"]
    F --> G["'Thanks for checking in 💛'"]
    G --> H["After 1.5 seconds → /dashboard"]
```

> **Why one transaction?** `engine.begin()` in the backend means "save
> everything or nothing". You never get a check-in with half its
> symptoms missing.

### Choosing which symptoms to track

Press **Manage symptoms**, tick boxes, press **Save choices**:

```text
PUT /symptoms/tracked  { symptom_ids: [...] }

Backend:  1. check every id is a real symptom
          2. delete your old choices
          3. insert your new choices
```

### Sleep and cycle: "one per day" rules

Sleep ([SleepCheckIn.jsx](frontend/src/SleepCheckIn.jsx)) and cycle logs
use **upsert** (`ON CONFLICT ... DO UPDATE`):

```text
First save today   →  new row is created  ✨
Save again today   →  same row is updated ✏️  (no duplicates)
```

- One cycle log per **day**.
- One sleep log per **night** (default: last night).

---

## 7. Flow: the Dashboard 📊

[DashboardPage.jsx](frontend/src/DashboardPage.jsx) is a grid of small
cards. **Each card loads its own data**, so if one fails, the others
still work.

```mermaid
flowchart TD
    D["📊 DashboardPage"]
    D --> R["RecentCheckins"] --> R1["GET /check_ins<br/>GET /bleeding-logs"]
    D --> W["WaterIntake"] --> W1["GET /water-logs/today<br/>POST /water-logs<br/>DELETE /water-logs/latest"]
    D --> MC["MoodChart"] --> M1["GET /check_ins"]
    D --> EC["EnergyChart"] --> E1["GET /check_ins"]
    D --> SC["SleepChart"] --> S1["GET /sleep-logs"]
    D --> SE["SleepEnergyChart"] --> SE1["GET /sleep-logs<br/>GET /check_ins"]
    D --> SH["SymptomHeatmap"] --> SH1["GET /symptom-entries"]
    D --> WC["WalkingCalendar"] --> WC1["GET /walking"]
```

### The water tracker 💧

```text
 Tap ➕  →  POST /water-logs          → adds 1 glass
 Tap ↩️  →  DELETE /water-logs/latest → removes today's last glass
 Load    →  GET /water-logs/today     → "You've had 5 glasses"
```

Each tap is **one row** in `water_logs`. Today's total is a `SUM`.

### The walking calendar 🚶

This card talks to another app called **Tulenkki**. Only two special
accounts (the owner and the demo) can use it:

```mermaid
flowchart LR
    F["WalkingCalendar"] -->|"GET /walking"| B["Backend"]
    B --> Q{"Is this user the<br/>owner or demo?"}
    Q -->|No| X["403: not available<br/>for this account"]
    Q -->|Yes| T["Tulenkki API<br/>(secret API key)"]
    T --> B --> F
```

The secret key stays on the backend. The browser never sees it.

---

## 8. Other pages

| Page | What you see | Data from |
|---|---|---|
| **History** ([HistoryPage.jsx](frontend/src/HistoryPage.jsx)) | The same charts, but for a month you choose | Same routes with `?month=YYYY-MM` |
| **Cycle** ([CyclePage.jsx](frontend/src/CyclePage.jsx)) | Bleeding days in a month and a summary | `GET /bleeding-logs?month=...` |
| **Support** ([Supportpage.jsx](frontend/src/Supportpage.jsx)) | A daily quote and breathing exercises | `GET /daily-quote` |
| **Breathing** ([BreathingPage.jsx](frontend/src/BreathingPage.jsx)) | An animated breathing guide | No backend, runs in the browser |
| **About** ([AboutPage.jsx](frontend/src/AboutPage.jsx)) | What SabaiMai is | No backend |

### How the daily quote is picked 🎲

The backend mixes **your id + today's date + each quote's id** and sorts
by that mix (`md5`). Result:

- Same person, same day → **same quote** all day.
- Next day → a **new quote**.
- Different people → usually **different quotes**.

---

## 9. The database tables

```mermaid
erDiagram
    USERS ||--o{ CHECK_INS : writes
    USERS ||--o{ CYCLE_LOGS : logs
    USERS ||--o{ SLEEP_LOGS : logs
    USERS ||--o{ WATER_LOGS : logs
    USERS ||--o{ USER_SYMPTOMS : tracks
    SYMPTOMS ||--o{ USER_SYMPTOMS : "is tracked in"
    CHECK_INS ||--o{ SYMPTOM_ENTRIES : has
    SYMPTOMS ||--o{ SYMPTOM_ENTRIES : "is rated in"

    CHECK_INS {
        uuid id
        int mood "1-5"
        int energy "1-5"
        text note
        timestamp created_at
    }
    SYMPTOM_ENTRIES {
        uuid check_in_id
        uuid symptom_id
        int severity "0-3"
    }
    SYMPTOMS {
        uuid id
        text label
        text category
    }
    CYCLE_LOGS {
        date logged_date "one per day"
        text bleeding_level
        text cycle_note
    }
    SLEEP_LOGS {
        date bedtime_date "one per night"
        int duration_minutes
        int quality "1-5"
    }
    WATER_LOGS {
        int amount_glasses "always 1"
        timestamp logged_at
    }
```

There is also a `quotes` table for the daily quote. `USERS` lives in
Supabase Auth.

---

## 10. Time zones: why "Helsinki" shows up everywhere 🕰️

"Today" depends on where you are. At 01:00 in Helsinki it is still
"yesterday" in UTC. To keep things fair, the app treats **one day as a
Helsinki day**, on both sides:

- Backend: `helsinki_today()` and `helsinki_day_bounds()` in
  [main.py](backend/app/main.py).
- Frontend: helpers in
  [helsinkiTime.js](frontend/src/components/helsinkiTime.js).

```text
 Helsinki day:  00:00 ─────────────────────────── 24:00
                 ▲                                   ▲
               start                                end
   "Water today" = glasses logged between start and end
```

---

## 11. Safety checks along the way 🛡️

```mermaid
flowchart LR
    A["Browser"] -->|"1. CORS:<br/>only localhost:5173<br/>and sabaimai.vercel.app"| B["Backend"]
    B -->|"2. Token check<br/>with Supabase"| C["Pydantic models<br/>3. Is the data valid?"]
    C -->|"4. SQL uses<br/>:placeholders"| D[("Database<br/>5. WHERE user_id = you")]
```

1. **CORS:** only the real frontend sites may call the API from a
   browser.
2. **Token check:** no valid token → 401.
3. **Validation:** Pydantic models reject bad data, for example
   `mood: 9` (must be 1–5) or `severity: 7` (must be 0–3).
4. **Safe SQL:** values go in as `:user_id` placeholders, never glued
   into the SQL text. This blocks SQL injection.
5. **Own data only:** every query filters by your user id.

Error messages are kind, for example *"We couldn't load your sleep."*,
never scary technical text.

---

## 12. Where it all runs ☁️

```mermaid
flowchart LR
    subgraph Vercel
        F["Frontend<br/>sabaimai.vercel.app"]
    end
    subgraph Render
        B["Backend<br/>sabaimai-api.onrender.com"]
    end
    subgraph Supabase
        A["Auth"]
        D[("PostgreSQL")]
    end
    F --> B
    F --> A
    B --> A
    B --> D
```

- **Vercel:** [vercel.json](frontend/vercel.json) sends every address to
  `index.html`, so React Router can show the right page.
- **Render:** runs `uvicorn app.main:app`.
- **Supabase:** stores users and data.

---

## 13. Quick recap ✅

```text
 1. Open app      → App.jsx asks Supabase "who is signed in?"
 2. Sign in       → Supabase gives a token (your wristband)
 3. Member pages  → AppLayout lets you in only with a session
 4. Any data      → fetch(API + token) → backend checks token
                    → SQL with your user id → JSON → screen
 5. Check-in      → cycle log (optional) + check-in + symptoms
 6. Dashboard     → each card loads its own data
```

### Try it yourself 🧪

1. Run the backend and open http://127.0.0.1:8000/docs. FastAPI shows
   every route there.
2. In the browser, open DevTools → **Network**, then make a check-in.
   You will see `POST /check_ins` and the `Authorization` header.
3. Try calling `/check_ins` with no token. You should get
   **401 "Please sign in to continue."**
