# SigmaGPT Chat Application

SigmaGPT is a full-stack AI chat application. The frontend is a React interface served by Vite. The Express backend sends prompts to Google Gemini and stores chat threads in MongoDB.

> **Important:** SigmaGPT is a learning project and is not an official OpenAI or ChatGPT product. It uses Google's Gemini model. Like other generative AI systems, it can produce inaccurate or misleading answers; verify important information.

## Contents

- [Features](#features)
- [Technology stack](#technology-stack)
- [Project structure](#project-structure)
- [Requirements and configuration](#requirements-and-configuration)
- [Run locally](#run-locally)
- [How the application works](#how-the-application-works)
- [Gemini integration](#gemini-integration)
- [How chat data is displayed](#how-chat-data-is-displayed)
- [API reference](#api-reference)
- [Reliability, accuracy, and current limitations](#reliability-accuracy-and-current-limitations)
- [Troubleshooting](#troubleshooting)

## Features

- Start a fresh conversation and select a saved conversation from the sidebar.
- Send a prompt to Gemini and render its response as Markdown, including highlighted code.
- Save conversations in MongoDB and retrieve them after a page reload.
- Delete a conversation from the sidebar.
- Show a loading indicator while waiting for the chat API.

## Technology stack

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React, Vite, JavaScript/JSX | User interface and in-browser chat state |
| Markdown rendering | `react-markdown`, `rehype-highlight`, `highlight.js` | Format assistant text and highlight code blocks |
| Backend | Node.js, Express | REST API and Gemini requests |
| Database | MongoDB with Mongoose | Persist thread metadata and messages |
| AI model | Google Gemini API | Generate assistant responses |

## Project structure

```text
Backend/
  server.js              Express app, MongoDB startup, health/test route
  routes/chat.js         Chat and thread endpoints
  models/Thread.js       Mongoose thread/message schemas
  utils/gemini.js        Gemini generateContent request
  package.json           Backend scripts and dependencies
Frontend/
  index.html             Vite HTML entry point
  src/App.jsx            Shared React state and page layout
  src/MyContext.jsx      Context used to share chat state
  src/Sidebar.jsx        Thread list, new chat, and delete controls
  src/ChatWindow.jsx     Prompt input and backend request
  src/Chat.jsx           Message rendering and Markdown formatting
  package.json           Frontend scripts and dependencies
README.md                This guide
```

## Requirements and configuration

- Node.js with built-in `fetch` support (Node 18 or newer is recommended).
- npm.
- A MongoDB connection string, either MongoDB Atlas or a local MongoDB instance.
- A Google Gemini API key with access to the model configured in the backend.

Create `Backend/.env` with these entries, replacing the placeholder values locally:

```dotenv
MONGODB_URI=your_mongodb_connection_string
GEMINI_API_KEY=your_gemini_api_key
```

Do not commit `.env`, paste secret values into chat, or expose the Gemini key in frontend code. The key is read by the backend only. The backend currently listens on port `8080`, and frontend requests target `http://localhost:8080`.

## Run locally

Open two terminals from the project root.

**Terminal 1 — backend**

```bash
cd Backend
npm install
npm run dev
```

The backend uses Node's watch mode. For a normal start, use `npm start` instead.

**Terminal 2 — frontend**

```bash
cd Frontend
npm install
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`). Keep both processes running while using the app. If Vite reports that another process already owns port 5173, reuse that running frontend process or stop it before starting another copy; do not start a second Vite server for the same project.

To make and preview a production frontend build, run `npm run build` and then `npm run preview` from `Frontend/`.

## How the application works

```mermaid
sequenceDiagram
    actor User
    participant UI as React frontend
    participant API as Express backend
    participant Gemini as Google Gemini API
    participant DB as MongoDB

    User->>UI: Enter prompt and submit
    UI->>API: POST /api/chat { threadId, message }
    API->>DB: Find existing thread or prepare new thread
    API->>Gemini: generateContent with the message and server-side API key
    Gemini-->>API: Generated text
    API->>DB: Append user and assistant messages; save thread
    API-->>UI: { reply }
    UI->>UI: Add messages to React state and render Markdown
```

1. `App.jsx` initializes a unique thread ID and keeps the prompt, current reply, selected thread, chat history, and thread list in React state. `MyContext.jsx` makes that state available to the sidebar and chat window.
2. Clicking **New chat** clears the current in-memory conversation and assigns a new UUID. This does not create a MongoDB record immediately. The record is created on the first successful message submission.
3. `ChatWindow.jsx` sends the prompt and thread ID as JSON to `POST http://localhost:8080/api/chat`.
4. `routes/chat.js` looks up the thread by ID. If it is new, the first message becomes the thread title; otherwise, it appends the user message to the existing thread.
5. The route calls `utils/gemini.js`, which sends the text to Gemini. If Gemini returns text, the route appends the assistant message, updates the thread timestamp, saves the thread, and responds with `{ "reply": "..." }`.
6. The frontend adds the user and assistant messages to its state and `Chat.jsx` renders them. Assistant content is parsed as Markdown, and code blocks use syntax highlighting.
7. On sidebar load, `GET /api/thread` fetches saved thread titles and IDs. Selecting a thread calls `GET /api/thread/:threadId` to load its messages. Deleting a thread calls `DELETE /api/thread/:threadId`.

## Gemini integration

The active chat integration is in `Backend/utils/gemini.js`. It makes an HTTPS `POST` request to Google's `generateContent` endpoint for the model `gemini-3.5-flash-lite`. The request contains the prompt in `contents[].parts[].text`, and sends `GEMINI_API_KEY` in the `x-goog-api-key` HTTP header. The API key remains on the backend; the browser talks only to the Express API.

The helper parses the JSON response, checks the HTTP status, and extracts the first candidate's first text part. If the provider returns an error or no reply text, it throws an error. The chat route catches the error, logs it, and returns a server error to the frontend.

There is also a separate `POST /api/check` route in `Backend/server.js`. It sends a fixed test prompt using model `gemini-2.5-flash`. Normal user chat requests use the helper and model described above, not this test endpoint. Although Google and OpenAI SDK packages are present in the backend dependencies, the current chat integration uses Node's native `fetch` rather than either SDK.

## How chat data is displayed

A thread has a stable ID, a title, an ordered `messages` array, and creation/update timestamps. Every message has a role (`user` or `assistant`), text content, and timestamp. These fields are defined in `Backend/models/Thread.js`.

The database is the durable source for saved conversations. The sidebar obtains titles from the thread-list API; opening a thread obtains its message array from the thread API. During an active conversation, React state provides an immediate view of the newly received exchange. The backend saves a completed exchange before returning the reply, so a successful response corresponds to messages saved in MongoDB.

**Conversation-context limitation:** The current Gemini helper receives only the latest prompt string. It does not send earlier messages in the thread to the model. Earlier messages are saved and displayed in the UI, but Gemini will not necessarily remember them when answering a follow-up. To support contextual follow-up questions, the backend must send the conversation history (or a deliberate summary) along with the new prompt.

## API reference

All routes below are served by the backend on port `8080`.

| Method and route | Purpose | Successful response |
|---|---|---|
| `POST /api/chat` | Generate a reply and save the user/assistant exchange. Body requires `threadId` and `message`. | `{ "reply": "..." }` |
| `GET /api/thread` | List saved threads, newest updated first. | Array of thread documents |
| `GET /api/thread/:threadId` | Retrieve messages for one thread. | Array of message objects |
| `DELETE /api/thread/:threadId` | Delete one thread. | `{ "success": "Thread deleted successfully" }` |
| `POST /api/test` | Create a test thread. Optional body field: `title`. | Saved thread document (HTTP 201) |
| `POST /api/check` | Send a fixed Gemini test prompt. | `{ "reply": "..." }` |

The chat route returns HTTP 400 when `threadId` or `message` is missing, and HTTP 500 for an unhandled chat-generation or database error. Thread lookup and delete routes return HTTP 404 when the requested thread does not exist.

## Reliability, accuracy, and current limitations

The app follows a common production-style architecture—browser UI, server-side AI call, and persistent database—but that architecture does **not** make generated answers guaranteed correct. Gemini generates likely text based on the prompt; it is not automatically checking every answer against trusted sources. It can hallucinate, misunderstand ambiguity, or use outdated information. Verify important claims independently.

What currently helps data consistency:

- A UUID identifies each conversation, so messages can be associated with the selected thread.
- Mongoose schemas define expected message roles and required fields.
- The backend checks that chat requests include both a thread ID and message.
- The Gemini helper checks provider HTTP status and requires a text response before saving.
- Completed message pairs are saved to MongoDB and can be retrieved when revisiting a thread.

What is **not** currently implemented and should not be assumed:

- Gemini is not given previous thread messages, so it has no implemented conversation memory.
- There is no authentication or per-user authorization. Anyone who can reach the API may be able to list, read, or delete threads; do not expose this backend publicly as-is.
- CORS is open, and the API URL and port are hard-coded for local development.
- MongoDB connection errors are logged, but the server still proceeds to listen. A listening server therefore does not prove that the database is available.
- The browser does not display a polished error state for failed requests and does not consistently inspect HTTP response status codes.
- No retry policy, rate limiting, request timeout, automated backend test suite, or robust prompt-size validation is configured.
- A new user message is persisted only after Gemini succeeds and the complete thread is saved. If Gemini fails, the chat request returns an error and that exchange may not be stored.

## Troubleshooting

### Vite says another process is already running

A Vite process is already using the project's dev-server lock or port 5173. Use the existing server in the browser, or stop the existing Vite process before running `npm run dev` again. Avoid launching a duplicate server against the same project.

### The frontend loads but cannot reach the API

Confirm the backend is running on port 8080 and open the browser developer console/network panel. Check that the backend is reachable at `http://localhost:8080` from the browser.

### MongoDB requests fail

Confirm `Backend/.env` has a valid `MONGODB_URI`, the database network/access rules permit your machine, and the backend startup log reports a successful database connection.

### Gemini requests fail

Confirm `GEMINI_API_KEY` is valid, enabled for the Gemini API, and permitted to use the configured model. Inspect the backend terminal for the provider error. Never put the key in frontend code.
