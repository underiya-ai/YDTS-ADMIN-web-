import { useEffect, useState } from "react";
import { GraduationCap } from "lucide-react";
import { uploadAccept, uploadTypeLabel, maxUploadMiB, validateUpload } from "./uploadValidation";

export function Submission() {
  const [categories, setCategories] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/submissions", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load categories.");
        return response.json();
      })
      .then((data) => setCategories(data.categories))
      .catch(() => { if (!controller.signal.aborted) setError("Unable to load categories. Please retry."); });
    return () => controller.abort();
  }, [attempt]);
  return (
    <main className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <span className="icon"><GraduationCap size={22} /></span>
          <strong>YTDS Edu Tech</strong>
        </div>
        <h1>Submit study material</h1>
        <p>Uploads are reviewed by an admin before appearing in the app.</p>
        {done ? (
          <div role="status">
            <p>Your material was submitted for review.</p>
            <button className="primary" onClick={() => setDone(false)}>Submit another</button>
          </div>
        ) : (
          <form onSubmit={async (event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const uploadKey = String(data.get("uploadKey"));
            data.delete("uploadKey");
            const file = data.get("file");
            const problem = file instanceof File ? validateUpload(file) : "Choose a file.";
            if (problem) { setError(problem); return; }
            setError("");
            setBusy(true);
            try {
              const response = await fetch("/api/submissions", { method: "POST", headers: { "X-Upload-Key": uploadKey }, body: data });
              if (!response.ok) {
                const payload = await response.json().catch(() => ({}));
                throw new Error(typeof payload.detail === "string" ? payload.detail : "Submission failed.");
              }
              setDone(true);
            } catch (reason) {
              setError(reason instanceof Error ? reason.message : "Submission failed.");
            } finally { setBusy(false); }
          }}>
            <label>Contributor upload key<input name="uploadKey" type="password" required /></label>
            <label>Title<input name="title" required maxLength={120} /></label>
            <label>Category
              <select name="category" required defaultValue="">
                <option value="" disabled>Select category</option>
                {categories.map((category) => <option key={category}>{category}</option>)}
              </select>
            </label>
            <label>File<input name="file" type="file" accept={uploadAccept} required /></label>
            <small>{uploadTypeLabel}, up to {maxUploadMiB} MiB.</small>
            {error && <p role="alert">{error}</p>}
            {!categories.length && <button type="button" onClick={() => { setError(""); retry((n) => n + 1); }}>Retry categories</button>}
            <button className="primary" disabled={busy || !categories.length} type="submit">
              {busy ? "Submitting…" : "Submit for review"}
            </button>
          </form>
        )}
        <p><a href="/">Admin sign in</a></p>
      </div>
    </main>
  );
}
