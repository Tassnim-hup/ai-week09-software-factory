const app = document.getElementById("app");

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  let data = null;
  if (res.status !== 204) data = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = data && data.detail;
    const msg = typeof detail === "string" ? detail
      : Array.isArray(detail) ? detail.map(d => `${d.loc.slice(-1)[0]}: ${d.msg}`).join("; ")
      : `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}

function showError(container, message) {
  const el = document.createElement("div");
  el.className = "error";
  el.textContent = message;
  container.prepend(el);
}

function eventFormHtml(ev) {
  ev = ev || {};
  return `
    <form id="event-form">
      <label>Title<input name="title" value="${esc(ev.title)}" required></label>
      <label>Description<textarea name="description" rows="3">${esc(ev.description)}</textarea></label>
      <label>Date and time<input name="starts_at" type="datetime-local" value="${esc(ev.starts_at)}" required></label>
      <label>Location<input name="location" value="${esc(ev.location)}" required></label>
      <label>Capacity<input name="capacity" type="number" min="1" value="${esc(ev.capacity)}" required></label>
      <div class="row">
        <button class="btn" type="submit">Save</button>
        <a class="btn secondary" href="#/">Cancel</a>
      </div>
    </form>`;
}

async function renderList() {
  const events = await api("/api/events");
  if (!events.length) {
    app.innerHTML = `<p class="muted">No events yet. <a href="#/new">Create one</a>.</p>`;
    return;
  }
  app.innerHTML = events.map(ev => `
    <div class="card">
      <a href="#/events/${esc(ev.id)}">${esc(ev.title)}</a>
      <div class="muted">${esc(ev.starts_at)} · ${esc(ev.location)}</div>
      <div>${esc(ev.yes_count)} / ${esc(ev.capacity)} going</div>
    </div>`).join("");
}

async function renderDetail(id) {
  const ev = await api(`/api/events/${id}`);
  app.innerHTML = `
    <div class="card">
      <h2>${esc(ev.title)}</h2>
      <div class="muted">${esc(ev.starts_at)} · ${esc(ev.location)}</div>
      <p>${esc(ev.description)}</p>
      <div>${esc(ev.yes_count)} / ${esc(ev.capacity)} going${ev.spots_left <= 0 ? ' <span class="full">Event full</span>' : ""}</div>
      <div class="row">
        <a class="btn secondary" href="#/events/${esc(ev.id)}/edit">Edit</a>
        <button class="btn danger" id="delete-btn">Delete</button>
      </div>
    </div>
    <div class="card">
      <h3>RSVP</h3>
      <form id="rsvp-form">
        <label>Name<input name="name" required></label>
        <label>Email<input name="email" type="email" required></label>
        <label>Status<select name="status"><option value="yes">Yes, I'm going</option><option value="no">No</option></select></label>
        <div class="row"><button class="btn" type="submit">Submit RSVP</button></div>
      </form>
    </div>`;

  document.getElementById("delete-btn").onclick = async () => {
    if (!confirm("Delete this event?")) return;
    await api(`/api/events/${id}`, { method: "DELETE" });
    location.hash = "#/";
  };

  document.getElementById("rsvp-form").onsubmit = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target).entries());
    try {
      await api(`/api/events/${id}/rsvps`, { method: "POST", body: JSON.stringify(body) });
      renderDetail(id);
    } catch (err) {
      showError(app, err.message);
    }
  };
}

function renderNew() {
  app.innerHTML = `<div class="card"><h2>New event</h2>${eventFormHtml()}</div>`;
  bindEventForm(null);
}

async function renderEdit(id) {
  const ev = await api(`/api/events/${id}`);
  app.innerHTML = `<div class="card"><h2>Edit event</h2>${eventFormHtml(ev)}</div>`;
  bindEventForm(id);
}

function bindEventForm(id) {
  document.getElementById("event-form").onsubmit = async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target).entries());
    data.capacity = Number(data.capacity);
    try {
      const saved = await api(id ? `/api/events/${id}` : "/api/events", {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(data),
      });
      location.hash = `#/events/${saved.id}`;
    } catch (err) {
      showError(app, err.message);
    }
  };
}

async function route() {
  const hash = location.hash || "#/";
  try {
    let m;
    if ((m = hash.match(/^#\/events\/(\d+)\/edit$/))) return await renderEdit(m[1]);
    if ((m = hash.match(/^#\/events\/(\d+)$/))) return await renderDetail(m[1]);
    if (hash === "#/new") return renderNew();
    return await renderList();
  } catch (err) {
    app.innerHTML = "";
    showError(app, err.message);
  }
}

window.addEventListener("hashchange", route);
route();
