# 🤖 SYNTHETIC USERS ENGINE

Backend que simula **usuarios sintéticos impulsados por IA** para recorrer aplicaciones web de forma más realista.

En lugar de depender solo de tests rígidos, este proyecto crea perfiles de usuario, navega páginas reales con navegador automatizado, toma decisiones dinámicas con LLMs, ejecuta acciones sobre la interfaz y guarda evidencia completa de cada ejecución.

En pocas palabras: busca que el testing sea **más cercano al comportamiento humano**, más útil para detectar fricción y más valioso para QA, producto y UX.

---

## 🚀 Qué hace

El sistema permite:

- crear simulaciones con distintos perfiles de usuario
- navegar aplicaciones web reales con **Playwright**
- usar **LLMs** para decidir el siguiente paso según lo que ve en pantalla
- ejecutar acciones como clics, escritura y navegación
- guardar pasos, snapshots de UI y screenshots por ejecución
- correr simulaciones de forma asíncrona con **BullMQ + Redis**
- generar replay del run con contexto visual y estructurado

---

## ✨ Diferencial técnico

- combina **automatización real + decisiones con IA**
- no se limita a scripts rígidos o tests fijos
- deja evidencia completa del flujo:
  - steps
  - snapshots
  - screenshots
  - summary final
- soporta ejecución asíncrona con cola y worker
- está pensado para casos de **QA, producto, UX y exploración de fricción**

---

## 🛠️ Tecnologías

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

## 📦 Cómo instalarlo

### 1. Clonar el repositorio

```bash
git clone https://github.com/AwZatarra/synthetic-users-engine.git
cd synthetic-users-engine
```

### 2. Instalar dependencias

```bash
npm install
```

### 3. Configurar variables de entorno

Crea tu archivo `.env` tomando como base `.env.example`.

Variables principales:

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

### 4. Generar cliente Prisma y migraciones

```bash
npm run prisma:generate
npm run prisma:migrate -- --name init
```

### 5. Instalar Chromium para Playwright

```bash
npm run playwright:install
```

---

## ▶️ Cómo arrancarlo

### 1. Levantar PostgreSQL y Redis

Si usas Docker:

```bash
docker compose up -d postgres redis
```

### 2. Levantar la API

```bash
npm run dev
```

### 3. Levantar el worker

En otra terminal:

```bash
npm run worker:runs
```

---

## ✅ Cómo probarlo rápido

### 1. Crear una simulación

```bash
curl -X POST http://localhost:3025/api/v1/simulations \
  -H "Content-Type: application/json" \
  -d '{
    "name": "novice-user-run",
    "targetUrl": "https://example.com",
    "objective": "Explorar la página y detectar fricción o bloqueos",
    "maxSteps": 8,
    "profile": {
      "id": "profile-1",
      "label": "Usuario novato curioso",
      "persona": "Usuario con poca experiencia digital, curioso pero inseguro",
      "experienceLevel": "novice",
      "behaviorStyle": "curious",
      "patienceScore": 0.6,
      "errorProneness": 0.4,
      "prefersExploration": true
    }
  }'
```

### 2. Crear un run

```bash
curl -X POST http://localhost:3025/api/v1/runs \
  -H "Content-Type: application/json" \
  -d '{
    "simulationId": "SIMULATION_ID"
  }'
```

### 3. Encolar el run

```bash
curl -X POST http://localhost:3025/api/v1/runs/RUN_ID/enqueue
```

### 4. Consultar el job

```bash
curl http://localhost:3025/api/v1/runs/RUN_ID/job
```

### 5. Ver replay del run

```bash
curl http://localhost:3025/api/v1/runs/RUN_ID/replay
```

---

## 📌 Estado actual

Implementado y validado en el proyecto:

- simulaciones persistidas
- runs persistidos
- steps persistidos
- summary persistido
- issues persistidos
- snapshots persistidos
- screenshots persistidos
- navegación real con Playwright
- decisiones con LLM
- ejecución real de acciones
- auto-run
- cola asíncrona con BullMQ + Redis
- replay lógico y visual por run

---

## 💡 Valor del proyecto

Synthetic Users Engine demuestra experiencia real en:

- backend engineering
- automatización inteligente
- agentes con LLM
- testing más realista
- arquitectura con colas y workers
- persistencia y trazabilidad de ejecuciones
- análisis de fricción y comportamiento de usuario

No es solo un script de automatización.
Es una base realista para simular **usuarios con comportamiento dinámico**, capturar evidencia y convertir esa ejecución en información útil para producto y QA.

---

## 👨‍💻 Autor

**Pool Rivera Molina**

- GitHub: [poolriveramolina](https://github.com/AwZatarra)
- LinkedIn: [Pool Rivera Molina](https://www.linkedin.com/in/pool-rivera-molina/)
