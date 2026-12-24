# JobNow

Production Website Link: https://jobnow.onrender.com/ (not up to date)

JobNow is a work marketplace for people who want to move quickly between flexible local gigs and longer-term job opportunities. The app gives users a polished landing page, a searchable gigs board, a job-search view powered by JSearch, account creation and login, and a saved-gigs workspace for keeping track of promising short-term work.

## Technologies Used

- React
- Vite
- React Router
- Tailwind CSS
- Ant Design
- Axios
- TypeScript
- Python
- Flask
- Flask-Cors
- PostgreSQL
- RapidAPI JSearch API
- Docker and GitHub Actions
- Render

## Features

- Gig board with keyword, location, category and price filters, sorting and paging.
- Post, edit, delete and mark gigs as filled; only the poster can change a gig.
- "I'm interested" replies, which share your name and email with the poster.
- Saved gigs and saved jobs.
- Messages between posters and the people who reply, with in-app notifications.
- Ratings and reviews between a poster and the person they hired.
- Optional email notifications for replies, messages and reviews.
- Counteroffers, dates needed, and a hire that the chosen person accepts or declines.
- Public profiles with a picture, bio and skills, and a page for your activity.
- Blocking, reporting, account deletion and an administrator page.
- Job search filters, saved and recent searches, and an application tracker.
- Light and dark themes.
- Up to three photos per gig, resized and stripped of location data.
- Saved searches that notify you when a matching gig is posted.
- Job search through the JSearch API, called by the server so the key stays private.
- Accounts with a profile page, password change and password reset by email.

## Screenshots

<table>
  <tr>
    <th>Home</th>
    <th>Gigs</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/01-home.png" alt="JobNow home page"></td>
    <td><img src="docs/screenshots/02-gigs.png" alt="JobNow gigs page"></td>
  </tr>
</table>

<table>
  <tr>
    <th>Jobs</th>
    <th>Login</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/03-jobs.png" alt="JobNow jobs page"></td>
    <td><img src="docs/screenshots/04-login.png" alt="JobNow login page"></td>
  </tr>
</table>

## Run with Docker

1. Copy `.env.example` to `.env` and set `FLASK_SECRET_KEY`.

2. Build and start both apps:

   ```bash
   docker compose up --build
   ```

3. Open http://localhost:8080. The API runs on port 5000. If a port is taken, set `CLIENT_PORT` or `SERVER_PORT` in `.env`.

To add demo gigs and accounts (listed in `server/seed.py`):

```bash
docker compose exec -T server python - < server/seed.py
```

For a server running outside Docker, run `python seed.py` in `server/`.

The database is kept in a Docker volume. `docker compose down -v` deletes it.

## Tests

```bash
cd server
pip install -r requirements-dev.txt
python -m pytest
```

The server tests need PostgreSQL. They use `postgresql://localhost/jobnow` unless `TEST_DATABASE_URL` is set, and work in temporary schemas without touching your data.

```bash
cd client
npm test
```

GitHub Actions runs these tests, lints and builds the client, and checks the Docker setup on pull requests and on pushes to `main` and `dev`.

## Browser tests

With the Docker setup running:

```bash
cd client
npx playwright install chromium   # once; or set PW_CHANNEL=chrome
npm run e2e
```

They create temporary accounts and delete them again. Signups are limited to 10 an hour, so restart the server container if repeated runs are refused.

## Administrators

In `server/`, run `python make_admin.py you@example.com`. With Docker:

```bash
docker compose exec server python make_admin.py you@example.com
```

## Setup Instructions

### Prerequisites

- Node.js and npm
- Python 3
- PostgreSQL, running locally
- A RapidAPI account with access to the JSearch API

### Server Setup

1. Navigate to the server folder:

   ```bash
   cd server
   ```

2. Create a `.env` file:

   ```env
   FLASK_SECRET_KEY=replace-with-a-long-random-value
   DATABASE_URL=postgresql://localhost/jobnow

   # Optional
   RAPIDAPI_KEY=your-rapidapi-key
   CLIENT_URL=http://localhost:5173
   FLASK_DEBUG=1
   MAIL_TO_LOG=1
   ```

   Email notifications and password resets work with any SMTP provider. For [Resend](https://resend.com/docs/send-with-smtp), which has a free tier and needs a verified domain:

   ```env
   SMTP_HOST=smtp.resend.com
   SMTP_PORT=587
   SMTP_USER=resend
   SMTP_PASSWORD=your-resend-api-key
   MAIL_FROM=JobNow <notifications@your-domain.com>
   ```

   `RAPIDAPI_KEY` enables job search. Password reset emails need `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` and `MAIL_FROM`; without them, `MAIL_TO_LOG=1` writes the reset link to the server log. Set `FLASK_DEBUG=1` only for local development.

   `FLASK_SECRET_KEY` signs login tokens, and the server will not start without it. Generate one with:

   ```bash
   python3 -c "import secrets; print(secrets.token_hex(32))"
   ```

3. Create and activate a virtual environment.

   macOS/Linux:

   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   ```

   Windows:

   ```bash
   py -3 -m venv .venv
   .venv\Scripts\activate
   ```

4. Install Python dependencies:

   ```bash
   pip install -r requirements.txt
   ```

5. Create the database, once:

   ```bash
   createdb jobnow
   ```

   Optional: reset the database. The server applies database migrations on startup, so this is only needed to delete all existing data.

   ```bash
   python init.py
   ```

6. Start the Flask server:

   ```bash
   python server.py
   ```

### Client Setup

1. Open a second terminal and navigate to the client folder:

   ```bash
   cd client
   ```

2. Install client dependencies:

   ```bash
   npm install
   ```

3. To use your local Flask server, add this line to `client/.env`. Without it, the client calls the production server.

   ```env
   VITE_API_URL=http://localhost:5000
   ```

4. Start the Vite development server:

   ```bash
   npm run dev
   ```
