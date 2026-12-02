# algo/desk — DSA & Coding Scratchpad

A tactile split-workbench AI study tool for Data Structures, Algorithms, and software engineering concepts powered by **Node.js**, **Express.js**, and the **Google Gemini API**.

## Features
- **Secure Backend Proxy (`/api/ask`):** Keeps `GEMINI_API_KEY` server-side via environment variables (`.env`), never exposed in browser code.
- **Language & Format Controls:** Switch output language (`Auto`, `Java`, `C++`, `Python`, `JavaScript`) and format (`Full Notes`, `Dry Run`, `Quick Ref`).
- **Tactile Split Workbench:** Question composer + starter problems on the left, scrollable notebook output with dark terminal code cards and per-block copy buttons on the right.
- **Paper / Ink Theme Toggle & Local Archive:** Switch between warm drafting paper and dark ink mode; every session is saved automatically in `localStorage`.

## Tech Stack
- **Backend:** Node.js, Express.js, dotenv
- **Frontend:** HTML5, CSS3 (Graph-paper split grid), Vanilla JavaScript
- **AI Model:** Google Gemini API (`gemini-2.5-flash`)

## Local Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a `.env` file from `.env.example`:
   ```env
   GEMINI_API_KEY=your_actual_gemini_api_key
   PORT=3000
   ```
3. Start the server:
   ```bash
   npm start
   ```
4. Open `http://localhost:3000` in your browser.
