# Reddit Clone — CSE343 Web Development Project (Fall 2026)

Welcome to our team repository! This is a full-stack **MERN** (MongoDB, Express, React, Node.js) Reddit clone.  
This guide assumes **zero** prior experience with Git or the terminal—just follow the steps in order.

---

## Step 0: One-Time Installations (Skip if already installed)
Before touching the project, make sure you have these 3 free tools installed on your laptop:
1. **Node.js** — [Download an LTS release](https://nodejs.org/). Node 22.13+ on the 22.x line or Node 24 LTS works with the project's Vite and ESLint versions.
2. **Git (includes Git Bash on Windows):** [Download here](https://git-scm.com/downloads).
3. **VS Code:** [Download here](https://code.visualstudio.com/).

*(Also make sure your GitHub account has been added as a **Collaborator** to this repo—ask Mohamed if you haven't received an invite yet.)*

---

## Step 1: Tell Git Who You Are (First Time Only)
1. Open **Git Bash** (on Windows, search for "Git Bash" in the Start Menu; on Mac, open "Terminal").
2. Type these two commands (replace with your real name and the email linked to your GitHub account) and press **Enter** after each:
```bash
git config --global user.name "Your Name"
git config --global user.email "your.email@example.com"
```

---

## Step 2: Download (Clone) the Project to Your Laptop
1. Decide where on your computer you want to save the project (for example, inside a `Projects` folder on your Desktop or `D:` drive).
2. Right-click inside that folder and click **"Open Git Bash here"** (or navigate to it in Terminal using `cd`).
3. Run these two commands one by one to download the repository and enter its folder:
```bash
git clone [https://github.com/mohamed-sameh777/Web-Dev-Project.git](https://github.com/mohamed-sameh777/Web-Dev-Project.git)
cd Web-Dev-Project
```

---

## Step 3: Switch to Your Personal Branch
**GOLDEN RULE:** Never write code or push directly to `main`. Everyone works on their own separate branch so we don't overwrite each other's code.

Run this command using **your assigned branch name** from the table below:
```bash
git checkout -b <your-branch-name>
```

| Teammate | Assigned Branch Name | What You Are Building |
| :--- | :--- | :--- |
| **Member 1** | `feat/auth-profile` | Register/Login (JWT), Auth Middleware, User Profile View/Edit, Top Navbar |
| **Member 2** | `feat/communities-mod` | Create/Join/Leave Communities, Left Sidebar, Community Page, Moderator Controls |
| **Member 3** | `feat/posts-search` | Post CRUD (Create/Edit/Delete), `PostCard` UI, Search Bar, Search Results Page |
| **Member 4** | `feat/feeds-pagination` | Global & Community Feeds, `New`/`Top` Sorting, Feed Pagination / Infinite Scroll |
| **Member 5** | `feat/atomic-voting` | Concurrency-Safe Upvote/Downvote/Remove Vote (`$inc` + Unique Index), Voting UI |
| **Member 6** | `feat/comments-ai` | Post Detail Page, Recursive Nested Comments & Replies, AI Post Summarization |

---

## Step 4: Setup the Backend (`server`) & Secret `.env` File
Git ignores heavy library folders (`node_modules`) and secret passwords (`.env`), so you need to set them up once on your machine:

1. Enter the `server` folder and install all backend packages:
```bash
cd server
npm install
```
2. Create a new file inside `server/` named **`.env`** (exact name, starting with a dot).
3. Copy the keys from `server/.env.example` into your new `server/.env` file and paste the actual secret values pinned in our WhatsApp group:
```env
PORT=5000
MONGO_URI=paste_shared_mongodb_atlas_link_here
JWT_SECRET=paste_shared_jwt_secret_here
GEMINI_API_KEY=paste_shared_gemini_api_key_here
CLIENT_URL=http://localhost:5173
```
> ⚠️ **Never share or push your `.env` file to GitHub.** It is already ignored in `.gitignore`.

---

## Database relationships and local voting

[View the team ERD](docs/ERD.pdf). Page 1 covers users, communities, posts, comments and voting. Each vote targets exactly one item. The database enforces one vote per user, target type and target ID. Page 2 shows how conversations and messages reference users.

Use MongoDB Atlas or a local MongoDB replica set for voting. The vote record and score change commit in the same transaction. A standalone MongoDB server cannot run this transaction.

The feed API still accepts numbered pages. For Load More, send the previous response's `nextCursor` as `cursor` with the same filters and sort. This preserves the position if earlier posts disappear. Refresh Top to see the latest ranking after votes change.

## Step 5: Setup the Frontend (`client`)
Go back to the root folder, enter `client/`, and install all React packages:
```bash
cd ../client
npm install
cd ..
```

---

## Step 6: How to Run the Website Locally
Whenever you want to work on the project and see it in your browser, you need **two terminals** running at the same time (you can open two terminals side-by-side inside VS Code):

**Terminal 1 — Run the Backend Server:**
```bash
cd server
npm run dev
```
*(You should see: `Server running on http://localhost:5000`)*

**Terminal 2 — Run the Frontend React App:**
```bash
cd client
npm run dev
```
*(You will see a link like `http://localhost:5173` — `Ctrl + Click` it to open the website in your browser!)*

---

## Step 7: Where Do My Files Go? (Folder Map)

```text
Web-Dev-Project/
├── .gitignore                 # Tells Git NOT to upload node_modules/ or .env
├── README.md                  # This setup guide
│
├── client/                    # FRONTEND (Everything the user sees in the browser)
│   └── src/
│       ├── components/        # Reusable UI blocks (Navbar, PostCard, VoteButtons, etc.)
│       ├── pages/             # Full screens (HomeFeed, ProfilePage, PostDetail, CommunityPage)
│       ├── context/           # Session and direct messages (AuthContext, ChatContext)
│       └── services/          # Axios API calls that talk to our backend
│
└── server/                    # BACKEND (Server logic & MongoDB connection)
    ├── index.js               # Main server file (starts Express)
    ├── config/                # Database connection setup (db.js)
    ├── models/                # User, Community, Post, Comment, Vote, Conversation, Message
    ├── socket.js              # JWT authentication and live chat events
    ├── routes/                # API URL paths (e.g., /api/auth/login)
    ├── controllers/           # Logic that runs when an API URL is called
    ├── middleware/            # Gatekeepers (e.g., verify JWT token before allowing post)
    ├── .env                   # Your private local secrets (DO NOT PUSH)
    └── .env.example           # Safe template showing which variables are needed
```

---

## Step 8: Daily Git Cheat Sheet (Saving & Uploading Your Work)

Every time you sit down to code, follow this exact 4-step routine:

1. **Pull latest updates from `main` before you start:**
   ```bash
   git pull origin main
   ```
2. **Write and test your code on your branch.**
3. **Save ("commit") your work with a clear message:**
   ```bash
   git add .
   git commit -m "feat: describe what you built here"
   ```
4. **Upload ("push") your branch to GitHub:**
   ```bash
   git push -u origin <your-branch-name>
   ```
5. **When your feature is completely done and tested:** Go to GitHub -> **Pull Requests** -> **New Pull Request** to merge your branch into `main`.

---

## Verify the app before deployment

Run these commands from the repository root.

```sh
npm --prefix server test
npm --prefix client run lint
npm --prefix client run build
```

1. Open the home page, select **Explore popular posts** and refresh `/popular`. Top should stay selected. Choose New to return to `/`.
2. Visit a community with more than ten posts. Switch between New and Top, then click Load More. The URL should stay on that community, with one community information panel and no Home panel.
3. In Swagger at `/api-docs`, use **Authorize** with a test account's JWT. Comment writes and AI summaries require a token. Reading comments is public.
4. Use two separate browser profiles to exchange messages. Refresh to check history. Check that an unsent draft never appears in another conversation or after switching accounts in the same tab.

## Deployment settings

Use the production domains assigned to your services. Replace the example hosts below and omit trailing slashes.

| Service | Root directory | Build | Start or output |
| --- | --- | --- | --- |
| Render web service | `server` | `npm ci` | `npm start` |
| Vercel Vite project | `client` | `npm run build` | `dist` |

1. Set `MONGO_URI`, `JWT_SECRET` and `GEMINI_API_KEY` privately on Render. Allow the service's outbound IP ranges in Atlas. Verify that `/api/health` returns `OK`.
2. In Vercel, set `VITE_API_URL=https://example-api.onrender.com/api` for HTTP requests and `VITE_SERVER_URL=https://example-api.onrender.com` for Socket.IO. Rebuild after changing either value. Anyone can read client-side Vite variables.
3. Set `CLIENT_URL=https://example-site.vercel.app` on Render to the actual frontend origin and redeploy the backend. Repeat the checks above using the production URLs.

For file uploads, set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` in local `server/.env` and in the deployed backend's environment. Posts and avatars accept JPG, PNG and WebP files up to 5 MB. Text posts and image URLs work without Cloudinary. Verify one new post image, one replacement image and one avatar upload before sharing the deployment.

## Troubleshooting Common Beginner Errors
- **`'npm' is not recognized`:** Node.js wasn't installed properly, or you need to close and reopen VS Code / Git Bash after installing it.
- **`fatal: not a git repository`:** You are in the wrong folder! Run `cd Web-Dev-Project` first.
- **`Permission denied` when pushing to GitHub:** Your GitHub username hasn't been added as a collaborator on the repository yet, or you need to sign in when the GitHub browser popup appears.
- **Frontend shows network/CORS errors:** Make sure Terminal 1 (`cd server && npm run dev`) is running at the same time as Terminal 2.
