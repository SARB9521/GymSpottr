# 🏋️ GymSpottr

Full-stack gym management and live floor occupancy web application.

**🚀 Live Demo:** https://sarb-gymspottr.vercel.app  
**⚙️ API:** https://sarb-gymspottr-api.onrender.com

> *Note: The backend runs on Render's free tier, so the first request after inactivity may take ~30–50 seconds to wake up.*

## 💪 Features

### 🧍 Member Portal
- **📊 Live Floor Occupancy** — Real-time headcount and peak-hour traffic charts before heading to the gym
- **📱 Digital Pass & Check-In** — QR check-in support with active membership status
- **🔥 6-Day Streak Tracking** — Training consistency calendar and progress tracking
- **🤖 AI Fitness Coach** — Built-in assistant powered by the Google Gemini API

### 🛡️ Gym Owner Portal
- **🏢 Workspace Management** — Gym setup, capacity, address, and operating timings
- **⏱️ Live Floor Monitoring** — Real-time occupancy gauge and automatic end-of-day crowd reset
- **📈 Peak-Hour Analytics** — Traffic trends to monitor busy and off-peak slots
- **👥 Member & Access Management** — Role-based owner authentication separate from member accounts

## 🛠️ Tech Stack
- **Frontend:** React, Vite *(deployed on Vercel)*
- **Backend:** Node.js, Express, Prisma *(deployed on Render)*
- **Database:** PostgreSQL *(Supabase)*
- **AI:** Google Gemini API

## 💻 Local Setup

### 1. Backend (`server/`)
```bash
cd server
npm install
npx prisma generate
npm run dev
