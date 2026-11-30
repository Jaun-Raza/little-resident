# Little Resident — Node.js Memory Backend

A first backend for the ESP32 Little Resident. It stores the permanent owner, guest profiles, memories, and interaction history. The React dashboard and AI conversation layer will be added later.

## Requirements

- Node.js 18+
- MongoDB running locally or a MongoDB connection URI
- npm

## Setup

```bash
npm install
```

Copy `.env.example` to `.env`, then configure:

- `MONGODB_URI`
- `OWNER_API_KEY` — use a long, private random value (at least 24 characters)
- `OWNER_NAME` — your preferred owner display name
- `OWNER_ID` — permanent owner identifier

Start MongoDB, then run:

```bash
npm run dev
```

The API starts at `http://localhost:3000`.

Do not commit `.env` or share your owner API key. This initial version is intended for local development; do not expose it directly to the public internet. For a deployed dashboard, add individual user authentication and HTTPS before allowing guests to connect.

## Authentication

All `/api/*` endpoints except `/api/health` require this header:

```http
x-owner-key: YOUR_OWNER_API_KEY
```

This is a temporary owner-only development gate. Guests do not authenticate directly yet; the owner creates guest profiles. Later, dashboard accounts will securely identify each guest.

## Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | API and database health |
| GET | `/api/resident/status` | Resident summary and counts |
| GET | `/api/people` | List owner and guests |
| POST | `/api/people/guests` | Create a guest |
| GET | `/api/people/:personId` | Get a person's profile |
| PATCH | `/api/people/:personId` | Update display name or notes |
| GET | `/api/people/:personId/memories` | List a person's memories |
| POST | `/api/memories` | Save a memory |
| DELETE | `/api/memories/:memoryId` | Delete a memory |
| POST | `/api/interactions` | Record an interaction |
| GET | `/api/interactions` | List recent events |

## Example requests

Use `curl`, Postman, or another API client. Replace the key with the value from `.env`.

### Health check (no key required)

```bash
curl http://localhost:3000/api/health
```

### List people

```bash
curl http://localhost:3000/api/people \
  -H "x-owner-key: YOUR_OWNER_API_KEY"
```

### Add a guest

```bash
curl -X POST http://localhost:3000/api/people/guests \
  -H "Content-Type: application/json" \
  -H "x-owner-key: YOUR_OWNER_API_KEY" \
  -d "{\"externalId\":\"guest_001\",\"displayName\":\"Ahmed\"}"
```

### Save a memory for a guest

Use the MongoDB `_id` returned when creating the guest as `personId`.

```bash
curl -X POST http://localhost:3000/api/memories \
  -H "Content-Type: application/json" \
  -H "x-owner-key: YOUR_OWNER_API_KEY" \
  -d "{\"personId\":\"PERSON_MONGODB_ID\",\"type\":\"preference\",\"content\":\"Enjoys Minecraft\",\"source\":\"manual\",\"confidence\":1,\"importance\":3}"
```

### Record an interaction

```bash
curl -X POST http://localhost:3000/api/interactions \
  -H "Content-Type: application/json" \
  -H "x-owner-key: YOUR_OWNER_API_KEY" \
  -d "{\"personId\":\"PERSON_MONGODB_ID\",\"description\":\"Talked about Minecraft\"}"
```

## Data model

- **Person:** one permanent owner and any number of guests. `externalId` is unique.
- **Memory:** fact, preference, experience, or note attached to a person.
- **Event:** introduction, interaction, system event, or milestone.

Memories are deliberately stored per person. This prevents a guest's preferences from being confused with the owner's memories.

## Current limitations

- No AI or automatic extraction of memories yet.
- No guest login or public guest access yet.
- No ESP32 connection yet.
- The owner API key is a local-development authentication mechanism, not a substitute for production user accounts.
- Do not store passwords, private credentials, or sensitive personal information as memories.
