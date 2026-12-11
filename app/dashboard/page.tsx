
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface Document {
    id: number;
    original_filename: string;
    status: string;
    created_at: string;
}

export default function Dashboard() {
    const router = useRouter();

    const [user, setUser] = useState<{ name: string } | null>(null);
    const [file, setFile] = useState<File | null>(null);
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);
    const [documents, setDocuments] = useState<Document[]>([]);
    const [deletingId, setDeletingId] = useState<number | null>(null);

    async function loadDocuments() {
        const token = sessionStorage.getItem("token");

        if (!token) {
            router.replace("/login");
            return;
        }

        try {
            const response = await fetch(
                "http://localhost:5000/api/documents",
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (response.ok) {
                setDocuments(data.documents || []);
            } else {
                setMessage(data.message || "Unable to load documents.");
            }
        } catch {
            setMessage("Unable to connect to the backend.");
        }
    }

    useEffect(() => {
        const token = sessionStorage.getItem("token");
        const savedUser = sessionStorage.getItem("user");

        if (!token || !savedUser) {
            router.replace("/login");
            return;
        }

        try {
            setUser(JSON.parse(savedUser));
            loadDocuments();
        } catch {
            sessionStorage.clear();
            router.replace("/login");
        }
    }, [router]);

    async function handleUpload(e: React.FormEvent) {
        e.preventDefault();

        if (!file) {
            setMessage("Please select a document first.");
            return;
        }

        const token = sessionStorage.getItem("token");

        if (!token) {
            router.replace("/login");
            return;
        }

        setLoading(true);
        setMessage("");

        const formData = new FormData();
        formData.append("document", file);

        try {
            const response = await fetch(
                "http://localhost:5000/api/documents/upload",
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                    body: formData,
                }
            );

            const data = await response.json();

            if (!response.ok) {
                setMessage(data.message || "Upload failed.");
                return;
            }

            setMessage("Document uploaded successfully!");
            setFile(null);

            const fileInput = document.getElementById(
                "document"
            ) as HTMLInputElement;

            if (fileInput) fileInput.value = "";

            await loadDocuments();

            router.push("/chat");

        } catch {
            setMessage("Cannot connect to backend. Please try again.");
        } finally {
            setLoading(false);
        }
    }

    async function handleDelete(documentId: number) {
        const confirmed = window.confirm(
            "Are you sure you want to delete this document? This will also delete its stored chunks and embeddings."
        );

        if (!confirmed) return;

        const token = sessionStorage.getItem("token");

        if (!token) {
            router.replace("/login");
            return;
        }

        setDeletingId(documentId);
        setMessage("");

        try {
            const response = await fetch(
                `http://localhost:5000/api/documents/${documentId}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok) {
                setMessage(data.message || "Document deletion failed.");
                return;
            }

            setMessage("Document deleted successfully!");
            await loadDocuments();

        } catch {
            setMessage("Unable to connect to the backend.");
        } finally {
            setDeletingId(null);
        }
    }

    function logout() {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");

    window.location.replace("/login");
}

    if (!user) {
        return (
            <main className="flex min-h-screen items-center justify-center">
                Loading dashboard...
            </main>
        );
    }

    return (
        <main className="min-h-screen bg-slate-100">

            <header className="flex items-center justify-between bg-white px-8 py-5 shadow-sm">
                <h1 className="text-2xl font-bold text-blue-700">
                    RagApp
                </h1>

                <div className="flex items-center gap-5">
                    <span className="text-sm text-slate-600">
                        Welcome, {user.name}
                    </span>

                    <button
                        onClick={logout}
                        className="rounded-lg bg-red-500 px-4 py-2 text-sm font-semibold text-white hover:bg-red-600"
                    >
                        Logout
                    </button>
                </div>
            </header>

            <section className="mx-auto max-w-4xl px-6 py-12">

                <h2 className="text-3xl font-bold text-slate-900">
                    Your Documents
                </h2>

                <p className="mt-2 text-slate-500">
                    Upload your documents and get ready to chat with AI.
                </p>

                <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">

                    <h3 className="text-xl font-bold text-slate-900">
                        Upload a Document
                    </h3>

                    <p className="mt-2 text-sm text-slate-500">
                        Supported formats: PDF, DOCX, TXT and MD. Maximum size: 10 MB.
                    </p>

                    <form onSubmit={handleUpload} className="mt-7 space-y-5">

                        <input
                            id="document"
                            type="file"
                            accept=".pdf,.docx,.txt,.md"
                            onChange={(e) =>
                                setFile(e.target.files?.[0] || null)
                            }
                            className="block w-full rounded-lg border border-slate-300 p-3 text-sm"
                            required
                        />

                        {file && (
                            <p className="text-sm text-slate-600">
                                Selected: {file.name}
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={loading || !file}
                            className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                            {loading ? "Uploading..." : "Upload Document"}
                        </button>

                    </form>

                    {message && (
                        <p className="mt-5 rounded-lg bg-blue-50 p-4 text-sm text-blue-800">
                            {message}
                        </p>
                    )}

                </div>

                <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">

                    <h3 className="text-xl font-bold text-slate-900">
                        Uploaded Documents
                    </h3>

                    {documents.length === 0 ? (
                        <p className="mt-5 text-sm text-slate-500">
                            No documents uploaded yet.
                        </p>
                    ) : (
                        <div className="mt-6 space-y-4">
                            {documents.map((doc) => (
                                <div
                                    key={doc.id}
                                    className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 p-4"
                                >
                                    <div>
                                        <p className="font-semibold text-slate-800">
                                            {doc.original_filename}
                                        </p>

                                        <p className="mt-1 text-xs text-slate-500">
                                            Status: {doc.status}
                                        </p>
                                    </div>

                                    <button
                                        onClick={() => handleDelete(doc.id)}
                                        disabled={deletingId === doc.id}
                                        className="rounded-lg bg-red-500 px-4 py-2 text-sm font-semibold text-white hover:bg-red-600 disabled:opacity-50"
                                    >
                                        {deletingId === doc.id
                                            ? "Deleting..."
                                            : "Delete"}
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}

                </div>

                <button
                    onClick={() => router.push("/chat")}
                    className="mt-6 rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700"
                >
                    Chat With Documents
                </button>

            </section>
        </main>
    );
}
