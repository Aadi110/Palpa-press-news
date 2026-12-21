# पाल्पा प्रेसरूम — MERN समाचार तथा ब्लग

A small, customizable publication site built with MongoDB, Express, React and Node.js. Readers can browse published news and blog posts; an authenticated admin can draft, edit, publish and unpublish articles.

## Requirements

- Node.js 20+
- MongoDB (local or hosted)

## Start locally

1. Copy `server/.env.example` to `server/.env` and set `MONGODB_URI`, `JWT_SECRET`, and the initial admin credentials.
2. Install dependencies from the project root: `npm install && npm install --prefix server && npm install --prefix client`.
3. Run `npm run dev`.
4. Open `http://localhost:5173`. Admin sign-in is at `/admin/login` using the bootstrap credentials.

The API runs on port 5000. On the first API start it creates the configured admin account if no account with that email exists. Change the bootstrap password after setup and keep `.env` private.

## Main routes

- `/` — latest published articles
- `/news` and `/blogs` — category views
- `/article/:slug` — article page
- `/admin/login` — admin sign-in
- `/admin/register` — invite-only admin registration
- `/admin` — protected article management

## API

- `GET /api/articles?category=news|business|lifestyle|entertainment|opinion|sports|other` — published articles
- `GET /api/articles/:slug` — published article
- `POST /api/auth/login` — admin sign-in
- `POST /api/auth/register` — invite-only admin registration (`ADMIN_REGISTRATION_KEY` required)
- `GET /api/admin/articles` — all articles (auth required)
- `POST /api/admin/articles` — create (auth required)
- `PUT /api/admin/articles/:id` — edit (auth required)
- `DELETE /api/admin/articles/:id` — delete (auth required)
- `POST /api/admin/upload` — upload an article image (auth required, multipart field `image`)

Articles support title, slug, summary, body, category, image URL, author, tags and draft/published status. The body field currently uses plain text with paragraph breaks; plug in a rich text editor or image upload service when needed.

## Production notes

For Vercel, set `VITE_API_URL=https://palpaback.vercel.app/api` in the frontend project. In the backend project, set `MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_REGISTRATION_KEY`; set `CLIENT_ORIGIN=https://palpapressroom.vercel.app`. The API needs these variables at runtime because local `.env` files are not deployed. Build the client with `npm run build`; the API can run with `npm start`.

Article covers are required. Admins can provide an image URL or upload a JPG, PNG, or WebP image up to 8 MB. Uploaded files are stored in MongoDB GridFS so they persist across Vercel function invocations.
