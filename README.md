# 🤖 SYNTHETIC USERS ENGINE

Backend that simulates **AI-powered synthetic users** to navigate web applications in a more realistic way.

Instead of relying only on rigid tests, this project creates user profiles, navigates real pages with an automated browser, makes dynamic decisions with LLMs, executes actions on the interface, and stores complete evidence of each execution.

In short: it aims to make testing **closer to human behavior**, more useful for detecting friction, and more valuable for QA, product, and UX.

---

## 🚀 What it does

The system allows you to:

- create simulations with different user profiles
- navigate real web applications with **Playwright**
- use **LLMs** to decide the next step based on what is visible on screen
- execute actions such as clicks, typing, and navigation
- store steps, UI snapshots, and screenshots for each execution
- run simulations asynchronously with **BullMQ + Redis**
- generate a replay of the run with visual and structured context

---

## ✨ Technical differentiators

- combines **real automation + AI-driven decisions**
- is not limited to rigid scripts or fixed tests
- keeps complete evidence of the flow:
  - steps
  - snapshots
  - screenshots
  - final summary
- supports asynchronous execution with a queue and worker
- is designed for **QA, product, UX, and friction exploration** use cases

---

## 🛠️ Technologies

- **Node.js**
- **TypeScript**
- **Fastify**
- **Playwright**
- **OpenAI API**
- **PostgreSQL**
- **Prisma**
- **Redis**
- **BullMQ**

---

## 📦 How to install it

### 1. Clone the repository

```bash
git clone https://github.com/AwZatarra/synthetic-users-engine.git
cd synthetic-users-engine
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create your `.env` file based on `.env.example`.

Main variables:

```env
NODE_ENV=development
PORT=3025
HOST=0.0.0.0

OPENAI_API_KEY=
OPENAI_MODEL=gpt-4.1-mini

DATABASE_URL=postgresql://postgres:postgres@localhost:5432/synthetic_users_engine

REDIS_HOST=localhost
REDIS_PORT=6379
RUN_QUEUE_NAME=synthetic-user-runs

SCREENSHOTS_DIR=artifacts/screenshots

DEFAULT_HEADLESS=true
DEFAULT_MAX_STEPS=12
DEFAULT_TIMEOUT_MS=15000
```

### 4. Generate Prisma client and migrations

```bash
npm run prisma:generate
npm run prisma:migrate -- --name init
```

### 5. Install Chromium for Playwright

```bash
npm run playwright:install
```

---

## ▶️ How to run it

### 1. Start PostgreSQL and Redis

If you use Docker:

```bash
docker compose up -d postgres redis
```

### 2. Start the API

```bash
npm run dev
```

### 3. Start the worker

In another terminal:

```bash
npm run worker:runs
```

---

## ✅ How to test it quickly

### 1. Create a simulation

```bash
curl -X POST http://localhost:3025/api/v1/simulations \
  -H "Content-Type: application/json" \
  -d '{
    "name": "novice-user-run",
    "targetUrl": "https://example.com",
    "objective": "Explore the page and detect friction or blockers",
    "maxSteps": 8,
    "profile": {
      "id": "profile-1",
      "label": "Curious novice user",
      "persona": "User with little digital experience, curious but uncertain",
      "experienceLevel": "novice",
      "behaviorStyle": "curious",
      "patienceScore": 0.6,
      "errorProneness": 0.4,
      "prefersExploration": true
    }
  }'
```

### 2. Create a run

```bash
curl -X POST http://localhost:3025/api/v1/runs \
  -H "Content-Type: application/json" \
  -d '{
    "simulationId": "SIMULATION_ID"
  }'
```

### 3. Enqueue the run

```bash
curl -X POST http://localhost:3025/api/v1/runs/RUN_ID/enqueue
```

### 4. Check the job

```bash
curl http://localhost:3025/api/v1/runs/RUN_ID/job
```

### 5. View the run replay

```bash
curl http://localhost:3025/api/v1/runs/RUN_ID/replay
```

---

## 📌 Current status

Implemented and validated in the project:

- persisted simulations
- persisted runs
- persisted steps
- persisted summary
- persisted issues
- persisted snapshots
- persisted screenshots
- real navigation with Playwright
- LLM-based decisions
- real action execution
- auto-run
- asynchronous queue with BullMQ + Redis
- logical and visual replay per run

---

## 💡 Project value

Synthetic Users Engine demonstrates real experience in:

- backend engineering
- intelligent automation
- LLM agents
- more realistic testing
- architecture with queues and workers
- execution persistence and traceability
- friction and user behavior analysis

It is not just an automation script.
It is a realistic foundation for simulating **users with dynamic behavior**, capturing evidence, and turning that execution into useful information for product and QA.

---

## 👨‍💻 Author

**Pool Rivera Molina**

- GitHub: [poolriveramolina](https://github.com/AwZatarra)
- LinkedIn: [Pool Rivera Molina](https://www.linkedin.com/in/pool-rivera-molina/)
