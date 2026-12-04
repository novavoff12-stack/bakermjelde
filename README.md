# Baker Mjelde – nettside med admin

Nettside: `/`  Adminside: `/admin.html`

## 1. GitHub
Lag et nytt repository (gjerne **Private**), velg **uploading an existing file**, pakk ut zip-filen
og dra inn alt innholdet, inkludert mappen `api`. Trykk **Commit changes**.

## 2. Vercel
1. **Add New → Project**, importer repositoryet, Framework Preset **Other**.
2. Under **Environment Variables**, legg inn:
   - `ADMIN_USER` = brukernavnet ditt
   - `ADMIN_PASSWORD` = passordet ditt
3. Trykk **Deploy**.

## 3. Database (for at lagring skal virke)
1. I prosjektet i Vercel: **Storage** → velg **Upstash** (Redis) → opprett gratis database og koble den til prosjektet.
2. **Deployments** → **Redeploy**.

Ikke skriv passordet inn i noen av filene.
