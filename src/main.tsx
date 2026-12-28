import { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  GraduationCap,
  LibraryBig,
  FolderOpen,
  FilePenLine,
  CheckCircle2,
  Plus,
  Search,
  Download,
  Eye,
  Pencil,
  Trash2,
  X,
  FileText,
  HardDrive,
  LogOut,
  ChevronRight,
  Layers,
  Image,
  Video,
} from "lucide-react";
import {
  deleteMaterial,
  fetchFile,
  load,
  saveMaterial,
  setPublication,
  type Material,
  type PreviewMaterial,
} from "./library";
import { Login } from "./Login";
import { Submission } from "./Submission";
import { formatFileSize, MaterialPreview } from "./MaterialPreview";
import {
  maxUploadMiB,
  uploadAccept,
  uploadTypeLabel,
  validateUpload,
} from "./uploadValidation";
import "@fontsource-variable/inter";
import "./style.css";

function download(file: File) {
  const url = URL.createObjectURL(file),
    a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
const filters = ["All materials", "Published", "Drafts"];
const sessionKey = "ytds-admin-token";

function App() {
  const [signedIn, setSignedIn] = useState(
    () => Boolean(sessionStorage.getItem(sessionKey)),
  );

  if (new URLSearchParams(window.location.search).get("submit") === "1") {
    return <Submission />;
  }
  if (!signedIn) {
    return (
      <Login
        onSignIn={(token) => {
          sessionStorage.setItem(sessionKey, token);
          setSignedIn(true);
        }}
      />
    );
  }

  return (
    <Dashboard
      onSignOut={() => {
        sessionStorage.removeItem(sessionKey);
        setSignedIn(false);
      }}
    />
  );
}

function Dashboard({ onSignOut }: { onSignOut: () => void }) {
  const [items, setItems] = useState<Material[]>([]),
    [ready, setReady] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [pendingOnly, setPendingOnly] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);
  const [loadAttempt, retryLoad] = useState(0);
  const [query, search] = useState(""),
    [category, select] = useState(""),
    [filter, choose] = useState(0),
    [folders, showFolders] = useState(false);
  const [editing, edit] = useState<Material>(),
    [deleting, remove] = useState(false);
  const [version, bump] = useState(0);
  const [preview, setPreview] = useState<PreviewMaterial>();
  const [selectedFile, setSelectedFile] = useState<File>();
  const fileError = selectedFile && validateUpload(selectedFile);
  const displayedFile = selectedFile ?? editing?.file;
  const fileInput = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setItems(data.items);
        setCategories(data.categories);
        setReady(true);
      })
      .catch((reason: Error) => {
        if (!controller.signal.aborted) setError(reason.message);
      });
    return () => controller.abort();
  }, [loadAttempt]);
  function open(item?: Material, del = false) {
    bump((v) => v + 1);
    setSelectedFile(undefined);
    edit(item);
    remove(del);
    setError("");
    setStatusMessage("");
    dialog.current?.showModal();
  }
  function navigate(index: number, cat = "") {
    setPendingOnly(false);
    showFolders(false);
    choose(index);
    select(cat);
    search("");
  }
  async function commit(change: () => Promise<void>, reset = false) {
    if (busy) return false;
    setBusy(true);
    setError("");
    setStatusMessage("");
    try {
      await change();
      if (reset) navigate(0);
      dialog.current?.close();
      return true;
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "The request failed. Try again.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }
  function updateItem(item: Material) {
    setItems((current) => [
      item,
      ...current.filter((entry) => entry.id !== item.id),
    ]);
  }
  async function togglePublication(item: Material) {
    const published = !item.published;
    const saved = await commit(async () => {
      updateItem(await setPublication(item.id, published));
    });
    if (saved) {
      setStatusMessage(
        published
          ? `“${item.title}” was published.`
          : `“${item.title}” was moved to Drafts.`,
      );
    }
  }
  async function openFile(item: Material, showPreview: boolean) {
    if (busy) return;
    setBusy(true);
    setError("");
    setStatusMessage(showPreview ? "Loading preview…" : "Preparing download…");
    try {
      const file = await fetchFile(item.file);
      if (showPreview) setPreview({ title: item.title, file });
      else download(file);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Unable to open the file.",
      );
    } finally {
      setStatusMessage("");
      setBusy(false);
    }
  }
  const groups = [
    items,
    items.filter((i) => i.published),
    items.filter((i) => !i.published),
  ];
  const visible = (pendingOnly ? items.filter((i) => i.pending) : groups[filter]).filter(
    (i) =>
      (!category || category === i.category) &&
      [i.title, i.file.name, i.category]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const currentView = pendingOnly ? 4 : folders ? 3 : filter;
  const viewTitle = pendingOnly ? "Pending submissions" : folders
    ? "Categories"
    : filter
      ? filters[filter]
      : "Study materials";
  const hasFilters = Boolean(query.trim() || category);
  return (
    <>
      <aside>
        <div className="brand">
          <span className="brand-mark">
            <GraduationCap size={24} />
          </span>
          <div>
            <strong>YTDS Edu Tech</strong>
            <small>Admin console</small>
          </div>
        </div>
        <div className="label">Content</div>
        <nav aria-label="Content">
          {[LibraryBig, CheckCircle2, FilePenLine, FolderOpen].map(
            (Icon, i) => (
              <button
                key={i}
                className={currentView === i ? "active" : ""}
                aria-current={currentView === i ? "page" : undefined}
                onClick={() => {
                  if (i === 3) { setPendingOnly(false); showFolders(true); }
                  else navigate(i);
                }}
              >
                <Icon size={18} />
                {["Materials", "Published", "Drafts", "Categories"][i]}
              </button>
            ),
          )}
          <button
            className={pendingOnly ? "active" : ""}
            aria-current={pendingOnly ? "page" : undefined}
            onClick={() => { setPendingOnly(true); showFolders(false); select(""); search(""); }}
          >
            <FilePenLine size={18} /> Pending submissions
          </button>
        </nav>
        <div className="local">
          <button
            type="button"
            className="sign-out"
            onClick={onSignOut}
            disabled={busy}
          >
            <LogOut size={18} /> Sign out
          </button>
        </div>
      </aside>
      <main>
        <header>
          <div className="breadcrumb">
            Content <ChevronRight size={14} aria-hidden="true" />{" "}
            <b>{viewTitle}</b>
          </div>
          <span className="server-status">
            <HardDrive size={15} /> Materials server
          </span>
          <a href="?submit=1" target="_blank" rel="noreferrer">Public submission form</a>
        </header>
        <section>
          <div className="heading">
            <div>
              <h1>{viewTitle}</h1>
              <p>
                {pendingOnly
                  ? "Review visitor uploads before approving them for the app."
                  : folders
                  ? "Browse materials by app category."
                  : "Upload, review, and publish resources for the learning app."}
              </p>
            </div>
            {pendingOnly && <button className="secondary" disabled={busy} onClick={() => {
              setError("");
              retryLoad((attempt) => attempt + 1);
            }}>Refresh submissions</button>}
            <button
              className="primary"
              disabled={!ready || busy}
              onClick={() => open()}
            >
              <Plus size={19} />
              Add material
            </button>
          </div>
          {error && !dialog.current?.open && (
            <p className="feedback error-feedback" role="alert">
              {error}
            </p>
          )}
          <div role="status" className="feedback publication-message">
            {statusMessage}
          </div>
          {!ready ? (
            error ? (
              <button
                className="secondary"
                onClick={() => {
                  setError("");
                  retryLoad((attempt) => attempt + 1);
                }}
              >
                Retry connection
              </button>
            ) : (
              <p className="feedback" role="status">
                Loading library…
              </p>
            )
          ) : folders ? (
            <div className="grid">
              {categories.map((cat) => (
                <button key={cat} onClick={() => navigate(0, cat)}>
                  <span className="icon">
                    <FolderOpen size={19} />
                  </span>
                  {cat}
                  <b>{items.filter((i) => i.category === cat).length}</b>
                </button>
              ))}
            </div>
          ) : (
            <>
              <div className="stats">
                {[Layers, CheckCircle2, FilePenLine].map((Icon, i) => (
                  <button
                    key={i}
                    className={filter === i ? "selected" : ""}
                    aria-pressed={filter === i}
                    onClick={() => navigate(i)}
                  >
                    <span className={"icon c" + i}>
                      <Icon />
                    </span>
                    <div>
                      {filters[i]}
                      <strong>{groups[i].length}</strong>
                    </div>
                  </button>
                ))}
              </div>
              <article className="library">
                <div className="library-heading">
                  <h2>Material library</h2>
                </div>
                <div className="tools">
                  <label className="search">
                    <Search size={18} />
                    <input
                      type="search"
                      aria-label="Search materials"
                      placeholder="Search by title or file name"
                      value={query}
                      onChange={(e) => search(e.target.value)}
                    />
                  </label>
                  <select
                    aria-label="Filter category"
                    value={category}
                    onChange={(e) => select(e.target.value)}
                  >
                    <option value="">All categories</option>
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  {hasFilters && (
                    <button
                      className="clear-filters"
                      type="button"
                      onClick={() => {
                        search("");
                        select("");
                      }}
                    >
                      Clear filters
                    </button>
                  )}
                </div>
                {visible.length > 0 ? (
                  <div role="table" aria-label="Materials">
                    <div className="row titles" role="row">
                      <span role="columnheader">Material</span>
                      <span role="columnheader">Category</span>
                      <span role="columnheader">Status</span>
                      <span role="columnheader">Last updated</span>
                      <span role="columnheader">Actions</span>
                    </div>
                    {visible.map((item) => {
                      const { file, title, published } = item;
                      const Icon = file.type.startsWith("image")
                        ? Image
                        : file.type.startsWith("video")
                          ? Video
                          : FileText;
                      return (
                        <div
                          className="row material-row"
                          key={item.id}
                          role="row"
                        >
                          <div className="name" role="cell">
                            <span className="icon">
                              <Icon size={19} />
                            </span>
                            <div>
                              <button
                                className="material-title"
                                disabled={busy}
                                onClick={() => void openFile(item, true)}
                              >
                                {title}
                              </button>
                              <small>
                                {file.name} · {formatFileSize(file.size)}
                              </small>
                            </div>
                          </div>
                          <span className="material-category" role="cell">
                            {item.category}
                          </span>
                          <span role="cell">
                            <span className={published ? "live" : "draft"}>
                              {item.pending ? "Pending" : published ? "Published" : "Draft"}
                            </span>
                          </span>
                          <span className="material-date" role="cell">
                            <time
                              dateTime={new Date(item.updated).toISOString()}
                            >
                              {new Date(item.updated).toLocaleDateString(
                                "en-GB",
                                {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                },
                              )}
                            </time>
                          </span>
                          <div className="actions" role="cell">
                            <button
                              type="button"
                              className={
                                published
                                  ? "publication-action"
                                  : "publication-action publish"
                              }
                              aria-label={`${item.pending ? "Approve" : published ? "Unpublish" : "Publish"} ${title}`}
                              disabled={busy}
                              onClick={() => void togglePublication(item)}
                            >
                              {item.pending ? "Approve" : published ? "Unpublish" : "Publish"}
                            </button>
                            <button
                              title="Preview"
                              aria-label={`Preview ${title}`}
                              disabled={busy}
                              onClick={() => void openFile(item, true)}
                            >
                              <Eye />
                            </button>
                            <button
                              title="Download"
                              aria-label={`Download ${title}`}
                              disabled={busy}
                              onClick={() => void openFile(item, false)}
                            >
                              <Download />
                            </button>
                            <button
                              title="Edit"
                              aria-label={`Edit ${title}`}
                              disabled={busy}
                              onClick={() => open(item)}
                            >
                              <Pencil />
                            </button>
                            <button
                              title="Delete"
                              aria-label={`Delete ${title}`}
                              disabled={busy}
                              onClick={() => open(item, true)}
                            >
                              <Trash2 />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="empty-state">
                    <span className="icon">
                      {hasFilters ? (
                        <Search size={22} />
                      ) : (
                        <LibraryBig size={22} />
                      )}
                    </span>
                    <h3>
                      {hasFilters
                        ? "No matching materials"
                        : filter === 1
                          ? "Nothing published yet"
                          : filter === 2
                            ? "No drafts yet"
                            : "Your library is empty"}
                    </h3>
                    <p>
                      {hasFilters
                        ? "Try a different search or category."
                        : filter === 1
                          ? "Publish a draft to make it available through the materials API."
                          : "Add a file to start building your library."}
                    </p>
                    {hasFilters ? (
                      <button
                        className="secondary"
                        onClick={() => {
                          search("");
                          select("");
                        }}
                      >
                        Clear filters
                      </button>
                    ) : filter === 1 ? (
                      <button className="secondary" onClick={() => navigate(2)}>
                        View drafts
                      </button>
                    ) : (
                      <button
                        className="secondary"
                        disabled={busy}
                        onClick={() => open()}
                      >
                        <Plus size={17} /> Add material
                      </button>
                    )}
                  </div>
                )}
                {visible.length > 0 && (
                  <footer role="status">
                    Showing {visible.length} of {groups[filter].length}{" "}
                    materials
                  </footer>
                )}
              </article>
            </>
          )}
        </section>
      </main>
      <dialog
        className="material-form"
        aria-labelledby="material-form-title"
        ref={dialog}
        onCancel={(e) => {
          if (busy) e.preventDefault();
          else setError("");
        }}
      >
        <form
          key={version}
          onSubmit={(e) => {
            e.preventDefault();
            if (deleting && editing) {
              const id = editing.id;
              return void commit(async () => {
                await deleteMaterial(id);
                setItems((current) => current.filter((item) => item.id !== id));
              });
            }
            const data = new FormData(e.currentTarget);
            const upload = fileInput.current?.files?.[0];
            if (upload && validateUpload(upload)) {
              setSelectedFile(upload);
              fileInput.current?.focus();
              return;
            }
            const title = String(data.get("title")).trim();
            const file = upload ?? editing?.file;
            if (!title || !file)
              return setError("Enter a title and select a file.");
            data.set("title", title);
            data.set("published", String(data.get("status") === "Published"));
            data.delete("status");
            if (!upload) data.delete("file");
            void commit(async () => {
              updateItem(await saveMaterial(data, editing?.id));
            }, true);
          }}
        >
          <h2>
            <span id="material-form-title">
              {deleting
                ? "Delete material?"
                : editing
                  ? "Edit material"
                  : "Add material"}
            </span>
            <button
              type="button"
              disabled={busy}
              aria-label="Close"
              onClick={() => {
                dialog.current?.close();
                setError("");
              }}
            >
              <X />
            </button>
          </h2>
          {deleting ? (
            <p>
              Delete “{editing?.title}” and its file from the local server
              permanently?
            </p>
          ) : (
            <>
              <label>
                Title
                <input
                  name="title"
                  required
                  maxLength={120}
                  defaultValue={editing?.title}
                />
              </label>
              <label>
                Category
                <select
                  name="category"
                  required
                  defaultValue={editing?.category || category}
                >
                  <option value="">Select category</option>
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <div className="upload-box">
                <label>
                  {editing ? "Replace file (optional)" : "Material file"}
                  <input
                    ref={fileInput}
                    type="file"
                    name="file"
                    accept={uploadAccept}
                    required={!editing}
                    onChange={(event) =>
                      setSelectedFile(event.currentTarget.files?.[0])
                    }
                    aria-invalid={fileError ? true : undefined}
                    aria-describedby={[
                      "upload-rules",
                      displayedFile && "upload-details",
                      fileError && "upload-error",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  />
                </label>
                <p id="upload-rules" className="file-details">
                  {uploadTypeLabel} up to {maxUploadMiB} MiB.
                </p>
                {displayedFile && (
                  <p id="upload-details" className="file-details" role="status">
                    {selectedFile ? "Selected" : "Current file"}{" "}
                    {displayedFile.name} · {formatFileSize(displayedFile.size)}
                  </p>
                )}
                {fileError && (
                  <p id="upload-error" role="alert">
                    {fileError}
                  </p>
                )}
                {selectedFile && (
                  <button
                    type="button"
                    className="clear-file"
                    onClick={() => {
                      if (!fileInput.current) return;
                      fileInput.current.value = "";
                      setSelectedFile(undefined);
                      fileInput.current.focus();
                    }}
                  >
                    Clear selection
                  </button>
                )}
              </div>
              <label>
                Status
                <select
                  name="status"
                  defaultValue={editing?.published ? "Published" : "Draft"}
                >
                  <option>Draft</option>
                  <option>Published</option>
                </select>
              </label>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="form-actions">
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => {
                dialog.current?.close();
                setError("");
              }}
            >
              Cancel
            </button>
            <button
              disabled={busy || Boolean(fileError)}
              className={deleting ? "primary danger" : "primary"}
            >
              {busy
                ? "Saving…"
                : deleting
                  ? "Delete permanently"
                  : "Save material"}
            </button>
          </div>
        </form>
      </dialog>
      {preview && (
        <MaterialPreview
          material={preview}
          onClose={() => setPreview(undefined)}
          onDownload={() => download(preview.file)}
        />
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
