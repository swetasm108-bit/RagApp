
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const API_URL = "http://localhost:5000";

interface Document {
  id: number;
  original_filename: string;
  status: string;
  created_at: string;
}

interface Citation {
  reference: number;
  chunkId: number;
  documentId: number;
  relevanceScore: number;
  text: string;
}

interface Message {
  id?: number;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
}

interface Conversation {
  id: number;
  document_id: number;
  title: string;
  original_filename: string;
  created_at: string;
  updated_at: string;
}

export default function ChatPage() {
  const router = useRouter();

  const [documents, setDocuments] = useState<Document[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);

  const [selectedDocument, setSelectedDocument] = useState("");
  const [conversationId, setConversationId] = useState<number | null>(null);

  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);

  const [loading, setLoading] = useState(false);
  const [loadingDocuments, setLoadingDocuments] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [error, setError] = useState("");

  // Load documents and previous conversations
  useEffect(() => {
    async function loadInitialData() {
      const token = sessionStorage.getItem("token");

      if (!token) {
        router.push("/login");
        return;
      }

      try {
        const [documentResponse, historyResponse] = await Promise.all([
          fetch(`${API_URL}/api/documents`, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }),
          fetch(`${API_URL}/api/chat/conversations`, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }),
        ]);

        const documentData = await documentResponse.json();
        const historyData = await historyResponse.json();

        if (!documentResponse.ok) {
          throw new Error(
            documentData.message || "Unable to load documents."
          );
        }

        if (!historyResponse.ok) {
          throw new Error(
            historyData.message || "Unable to load chat history."
          );
        }

        setDocuments(documentData.documents || []);
        setConversations(historyData.conversations || []);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Something went wrong."
        );
      } finally {
        setLoadingDocuments(false);
        setLoadingHistory(false);
      }
    }

    loadInitialData();
  }, [router]);

  // Refresh the conversation sidebar
  async function loadConversations() {
    const token = sessionStorage.getItem("token");

    if (!token) {
      router.push("/login");
      return;
    }

    const response = await fetch(
      `${API_URL}/api/chat/conversations`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to refresh chat history.");
    }

    setConversations(data.conversations || []);
  }

  // Start a new conversation
  function startNewChat() {
    setConversationId(null);
    setMessages([]);
    setQuestion("");
    setError("");
  }

  // Open an existing conversation
  async function openConversation(conversation: Conversation) {
    if (loading) return;

    const token = sessionStorage.getItem("token");

    if (!token) {
      router.push("/login");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/api/chat/conversations/${conversation.id}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to open conversation.");
      }

      setConversationId(data.conversation.id);
      setSelectedDocument(String(data.conversation.documentId));
      setMessages(data.messages || []);
      setQuestion("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to open conversation."
      );
    } finally {
      setLoading(false);
    }
  }

  // Delete an existing conversation
  async function handleDeleteConversation(id: number) {
    if (loading) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this conversation?"
    );

    if (!confirmed) return;

    const token = sessionStorage.getItem("token");

    if (!token) {
      router.push("/login");
      return;
    }

    try {
      const response = await fetch(
        `${API_URL}/api/chat/conversations/${id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete conversation.");
      }

      setConversations((previous) =>
        previous.filter((conversation) => conversation.id !== id)
      );

      if (conversationId === id) {
        startNewChat();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete conversation."
      );
    }
  }

  // Select a different document
  function handleDocumentChange(value: string) {
    setSelectedDocument(value);
    setConversationId(null);
    setMessages([]);
    setQuestion("");
    setError("");
  }

  // Ask a question
  async function handleChat(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!question.trim() || !selectedDocument || loading) {
      return;
    }

    const token = sessionStorage.getItem("token");

    if (!token) {
      router.push("/login");
      return;
    }

    const currentQuestion = question.trim();

    setQuestion("");
    setError("");

    setMessages((previous) => [
      ...previous,
      { role: "user", content: currentQuestion },
    ]);

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          documentId: Number(selectedDocument),
          question: currentQuestion,
          conversationId: conversationId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to generate an answer.");
      }

      setConversationId(data.conversationId);

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: data.answer,
          citations: data.citations || [],
        },
      ]);

      // Update the sidebar after saving the conversation
      await loadConversations();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  const processedDocuments = documents.filter(
    (doc) => doc.status === "processed"
  );

  return (
    <main className="min-h-screen bg-slate-100 md:flex">

      {/* Chat History Sidebar */}
      <aside className="w-full border-b border-slate-200 bg-white p-4 md:min-h-screen md:w-80 md:border-b-0 md:border-r">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900">
            RagApp
          </h2>

          <button
            onClick={() => router.push("/dashboard")}
            className="text-sm text-slate-500 hover:text-blue-600"
          >
            Dashboard
          </button>
        </div>

        <button
          onClick={startNewChat}
          className="mb-5 w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
        >
          + New Chat
        </button>

        <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">
          Chat History
        </h3>

        {loadingHistory ? (
          <p className="text-sm text-slate-500">
            Loading chat history...
          </p>
        ) : conversations.length === 0 ? (
          <p className="text-sm text-slate-500">
            No previous conversations yet.
          </p>
        ) : (
          <div className="max-h-[300px] space-y-2 overflow-y-auto md:max-h-[calc(100vh-200px)]">
            {conversations.map((conversation) => (
              <div
                key={conversation.id}
                className={`flex items-center gap-2 rounded-lg border p-3 ${
                  conversationId === conversation.id
                    ? "border-blue-300 bg-blue-50"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <button
                  onClick={() => openConversation(conversation)}
                  disabled={loading}
                  className="min-w-0 flex-1 text-left disabled:opacity-50"
                >
                  <p className="truncate text-sm font-semibold text-slate-800">
                    {conversation.title}
                  </p>

                  <p className="mt-1 truncate text-xs text-slate-500">
                    {conversation.original_filename}
                  </p>
                </button>

                <button
                  onClick={() =>
                    handleDeleteConversation(conversation.id)
                  }
                  disabled={loading}
                  title="Delete conversation"
                  className="rounded-md px-2 py-1 text-sm text-red-500 hover:bg-red-50 disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </aside>

      {/* Main Chat Area */}
      <section className="min-w-0 flex-1 p-4 md:p-8">
        <div className="mx-auto max-w-5xl">

          <header className="mb-6">
            <h1 className="text-2xl font-bold text-slate-900">
              Chat with your documents
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Ask questions and get answers with supporting citations.
            </p>
          </header>

          {/* Document Selection */}
          <div className="mb-5 rounded-xl border border-slate-200 bg-white p-5">
            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Select a document
            </label>

            {loadingDocuments ? (
              <p className="text-sm text-slate-500">
                Loading your documents...
              </p>
            ) : processedDocuments.length === 0 ? (
              <div className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
                You haven't uploaded any processed documents yet.

                <button
                  onClick={() => router.push("/dashboard")}
                  className="ml-2 font-semibold underline"
                >
                  Upload a document
                </button>
              </div>
            ) : (
              <select
                value={selectedDocument}
                onChange={(e) => handleDocumentChange(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-800 outline-none focus:border-blue-500"
              >
                <option value="">Choose a document</option>

                {processedDocuments.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.original_filename}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Conversation Messages */}
          <div className="flex min-h-[400px] flex-col gap-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:min-h-[500px]">

            {messages.length === 0 && (
              <div className="flex flex-1 flex-col items-center justify-center text-center">
                <div className="mb-4 rounded-full bg-blue-100 p-5 text-3xl">
                  💬
                </div>

                <h2 className="text-xl font-semibold text-slate-800">
                  Ask questions about your documents
                </h2>

                <p className="mt-2 max-w-md text-sm text-slate-500">
                  Select an uploaded document and ask a question.
                  Your AI assistant will find relevant information
                  and provide supporting passages.
                </p>
              </div>
            )}

            {messages.map((message, index) => (
              <div
                key={message.id ?? index}
                className={`flex ${
                  message.role === "user"
                    ? "justify-end"
                    : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl p-4 md:max-w-[80%] ${
                    message.role === "user"
                      ? "bg-blue-600 text-white"
                      : "border border-slate-200 bg-slate-50 text-slate-800"
                  }`}
                >
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide opacity-70">
                    {message.role === "user" ? "You" : "RagApp AI"}
                  </p>

                  <p className="whitespace-pre-wrap text-sm leading-7">
                    {message.content}
                  </p>

                  {message.citations && message.citations.length > 0 && (
                    <div className="mt-4 border-t border-slate-200 pt-3">
                      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600">
                        Supporting passages
                      </p>

                      {message.citations.map((citation) => (
                        <div
                          key={citation.chunkId}
                          className="mb-2 rounded-lg border border-slate-200 bg-white p-3"
                        >
                          <p className="mb-1 text-xs font-semibold text-blue-700">
                            Reference [{citation.reference}]
                          </p>

                          <p className="text-xs leading-6 text-slate-600">
                            {citation.text}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="text-sm text-slate-500">
                RagApp AI is reading your document and preparing an answer...
              </div>
            )}

            {error && (
              <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {error}
              </div>
            )}
          </div>

          {/* Question Input */}
          <div className="mt-4 rounded-xl border border-slate-200 bg-white p-5">
            <form onSubmit={handleChat} className="flex gap-3">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask something about your document..."
                disabled={!selectedDocument || loading}
                className="min-w-0 flex-1 rounded-lg border border-slate-300 p-3 text-sm text-slate-800 outline-none focus:border-blue-500 disabled:bg-slate-100"
              />

              <button
                type="submit"
                disabled={
                  !selectedDocument ||
                  !question.trim() ||
                  loading
                }
                className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-400"
              >
                {loading ? "Thinking..." : "Ask"}
              </button>
            </form>

            <p className="mt-3 text-xs text-slate-400">
              AI answers are based on retrieved document passages.
              Always verify important information against the source.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
