# Tonnage

Daily field operations tool for paving contractors. Mobile-first, built for job sites.

## Structure

```
tonnage/
  frontend/     # React + Vite + TypeScript + Tailwind
  backend/      # FastAPI (Python)
```

## Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env  # fill in your values
uvicorn main:app --reload
```

## Frontend

```bash
cd frontend
npm install
cp .env.example .env  # fill in your values
npm run dev
```

## Environment Variables

### Backend
- `MAILGUN_API_KEY` — Mailgun API key
- `MAILGUN_DOMAIN` — Mailgun sending domain
- `FROM_EMAIL` — Sender email address
- `FRONTEND_URL` — Frontend URL for CORS

### Frontend
- `VITE_API_URL` — Backend API URL (e.g. `http://localhost:8000`)

## Deployment

Deploys to Digital Ocean App Platform via `.do/app.yaml`.
