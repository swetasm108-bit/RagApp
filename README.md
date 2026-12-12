# RAGApp – AI-Powered Document Question Answering System

RAGApp is a full-stack Retrieval-Augmented Generation (RAG) application that allows users to upload documents and interact with their content through an AI-powered chat interface.

The application uses locally hosted Large Language Models (LLMs) through Ollama to generate context-aware answers based on uploaded documents. It combines document processing, semantic search, embeddings, and LLM-based response generation to provide relevant answers with source citations.

## Features

### User Authentication
- User registration and login.
- Password hashing for secure authentication.
- JWT-based authentication.
- User-specific document and chat management.

### Document Management
- Upload PDF and DOCX documents.
- Extract text from uploaded documents.
- Preview extracted document content.
- View uploaded documents.
- Delete documents.
- Prevent repeated uploads of the same document.

### Retrieval-Augmented Generation (RAG)
- Split extracted document content into smaller chunks.
- Generate embeddings using Ollama.
- Store document chunks and embeddings in MySQL.
- Retrieve relevant chunks using cosine similarity.
- Generate answers using a locally hosted LLM.
- Provide source citations based on retrieved document content.
- Handle questions when relevant information is not available in the uploaded documents.

### AI Chat
- Ask questions about uploaded documents.
- Receive context-aware AI-generated responses.
- Maintain persistent chat history.
- Access previous conversations after refreshing the application.

### Data Isolation
- Users can access only their own documents.
- Chat history is associated with the respective user.
- Document access is protected through authenticated backend APIs.

## Tech Stack

| Component | Technology |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| Backend | Node.js, Express.js |
| Language | TypeScript |
| Database | MySQL |
| AI Runtime | Ollama |
| Chat Model | Qwen 2.5 3B |
| Embedding Model | Nomic Embed Text |
| Authentication | JWT, bcrypt |
| Document Processing | pdf-parse, Mammoth |
| API Communication | REST APIs |

## Project Structure

```text
RagApp/
│
├── Backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   └── services/
│   ├── public/
│   ├── package.json
│   ├── package-lock.json
│   └── tsconfig.json
│
├── frontend/
│   ├── app/
│   ├── public/
│   ├── package.json
│   ├── package-lock.json
│   └── tsconfig.json
│
└── README.md
```

## Prerequisites

Make sure you have installed:

- Node.js and npm
- MySQL Server and MySQL Workbench
- Ollama

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/swetasm108-bit/RagApp.git
cd RagApp
```

### 2. Set Up the Backend

Navigate to the backend directory:

```bash
cd Backend
```

Install dependencies:

```bash
npm install
```

Configure the backend environment variables in a `.env` file.

Add your MySQL database credentials, JWT secret, server configuration, and Ollama connection settings according to the backend configuration.

Create the required MySQL database and tables using the project's database schema.

### 3. Set Up Ollama

Install and start Ollama.

Download the required models:

```bash
ollama pull qwen2.5:3b
ollama pull nomic-embed-text
```

Make sure the Ollama service is running and accessible to the backend.

### 4. Start the Backend Server

```bash
npm run dev
```

### 5. Set Up the Frontend

Open a new terminal and navigate to the frontend directory:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Configure the frontend environment variables in `.env.local` according to the frontend API configuration.

Start the frontend:

```bash
npm run dev
```

Open the application in your browser:

```text
http://localhost:3000
```

## How It Works

The application follows a Retrieval-Augmented Generation workflow.

1. **Document Upload:** The user uploads a PDF or DOCX document.
2. **Text Extraction:** The backend extracts readable text from the uploaded document.
3. **Text Chunking:** The extracted content is divided into smaller chunks.
4. **Embedding Generation:** Ollama generates vector embeddings using Nomic Embed Text.
5. **Storage:** Document chunks and their embeddings are stored in MySQL.
6. **Question Processing:** The user submits a question through the chat interface.
7. **Semantic Retrieval:** The question is converted into an embedding, and cosine similarity is used to find relevant document chunks.
8. **Answer Generation:** Relevant context is passed to Qwen 2.5 3B to generate an answer.
9. **Response:** The generated answer and source citations are returned to the user.
10. **Chat Persistence:** Conversations are saved and can be accessed later.

## Key Implementation Details

- Implemented authentication and user-specific authorization.
- Built REST APIs for document upload, retrieval, deletion, and chat.
- Implemented document text extraction and chunking.
- Integrated local LLM and embedding models through Ollama.
- Implemented cosine similarity-based semantic retrieval.
- Added source-grounded answer generation.
- Persisted chat history using MySQL.
- Implemented user-level document and conversation isolation.

## Future Improvements

- Support for additional document formats.
- Improved retrieval and ranking strategies.
- Streaming AI responses.
- More advanced document management.
- Deployment with production-ready infrastructure.

## Author

**Sweta Mishra**

GitHub: [swetasm108-bit](https://github.com/swetasm108-bit)

Project Repository: [RAGApp](https://github.com/swetasm108-bit/RagApp)

---

*Built as a full-stack AI application demonstrating practical implementation of Retrieval-Augmented Generation, document processing, semantic search, authentication, and LLM integration.*
