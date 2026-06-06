# SplitExp - Premium Splitwise Clone Web App & PWA

SplitExp is a fully featured, mobile-optimized, Progressive Web App (PWA) clone of Splitwise, built using **React, Vite, Vanilla CSS**, and **Supabase (Auth & PostgreSQL)**.

It calculates shared expenses, records payments, logs activities, and syncs automatically with a cloud-hosted Supabase database. It can be installed as a native app on smartphones and other devices.

---

## 🌟 Key Features

1. **Supabase Authentication**: Integrated user registration and login managed via Supabase Auth.
2. **Automatic Profile Syncing**: A database trigger automatically syncs new auth users into a public `profiles` table with personalized avatar placeholders.
3. **Dashboard & Balances**: Displays live balances ("You owe", "You are owed", "Net balance") compiled dynamically.
4. **Group Management**:
   - Create groups (e.g., apartments, trips) with custom titles/descriptions.
   - Add/invite group members by email. Pending users are linked automatically upon registration.
   - See group-specific total spending and each member's individual standing.
5. **Friend Relationships**:
   - Add friends by email.
   - View direct transactions and settle up balances.
6. **Robust Expense Sharing**:
   - Add expenses with custom titles, amounts, and dates.
   - Pick category filters with tailored icons (Food, Rent, Travel, Utilities, Entertainment, Other).
   - Equal split calculator with custom participant checkboxes.
7. **Settlements Engine**: Record cash or online payments to settle outstanding debts inside groups or directly between friends.
8. **Activity Timeline Log**: A chronological feed of all actions (expenses created, settlements, groups) in the network.
9. **Progressive Web App (PWA)**:
   - Installable on iOS (via Safari "Add to Home Screen") and Android/Chrome (via the in-app "Install" button).
   - Custom Service Worker (`sw.js`) handles asset caching for offline-first visual stability.

---

## 📁 Project Structure

- `supabase_migration.sql`: The database schema file containing tables, triggers, and Row Level Security (RLS) policies.
- `src/supabaseClient.js`: Configures the connection to your Supabase cloud database.
- `src/App.jsx`: Main React application file containing state calculations, dashboard screens, and modal forms.
- `src/index.css`: Elegant dark-mode design system with tailored HSL colors, responsive layouts, and slide-up modal sheets.
- `public/manifest.json` & `public/sw.js`: PWA configuration files to enable device installation and caching.
- `vercel.json`: Setup rules to allow routing on Vercel without 404 page-refresh errors.

---

## 🛠️ Step 1: Supabase Database Setup

1. Go to [Supabase](https://supabase.com) and create a new project.
2. Navigate to the **SQL Editor** in the left menu.
3. Click **New Query**, copy the entire contents of [supabase_migration.sql](file:///D:/Devsops/SplitExp/supabase_migration.sql), and paste it into the editor.
4. Click **Run** to execute the migration. This creates:
   - All necessary tables (`profiles`, `groups`, `group_members`, `friendships`, `expenses`, `expense_splits`, `settlements`).
   - Helper functions and Row Level Security (RLS) policies to protect data (users can only access rows relating to them, their friends, or their groups).
   - The PostgreSQL trigger (`on_auth_user_created`) that automatically registers users in the profiles table when they are created in Supabase Auth.

---

## 💻 Step 2: Local Installation & Configuration

1. In your local project directory, create a `.env` file from the template:
   ```bash
   cp .env.example .env
   ```
2. Retrieve your credentials from Supabase:
   - Go to **Project Settings** -> **API**.
   - Copy the **Project API URL** and paste it as `VITE_SUPABASE_URL`.
   - Copy the **anon / public** API Key and paste it as `VITE_SUPABASE_ANON_KEY`.
3. Install dependencies and start the local development server:
   ```bash
   npm install
   npm run dev
   ```
4. Open your browser and go to `http://localhost:5173` (or the URL printed in your terminal).

---

## 📱 Step 3: Installing the App on Smartphones (PWA)

### Android & Chrome (Desktop)
When accessing the site via a compatible browser, you will see a prominent **Install** button next to your user avatar in the header. Tap it to add SplitExp directly to your home screen.

### iOS & Safari (iPhone/iPad)
1. Open the deployed application URL in Safari.
2. Tap the **Share** button (box with an up arrow at the bottom of the screen).
3. Scroll down and tap **Add to Home Screen**.
4. Confirm the name and tap **Add**.

---

## 🚀 Step 4: Deploying to Vercel

Vercel is the recommended hosting provider for this Vite application. Follow these instructions:

### Method A: Vercel CLI
1. Open your terminal in the project root.
2. Run:
   ```bash
   npx vercel
   ```
3. Follow the interactive prompts to log in, link the project, and deploy.
4. Add the environment variables:
   ```bash
   npx vercel env add VITE_SUPABASE_URL
   npx vercel env add VITE_SUPABASE_ANON_KEY
   ```
5. Deploy to production:
   ```bash
   npx vercel --prod
   ```

### Method B: Git Integration (Recommended)
1. Initialize a Git repository and commit the code:
   ```bash
   git init
   git add .
   git commit -m "Initial commit of SplitExp clone"
   ```
2. Push the codebase to a Git host like GitHub, GitLab, or Bitbucket.
3. Log in to [Vercel](https://vercel.com).
4. Click **Add New** -> **Project** and select your repository.
5. In the **Environment Variables** section, add:
   - `VITE_SUPABASE_URL` = (Your Supabase project URL)
   - `VITE_SUPABASE_ANON_KEY` = (Your Supabase anon public key)
6. Click **Deploy**. Vercel will build the project and output a production URL.
