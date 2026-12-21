# Beginner's Step-by-Step Deployment Guide — Azure for Students + Vercel (No Visa Card Needed!)

This guide assumes **zero prior experience with deployment**. It explains what deployment is, the **3 free tools** we use (**MongoDB Atlas + Microsoft Azure for Students + Vercel** — **no credit/Visa card required**), **why** we use each tool, and **every single click** to deploy your entire Reddit Clone — including **full Socket.io live chat**!

---

## 1. What Does "Deployment" Actually Mean?

Right now, your website only works while **your laptop** is running the backend (`localhost:5000`) and frontend (`localhost:5173`). When you close your laptop, the site stops working.

**Deployment** means moving those two apps onto **cloud computers that stay online 24/7** and give you a real public HTTPS link (like `https://reddit-clone-cse343.vercel.app`) that anyone — including your professor — can open from their phone or laptop.

---

## 2. The 3 Free Tools We Will Use (And Why Each One!)

```text
User's Browser (Phone / Laptop)
       │
       ▼  Opens https://your-app.vercel.app
┌──────────────────────────────────────────────────────────┐
│  1. VERCEL — Frontend Host (`client/`)                   │
│  Builds React + Vite into fast static HTML/CSS/JS and    │
│  serves the UI worldwide over HTTPS. (Free, no card)     │
└────────────────────────────┬─────────────────────────────┘
                             │  Axios HTTP (/api/*) + Socket.io WebSockets
                             ▼  Calls https://your-api.azurewebsites.net
┌──────────────────────────────────────────────────────────┐
│  2. AZURE APP SERVICE — Backend Host (`server/`)         │
│  Runs your continuous Node.js + Express + Socket.io      │
│  server 24/7 with your secret keys.                      │
│  (Free via Azure for Students — $100 credit, NO card!)   │
└────────────────────────────┬─────────────────────────────┘
                             │  Mongoose (MONGO_URI)      │  fetch (GEMINI_API_KEY)
                             ▼                            ▼
┌─────────────────────────────────────────┐   ┌───────────────────────┐
│  3. MONGODB ATLAS — Cloud Database      │   │  Google Gemini API    │
│  Stores Users, Communities, Posts,      │   │  (Already in cloud!)  │
│  Votes, and Nested Comments.            │   └───────────────────────┘
└─────────────────────────────────────────┘
```

### Why Azure App Service instead of Render or Vercel for the Backend?
- **No Visa card required:** Render asks for card verification, whereas **Azure for Students** activates directly with your university email (`@eng.asu.edu.eg`) and gives you **\$100 free credit** for 12 months.
- **Full Socket.io support:** Unlike Vercel serverless (which shuts down after each request and breaks WebSockets), **Azure App Service runs a real continuous Node.js server (`node index.js`)** with a built-in **Web Sockets** toggle — so your existing `server/index.js` and `server/socket.js` run with **zero backend code rewrites**!
- **Why Vercel for the frontend (`client/`):** Built specifically for React/Vite, zero config, instant HTTPS, and your team already added `client/vercel.json` so refreshing URLs like `/posts/123` works automatically.

---

## 3. Why Deployment Order Matters

Always follow these 4 steps in order because each step gives you a URL needed by the next step:

1. **Step 1 — MongoDB Atlas:** Make sure `0.0.0.0/0` is allowed in Network Access so Azure's servers can reach your database.
2. **Step 2 — Azure App Service (Backend `server/`):** Deploy `server/` first → Azure gives you your live API URL (`https://your-api.azurewebsites.net`).
3. **Step 3 — Vercel (Frontend `client/`):** Paste your Azure URL into `VITE_API_URL` and `VITE_SERVER_URL` → Vercel gives you your live website URL (`https://your-app.vercel.app`).
4. **Step 4 — Connect Azure Back to Vercel:** Paste your Vercel URL into `CLIENT_URL` on Azure so Socket.io allows real-time connections from your live website.

---

## 4. Before You Start (Quick Checklist)

Make sure you have:
- [ ] All final team code pushed to the **`main`** branch on GitHub (`https://github.com/mohamed-sameh777/Web-Dev-Project`).
- [ ] Your 3 secret values copied from your local `server/.env` (**never commit `server/.env` to GitHub!**):
  1. `MONGO_URI` (your MongoDB Atlas connection string)
  2. `JWT_SECRET` (a strong random secret string, e.g. 32+ characters)
  3. `GEMINI_API_KEY` (your Google AI Studio key starting with `AIza...`)
- [ ] Free accounts activated (zero Visa card needed):
  1. **Azure for Students:** Go to [https://azure.microsoft.com/free/students](https://azure.microsoft.com/free/students) → click **Start free** → sign in/verify with your university email (`@eng.asu.edu.eg`) to unlock your **\$100 credit**.
  2. **Vercel:** Go to [https://vercel.com](https://vercel.com) → click **Continue with GitHub**.

---

## Step 1 — Check MongoDB Atlas Network Access

### Why we do this
MongoDB Atlas blocks unknown IP addresses by default. Azure's cloud servers use dynamic IPs, so Atlas must allow `0.0.0.0/0` — otherwise your Azure backend will fail to connect on startup.

### How to do it
1. Log into [MongoDB Atlas](https://cloud.mongodb.com) (or ask the teammate who created the cluster to check this for you).
2. In the left sidebar under **Security**, click **Network Access**.
3. Make sure **`0.0.0.0/0`** (*Allow Access from Anywhere*) is listed and **Active** (green).
   - If not, click **+ Add IP Address** → **Allow Access from Anywhere** → **Confirm**.

---

## Step 2 — Deploy the Backend (`server/`) on Azure App Service

### Why we do this
This puts your Express REST API (`/api/auth`, `/api/users`, `/api/communities`, `/api/posts`, `/api/search`, `/api/comments`, `/api/ai`, `/api/votes`, `/api-docs`) **and Socket.io** live on the internet with your secrets stored securely on the server.

### 2A. Create the Web App in Azure Portal
1. Open [https://portal.azure.com](https://portal.azure.com).
2. Click **Create a resource** → search **Web App** → click **Create → Web App**.
3. Fill in the **Basics** tab:

   | Setting | Value to Choose | Why |
   | :--- | :--- | :--- |
   | **Subscription** | `Azure for Students` | Uses your free student account (no card) |
   | **Resource Group** | Click **Create new** → `reddit-clone-rg` | Groups your project resources together |
   | **Name** | `reddit-clone-api-cse343` *(must be unique)* | Becomes your live URL: `https://<name>.azurewebsites.net` |
   | **Publish** | `Code` | Deploys Node.js code directly from GitHub |
   | **Runtime stack** | `Node 22 LTS` | Matches Express 5 & Mongoose 9 |
   | **Operating System** | `Linux` | Best/fastest OS for Node.js |
   | **Region** | Pick closest (e.g., `Italy North`, `Germany West Central`, or `France Central`) | Lower latency from Egypt |
   | **Pricing Plan** | **Free F1** (\$0) *(or **Basic B1** using your \$100 credit if you want zero sleep/cold starts)* | Free F1 uses \$0; Basic B1 stays awake 24/7 for ~\$13/mo out of your \$100 credit |

4. Click **Review + create** → click **Create** (wait ~1 minute) → click **Go to resource**.

### 2B. Add Your Secret Environment Variables
1. Inside your new Web App, look in the left sidebar under **Settings** → click **Environment variables**.
2. Under **App settings**, click **+ Add** for each variable below:

   | Name | Value | Why |
   | :--- | :--- | :--- |
   | `MONGO_URI` | *(paste your MongoDB Atlas URI)* | Used by `server/config/db.js` |
   | `JWT_SECRET` | *(paste a strong random string)* | Used by `authController.js`, `authMiddleware.js`, and `socket.js` |
   | `GEMINI_API_KEY` | *(paste your `AIza...` key)* | Used by `server/controllers/aiController.js` |
   | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | *(set the three values from your Cloudinary account)* | Required for uploading post and profile images. Set these only on the backend. |
   | `CLIENT_URL` | `http://localhost:5173` *(temporary — we update this in Step 4!)* | Used by `server/socket.js` for Socket.io CORS |

   *(Note: Do **NOT** set `PORT` — Azure automatically sets `PORT=8080`, and your `server/index.js` already uses `process.env.PORT || 5000`!)*

3. Click **Apply** → **Confirm**.

### 2C. Enable Web Sockets (Required for Socket.io!) & Startup Command
1. In the left sidebar under **Settings**, click **Configuration** → **General settings**.
2. Set **Startup Command** to:
   ```text
   node index.js
   ```
3. Set **Web sockets** to **On** *(critical so Socket.io live chat works!)*.
4. Click **Save** → **Continue**.

### 2D. Connect GitHub & Point It to the `server/` Subfolder
1. In the left sidebar under **Deployment**, click **Deployment Center**.
2. Under **Source**, choose **GitHub** → sign in with GitHub and authorize Azure.
3. Select:
   - **Organization:** `mohamed-sameh777`
   - **Repository:** `Web-Dev-Project`
   - **Branch:** `main`
4. Click **Save**.
5. **CRITICAL MONOREPO STEP (Because your backend is inside `server/`, not the repo root!):**
   - Azure automatically adds a GitHub Actions file to your repo at `.github/workflows/main_<your-app-name>.yml`.
   - Open your GitHub repository → go to `.github/workflows/` → click that new `.yml` file → click the **Edit (pencil)** button.
   - Make sure the build step runs inside `./server` and zips **only** `./server`:
     ```yaml
     - name: npm install in server
       working-directory: ./server
       run: npm ci --omit=dev

     - name: Zip server artifact for deployment
       working-directory: ./server
       run: zip -r ../release.zip .

     - name: Upload artifact for deployment job
       uses: actions/upload-artifact@v4
       with:
         name: node-app
         path: release.zip
     ```
   - Commit that edit to `main` → open the **Actions** tab on GitHub and wait ~2 minutes until the green checkmark appears!

### Test your live Azure backend right now!
Copy your **Default domain** from the Azure Web App **Overview** page (e.g., `https://reddit-clone-api-cse343.azurewebsites.net`) and open:
```text
https://YOUR-AZURE-APP.azurewebsites.net/api/health
```
You should see:
```json
{"status":"OK","message":"Reddit Clone API is running"}
```
*(You can also open `https://YOUR-AZURE-APP.azurewebsites.net/api-docs` to see your live Swagger docs!)*

---

## Step 3 — Deploy the Frontend (`client/`) on Vercel

### Why we do this
Vercel compiles your React + Vite code (`client/`) into an optimized production bundle (`dist/`) and serves it globally over fast HTTPS. Because your team already committed `client/vercel.json`:
```json
{
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```
refreshing deep URLs like `/posts/123` or `/r/webdev` loads React Router cleanly instead of returning a 404!

### How to do it (Click-by-Click)
1. Go to [https://vercel.com/dashboard](https://vercel.com/dashboard) and click **Add New... → Project**.
2. Find **`mohamed-sameh777/Web-Dev-Project`** and click **Import**.
3. Configure the settings:

   | Setting | Value to Enter | Why |
   | :--- | :--- | :--- |
   | **Project Name** | `reddit-clone-cse343` *(any unique name)* | Becomes your live website URL (`https://reddit-clone-cse343.vercel.app`) |
   | **Framework Preset** | `Vite` *(auto-detected)* | Builds your React app with Vite |
   | **Root Directory** | Click **Edit** → select **`client`** | **CRITICAL!** Tells Vercel your frontend is inside the `client/` subfolder |
   | **Build Command** | `npm run build` *(default)* | Compiles React into `dist/` |
   | **Output Directory** | `dist` *(default)* | Output folder for Vite |

4. Expand **Environment Variables** and add **BOTH** variables (replace `YOUR-AZURE-APP` with your exact Azure URL from Step 2):

   | Key | Value | Notice the difference! |
   | :--- | :--- | :--- |
   | `VITE_API_URL` | `https://YOUR-AZURE-APP.azurewebsites.net/api` | **MUST end with `/api`** (no trailing `/`). Used by all 8 Axios services (`auth`, `posts`, `comments`, `ai`, `votes`, `communities`, `search`, `users`). |
   | `VITE_SERVER_URL` | `https://YOUR-AZURE-APP.azurewebsites.net` | **NO `/api` at the end!** Used by `client/src/services/socketService.js` for Socket.io live chat! |

   > ⚠️ **Never put `MONGO_URI`, `JWT_SECRET`, or `GEMINI_API_KEY` on Vercel!** Anything starting with `VITE_` is visible in the browser. Only public URLs belong on Vercel.

5. Click **Deploy** and wait ~1 minute.
6. **Copy your live Vercel URL** (with **NO trailing slash**, e.g. `https://reddit-clone-cse343.vercel.app`).

---

## Step 4 — Connect Azure Socket.io Back to Your Vercel URL

### Why we do this
In `server/socket.js` line 8:
```js
cors: {
  origin: process.env.CLIENT_URL || "http://localhost:5173",
  methods: ["GET", "POST"],
}
```
Right now Azure's `CLIENT_URL` still points to `http://localhost:5173`. Updating it to your live Vercel URL tells Socket.io to accept real-time connections from your deployed website!

### How to do it
1. Go back to your Web App in [Azure Portal](https://portal.azure.com).
2. Click **Settings → Environment variables → App settings**.
3. Click **`CLIENT_URL`** and change its value to your exact Vercel URL (e.g., `https://reddit-clone-cse343.vercel.app` — **no `/` at the end**).
4. Click **Apply** → **Confirm** (Azure restarts the backend automatically in ~30 seconds).

---

## Step 5 — Verify Everything Live (Full Test Checklist)

Open your live **Vercel URL** on your laptop **and on your phone (or Incognito window)** and test:

- [ ] **Health check:** `https://YOUR-AZURE-APP.azurewebsites.net/api/health` returns `{"status":"OK"}`.
- [ ] **Auth & Profile:** Register a new account, log out, log back in, refresh (`F5`), and visit `/u/<username>`.
- [ ] **Socket.io Connected:** Press `F12` → **Console** after logging in — you should see `Socket connected: <id>` with **no** CORS errors!
- [ ] **Deep-Link Refresh:** Open any post (`/posts/<id>`) or community (`/r/<name>`) and press **`F5`** — reloads cleanly with no 404.
- [ ] **Communities, Posts, Search & Feeds:** Create/join a community, create/edit/delete a post, test `New`/`Top` sorting, pagination, and search.
- [ ] **Atomic Voting:** Upvote, switch to downvote, remove vote, refresh to verify score persists.
- [ ] **Nested Comments & Moderation (Member 6):** Comment, reply 2+ levels deep, edit (`(edited)`), soft-delete (`[deleted]` keeps replies intact), and test moderator removal (`[removed by moderator]`).
- [ ] **Live AI Summary (Member 6):** Click **Summarize Post** on a long post → Gemini generates bullet points → refresh and click again → **Cached** badge loads instantly!

---

## 6. How Automatic Updates Work After Deployment

Once Steps 1–4 are done, you never have to redo setup:
- Pushing or merging a PR into **`main`** on GitHub automatically triggers:
  - **GitHub Actions → Azure App Service** (redeploys `server/`)
  - **Vercel** (redeploys `client/`)
- *(Remember: if you ever change `VITE_API_URL` or `VITE_SERVER_URL` on Vercel, click **Deployments → ... → Redeploy** so Vite rebuilds with the new value.)*

---

## 7. Common Beginner Problems & Quick Fixes

| Problem | Why It Happened | How to Fix It |
| :--- | :--- | :--- |
| **Azure deploy succeeds, but `/api/health` gives 503 / Application Error** | Forgot to update the workflow to zip `./server`, or `MONGO_URI` / `Startup Command` is wrong. | Open Azure Web App → **Monitoring → Log stream** to see the exact Node error, confirm **Startup Command** is `node index.js`, and check Step 2D (`working-directory: ./server`). |
| **Requests still go to `localhost:5000` or show `Network Error`** | `VITE_API_URL` was missing, misspelled, or added *after* the last Vercel build. | Check `VITE_API_URL` in Vercel (`https://.../api`), then click **Redeploy**. |
| **API returns `404 Not Found` on every call** | Forgot `/api` at the end of `VITE_API_URL` on Vercel. | Set `VITE_API_URL` to `https://YOUR-AZURE-APP.azurewebsites.net/api` and redeploy. |
| **Socket.io shows CORS error or fails to connect** | `Web sockets` wasn't turned **On** in Azure, `VITE_SERVER_URL` has `/api` on it, or `CLIENT_URL` on Azure has a trailing `/`. | 1) Turn **Web sockets → On** in Azure Configuration. 2) Set `VITE_SERVER_URL` to `https://YOUR-AZURE-APP.azurewebsites.net` (no `/api`). 3) Set `CLIENT_URL` on Azure to `https://YOUR-VERCEL-APP.vercel.app` (no trailing `/`). |
| **Refreshing `/posts/123` shows Vercel 404** | Frontend Vercel **Root Directory** wasn't set to `client`. | Set Vercel Project → Settings → General → **Root Directory** to `client` and redeploy. |
| **Azure logs show `MongoDB Connection Error`** | `MONGO_URI` typo, or Atlas doesn't allow `0.0.0.0/0`. | Confirm `0.0.0.0/0` is Active in MongoDB Atlas (Step 1) and re-check `MONGO_URI` in Azure App settings. |
| **AI Summary returns `503`** | `GEMINI_API_KEY` is missing or still a placeholder in Azure App settings. | Paste your real `AIza...` key into `GEMINI_API_KEY` in Azure and click **Apply**. |
