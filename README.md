# Code Mentor AI — DSA & Coding Instructor

An interactive AI-powered Data Structures, Algorithms, and coding assistant built with **Node.js**, **Express.js**, and the **Google Gemini API**.

## Features
- Secure backend proxy (`/api/ask`) keeping the `GEMINI_API_KEY` out of frontend JavaScript
- Domain-focused system instruction for DSA concepts, time/space complexity, and code examples
- Safe markdown and fenced code-block rendering (preserves generics like `vector<int>` and `List<Node>`)
- Clickable Popular Topics, Core DSA Study Topics, Copy Response button, Dark/Light theme toggle, and `localStorage` question history

## Tech Stack
- **Backend:** Node.js, Express.js, dotenv
- **Frontend:** HTML5, CSS3, Vanilla JavaScript
- **AI Model:** Google Gemini API (`gemini-2.5-flash`)

## Local Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a `.env` file based on `.env.example`:
   ```env
   GEMINI_API_KEY=your_actual_gemini_api_key
   PORT=3000
   ```
3. Start the server:
   ```bash
   npm start
   ```
4. Open `http://localhost:3000` in your browser.
