const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8000";

export async function predictImage(file) {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`${API_BASE}/predict`, {
        method: "POST",
        body: form
    });
    if (!res.ok) throw new Error("Gagal memproses gambar");
    return res.json();
}

export async function health() {
    const res = await fetch(`${API_BASE}/health`);
    return res.json();
}
