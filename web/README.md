# Relay frontend

Run in PowerShell:

```powershell
cd "C:\Onesmarter\Wattsapp Relay\frontend"
npm.cmd ci # Only when installing dependencies
npm.cmd run dev -- --port 5173
```

Open http://127.0.0.1:5173/. Start the Django backend separately using `../backend/README.md`. The backend owns `.env`, PostgreSQL data and local AI integration; do not copy backend secrets into the frontend.
