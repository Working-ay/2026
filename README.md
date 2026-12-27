# AyrixMC Portfolio

Portfolio site with a private panel at `/login`, client agreements at `/<name>`, and image links at `/i/<id>`.

## Run it on your PC

1. Add this line to `.env.local`:
   ```
   ADMIN_PASSWORD=pick-a-long-password
   ```
2. Run:
   ```
   npm install
   npm run dev
   ```
3. Open http://localhost:3000/login

While testing locally, everything you save goes into a `.data` folder on your PC. That folder is not uploaded and is separate from the live site.

## Put it live on Vercel

1. In your Vercel project, open **Storage** → **Create Database** → **Upstash for Redis** (free plan) → connect it to this project. Vercel adds the database keys for you.
2. Open **Settings** → **Environment Variables** and add `ADMIN_PASSWORD` with your password.
3. Push to GitHub. Vercel redeploys on its own.
4. Go to `your-domain/login`, sign in, open any page and press **Save** once. That copies your current site content into the database.

After that first save, edit everything from the panel. `constants.ts` only holds the starting content.

## Panel

- **Overview**: greeting, stats, agreements waiting on a reply, recent activity, commissions badge switch
- **Agreements**: write terms for a client (or let it write them for you), get a link like `/tjox`, see when they open it, and see their signature when they accept
- **Workspaces**: one page per server with everything its domain shows, a live log, plugin code and builds, notes and tasks
- **Projects, Reviews, Gallery, Skills**: add, edit, reorder, hide or delete
- **Home & notices**: home page text, contact links, the `/imp` notices
- **Terms & privacy**: edit `/tos` and `/privacy`
- **Image links**: upload or paste a screenshot and get a short link on your own domain

Press **Ctrl + S** in the panel to save.

## Workspaces

Everything on a workspace's Overview comes from the server's domain alone: status, players, version, MOTD, DNS records, hosting network, website, SSL and domain expiry. Nothing connects to your panel; the panel link is only a shortcut.

**Live log.** Records joins and leaves, player counts, going online or offline, and version, MOTD and DNS changes. It records while a workspace or the workspace list is open in a browser. Names only show when the server shares its full player list.

**Plugin code.** The Code tab uses a GitHub token with the `repo` and `workflow` permissions, stored encrypted. Commits go to GitHub and GitHub Actions builds the jar for you to download. The encryption comes from `ENCRYPTION_KEY` if you set it, otherwise from `ADMIN_PASSWORD`.

## Changing the password

Change `ADMIN_PASSWORD` in Vercel and redeploy. Anyone signed in gets signed out.
