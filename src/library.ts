export type Material = {
  id: string;
  title: string;
  category: string;
  published: boolean;
  pending: boolean;
  updated: number;
  file: { name: string; size: number; type: string; url: string };
};

export type PreviewMaterial = Pick<Material, "title"> & { file: File };

const url = "/api/admin/materials";

async function request(path: string, options?: RequestInit) {
  const headers = new Headers(options?.headers);
  const token = sessionStorage.getItem("ytds-admin-token");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  let response: Response;
  try {
    response = await fetch(path, { ...options, headers, cache: "no-store" });
  } catch {
    throw new Error(
      "Unable to reach the Python backend. Check that it is running and try again.",
    );
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => undefined);
    throw new Error(
      typeof payload?.detail === "string"
        ? payload.detail
        : response.status >= 500
          ? "The Python backend could not complete this request. Check that it is running and try again."
          : "The backend rejected this request. Check the details and try again.",
    );
  }
  return response;
}

export async function signIn(email: string, password: string): Promise<string> {
  const response = await request("/api/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return (await response.json()).token;
}

export async function load(
  signal: AbortSignal,
): Promise<{ categories: string[]; items: Material[] }> {
  const response = await request(url, { signal });
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error(
      "The materials API is unavailable. Start the Python backend and try again.",
    );
  }
  return response.json();
}

export async function saveMaterial(
  data: FormData,
  id?: string,
): Promise<Material> {
  const response = await request(id ? `${url}/${id}` : url, {
    method: id ? "PUT" : "POST",
    body: data,
  });
  return response.json();
}

export async function setPublication(
  id: string,
  published: boolean,
): Promise<Material> {
  const response = await request(`${url}/${id}/publication`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ published }),
  });
  return response.json();
}

export async function deleteMaterial(id: string) {
  await request(`${url}/${id}`, { method: "DELETE" });
}

export async function fetchFile(file: Material["file"]) {
  const response = await request(file.url);
  return new File([await response.blob()], file.name, { type: file.type });
}
