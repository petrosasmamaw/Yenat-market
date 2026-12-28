# Yenat Market

Website and content-management system for **Yenat Market**, an Ethiopian grocery store in Las Vegas offering fresh meat and butchery, teff injera, spices, coffee and everyday groceries.

**Website:** [yenatmarket.com](https://yenatmarket.com)

## Features

**Storefront**
- Responsive, animated product showcase
- Store information, including delivery and accepted payment options (EBT and Zelle)
- Search-engine and Google Search Console setup

**Admin panel** (`/#/admin`)
- Manage products and site images
- First-party visitor analytics
- Account settings: change email or password, and register further admins

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, Tailwind CSS 4, Redux Toolkit, Motion |
| Backend | Serverless-style functions in `api/`, served by Vercel or by Express on cPanel |
| Database | PostgreSQL (Neon or cPanel Postgres) |
| Authentication | Signed sessions with `jose` |
| Media | Cloudinary |

## Project Structure

```
├── src/          # Storefront and admin panel (src/admin)
├── api/          # auth, products, site, media, upload and analytics endpoints
├── scripts/      # Seed, icon and deployment tooling
├── public/       # Static assets
└── server.js     # Express server for cPanel hosting
```

## Getting Started

### Prerequisites

Node.js 20+, a PostgreSQL database and a Cloudinary account.

```bash
git clone https://github.com/petrosasmamaw/Yenat-market.git
cd Yenat-market
npm install
npm run dev        # http://localhost:3000
```

The development server also runs the functions in `api/`, so the site and admin panel work together without a second process.

## Environment Variables

Create a `.env` file in the project root:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `SESSION_SECRET` | Random string of 32+ characters |
| `CLOUDINARY_*` | Cloudinary credentials |
| `DB_DRIVER` | `pg` when using cPanel Postgres |
| `ALLOWED_ORIGINS`, `COOKIE_DOMAIN` | Cross-origin deployments |
| `API_ONLY` | Run `server.js` without serving the frontend |
| `VITE_API_BASE` | API base URL when it is hosted separately |

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run preview` | Preview the production build |
| `npm start` | Run the Express server |
| `npm run export-seed` / `import-seed` | Export or import site data |
| `npm run icons` | Generate site icons |
| `npm run deploy:zip` | Package the site for cPanel |

## Deployment

- **cPanel:** follow [DEPLOY-CPANEL.md](DEPLOY-CPANEL.md)
- **Search indexing:** see [GOOGLE-SEARCH-CONSOLE.md](GOOGLE-SEARCH-CONSOLE.md)

## Author

**Petros Asmamaw** — [@petrosasmamaw](https://github.com/petrosasmamaw)
