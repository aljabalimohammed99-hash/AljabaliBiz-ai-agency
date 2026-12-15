/** عميل API مبسّط: يقرأ عنوان النسخة الويب من الإعدادات */

let apiBase = "http://localhost:3000";

export function setApiBase(url: string): void {
  apiBase = url.replace(/\/+$/, "");
}

export function getApiBase(): string {
  return apiBase;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(apiBase + path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err =
      data && typeof data === "object" && "error" in data
        ? String((data as { error: unknown }).error)
        : `HTTP ${res.status}`;
    throw new Error(err);
  }
  return data as T;
}

export async function checkHealth(): Promise<boolean> {
  const data = await apiFetch<{ ok: boolean }>("/api/health");
  return data.ok === true;
}
