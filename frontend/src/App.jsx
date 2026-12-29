import { useCallback, useEffect, useState } from "react";
import { io } from "socket.io-client";
import { apiRequest, mediaUrl } from "./api";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000";
const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

const readUser = () => {
  try {
    return JSON.parse(localStorage.getItem("event_user") || "null");
  } catch {
    return null;
  }
};

const formatDate = (value) =>
  new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));

function Login({ onLogin }) {
  const [credentials, setCredentials] = useState({ username: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(credentials),
      });
      localStorage.setItem("event_token", result.token);
      localStorage.setItem("event_user", JSON.stringify(result.user));
      onLogin(result.user);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-shell">
      <section className="login-card">
        <p className="eyebrow">Babaji Shivram</p>
        <h1>Event Portal</h1>
        <p className="muted">Sign in to manage and discover upcoming events.</p>
        <form onSubmit={submit}>
          <label>
            Username
            <input
              autoComplete="username"
              value={credentials.username}
              onChange={(event) =>
                setCredentials({ ...credentials, username: event.target.value })
              }
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete="current-password"
              value={credentials.password}
              onChange={(event) =>
                setCredentials({ ...credentials, password: event.target.value })
              }
              required
            />
          </label>
          {error && <div className="alert error">{error}</div>}
          <button className="button primary" disabled={loading}>
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>
        <div className="demo-credentials">
          Demo: <strong>admin / Admin@123</strong> or <strong>user / User@123</strong>
        </div>
      </section>
    </main>
  );
}

function EventCard({ event }) {
  return (
    <article className="event-card">
      {event.media[0] && (
        <img src={mediaUrl(event.media[0].filePath)} alt="" />
      )}
      <div className="event-card-body">
        <div className="meta">
          <span>{event.category.name}</span>
          <time>{formatDate(event.publishAtLocal)}</time>
        </div>
        <h3>{event.title}</h3>
        <p>{event.description}</p>
      </div>
    </article>
  );
}

function PublicEvents() {
  const [events, setEvents] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest(`/api/events?timezone=${encodeURIComponent(timezone)}`)
      .then((result) => setEvents(result.events))
      .catch((requestError) => setError(requestError.message));
  }, []);

  return (
    <section>
      <header className="page-heading">
        <div>
          <p className="eyebrow">Discover</p>
          <h1>Upcoming events</h1>
        </div>
        <span className="timezone">Times shown in {timezone}</span>
      </header>
      {error && <div className="alert error">{error}</div>}
      {events.length === 0 ? (
        <div className="empty">No published events yet.</div>
      ) : (
        <div className="event-grid">
          {events.map((event) => <EventCard key={event.id} event={event} />)}
        </div>
      )}
    </section>
  );
}

function CreateEvent({ onCreated }) {
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState({
    title: "",
    description: "",
    categoryId: "",
    publishDate: "",
    publishTime: "",
  });
  const [photos, setPhotos] = useState([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    apiRequest("/api/categories")
      .then((result) => setCategories(result.categories))
      .catch((error) => setMessage(error.message));
  }, []);

  const flatten = (nodes) =>
    nodes.flatMap((node) => [node, ...flatten(node.children)]);

  const submit = async (event) => {
    event.preventDefault();
    setMessage("");
    const body = new FormData();
    Object.entries(form).forEach(([key, value]) => body.append(key, value));
    body.append("timezone", timezone);
    photos.forEach((photo) => body.append("photos", photo));

    try {
      await apiRequest("/api/events", { method: "POST", body });
      setMessage("Event created.");
      setForm({ title: "", description: "", categoryId: "", publishDate: "", publishTime: "" });
      setPhotos([]);
      onCreated();
    } catch (error) {
      setMessage(error.message);
    }
  };

  return (
    <section className="panel">
      <h2>Create event</h2>
      <form className="form-grid" onSubmit={submit}>
        <label className="wide">
          Title
          <input
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
            required
          />
        </label>
        <label className="wide">
          Description
          <textarea
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
            required
          />
        </label>
        <label>
          Category
          <select
            value={form.categoryId}
            onChange={(event) => setForm({ ...form, categoryId: event.target.value })}
            required
          >
            <option value="">Choose category</option>
            {flatten(categories).map((category) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </select>
        </label>
        <label>
          Photos
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={(event) => setPhotos([...event.target.files])}
          />
        </label>
        <label>
          Publish date
          <input
            type="date"
            value={form.publishDate}
            onChange={(event) => setForm({ ...form, publishDate: event.target.value })}
            required
          />
        </label>
        <label>
          Publish time
          <input
            type="time"
            value={form.publishTime}
            onChange={(event) => setForm({ ...form, publishTime: event.target.value })}
            required
          />
        </label>
        {message && <div className="alert wide">{message}</div>}
        <button className="button primary wide">Create event</button>
      </form>
    </section>
  );
}

function Admin({ user }) {
  const [events, setEvents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [status, setStatus] = useState("all");
  const [categoryName, setCategoryName] = useState("");
  const [parentId, setParentId] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const params = status === "all" ? "" : `&status=${status}`;
    const [eventResult, categoryResult] = await Promise.all([
      apiRequest(`/api/events/admin?timezone=${encodeURIComponent(timezone)}${params}`),
      apiRequest("/api/categories"),
    ]);
    setEvents(eventResult.events);
    setCategories(categoryResult.categories);
  }, [status]);

  useEffect(() => {
    load().catch((error) => setMessage(error.message));
  }, [load]);

  const deleteEvent = async (event, permanent) => {
    const confirmation = permanent
      ? "Permanently delete this event and its photos?"
      : "Temporarily delete this event?";
    if (!window.confirm(confirmation)) return;
    await apiRequest(`/api/events/${event.id}${permanent ? "?permanent=true" : ""}`, {
      method: "DELETE",
    });
    load();
  };

  const addCategory = async (event) => {
    event.preventDefault();
    try {
      await apiRequest("/api/categories", {
        method: "POST",
        body: JSON.stringify({ name: categoryName, parentId: parentId || null }),
      });
      setCategoryName("");
      setParentId("");
      setMessage("Category added.");
      load();
    } catch (error) {
      setMessage(error.message);
    }
  };

  const flatten = (nodes) =>
    nodes.flatMap((node) => [node, ...flatten(node.children)]);

  return (
    <section>
      <header className="page-heading">
        <div>
          <p className="eyebrow">Administration</p>
          <h1>Event dashboard</h1>
        </div>
        <span className="timezone">Signed in as {user.username}</span>
      </header>
      {message && <div className="alert">{message}</div>}
      <div className="admin-layout">
        <aside className="panel">
          <h2>Add category</h2>
          <form onSubmit={addCategory}>
            <label>
              Name
              <input value={categoryName} onChange={(event) => setCategoryName(event.target.value)} required />
            </label>
            <label>
              Parent (optional)
              <select value={parentId} onChange={(event) => setParentId(event.target.value)}>
                <option value="">Top level</option>
                {flatten(categories).map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
            </label>
            <button className="button primary">Add category</button>
          </form>
        </aside>
        <div className="panel">
          <div className="filter-row">
            <h2>Events</h2>
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="all">All</option>
              <option value="published">Published</option>
              <option value="waiting">Waiting</option>
              <option value="deleted">Deleted</option>
            </select>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Event</th><th>Creator</th><th>Publish time</th><th>Media</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr key={event.id}>
                    <td><strong>{event.title}</strong><br />{event.category.name}</td>
                    <td>{event.createdBy.username}</td>
                    <td>{formatDate(event.publishAtLocal)}</td>
                    <td>{event.media.length} photo(s)</td>
                    <td>
                      {event.deletedAt ? (
                        <button className="text-button" onClick={() => apiRequest(`/api/events/${event.id}/restore`, { method: "PATCH" }).then(load)}>Restore</button>
                      ) : (
                        <>
                          <button className="text-button" onClick={() => deleteEvent(event, false)}>Delete</button>
                          <button className="text-button danger" onClick={() => deleteEvent(event, true)}>Permanent</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {events.length === 0 && <div className="empty">No events match this filter.</div>}
          </div>
        </div>
      </div>
    </section>
  );
}

function App() {
  const [user, setUser] = useState(readUser);
  const [view, setView] = useState("events");
  const [notice, setNotice] = useState("");

  const logout = useCallback(() => {
    localStorage.removeItem("event_token");
    localStorage.removeItem("event_user");
    setUser(null);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("event_token");
    if (!user || !token) return undefined;

    const socket = io(API_URL, { auth: { token } });
    socket.on("force_logout", (payload) => {
      setNotice(payload.message);
      logout();
    });
    return () => socket.disconnect();
  }, [user, logout]);

  if (!user) {
    return (
      <>
        {notice && <div className="global-notice">{notice}</div>}
        <Login onLogin={setUser} />
      </>
    );
  }

  return (
    <div className="app">
      <nav>
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setView("events"); }}>
          <span className="brand-mark">E</span> Event Portal
        </a>
        <div className="nav-links">
          <button onClick={() => setView("events")} className={view === "events" ? "active" : ""}>Events</button>
          {user.role === "ADMIN" && (
            <>
              <button onClick={() => setView("create")} className={view === "create" ? "active" : ""}>Create</button>
              <button onClick={() => setView("admin")} className={view === "admin" ? "active" : ""}>Admin</button>
            </>
          )}
          <button onClick={logout}>Sign out</button>
        </div>
      </nav>
      <main className="page">
        {view === "events" && <PublicEvents />}
        {view === "create" && <CreateEvent onCreated={() => setView("events")} />}
        {view === "admin" && user.role === "ADMIN" && <Admin user={user} />}
      </main>
    </div>
  );
}

export default App;
