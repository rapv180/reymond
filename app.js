const defaultUsers = {
  jefe: { password: "1234", role: "Administrador", name: "Jefe" },
  tecnico: { password: "1234", role: "Tecnico", name: "tecnico" },
};

const defaultState = {
  currentUser: null,
  selectedOrderId: 1,
  nextOrderNumber: 3,
  users: defaultUsers,
  company: {
    name: "Importadora Medica",
    domain: "app.importadoramedica.com",
    email: "impormedsa@hotmail.com",
    phone: "2293-8747",
    address: "Residencial El Prado Casa A-23, Km 16.8 carretera a Masaya, Nicaragua.",
    logo: "",
  },
  clients: [
    {
      id: 1,
      name: "Hospital Bertha Calderon",
      dept: "Managua",
      contact: "Responsable de mantenimiento",
      email: "cliente@hospital.com",
    },
    {
      id: 2,
      name: "Clinica Central",
      dept: "Masaya",
      contact: "Direccion medica",
      email: "contacto@clinica.com",
    },
  ],
  equipment: [
    { id: 1, clientId: 1, name: "Ultrasonido", brand: "Mindray", model: "DC-40", serial: "US-2026-001" },
    { id: 2, clientId: 2, name: "Monitor de signos vitales", brand: "CMS", model: "7100", serial: "CMS-7781" },
  ],
  orders: [
    {
      id: 1,
      consecutive: "OT-0001",
      clientId: 1,
      equipmentId: 1,
      tech: "tecnico",
      type: "M. Correctivo",
      status: "En proceso",
      warranty: "No",
      work: "Se revisa falla reportada en imagen. Pendiente prueba completa con transductor.",
      notes: "Cliente solicita informe con evidencia fotografica.",
      photos: [],
      createdAt: "2026-05-13",
    },
    {
      id: 2,
      consecutive: "OT-0002",
      clientId: 2,
      equipmentId: 2,
      tech: "Carlos",
      type: "M. Preventivo",
      status: "Pendiente",
      warranty: "Si",
      work: "Orden programada para mantenimiento preventivo.",
      notes: "Coordinar visita con responsable.",
      photos: [],
      createdAt: "2026-05-13",
    },
  ],
};

let state = null;

const el = (id) => document.getElementById(id);
const viewTitles = {
  dashboard: "Panel",
  orders: "Ordenes de trabajo",
  clients: "Clientes",
  equipment: "Equipos medicos",
  files: "Informes PDF",
  admin: "Administracion",
  report: "Informe tecnico",
};

function normalizeState(data) {
  const normalized = {
    ...defaultState,
    ...data,
    currentUser: localStorage.getItem("ordenesCurrentUser"),
    selectedOrderId: data?.selectedOrderId || defaultState.selectedOrderId,
    nextOrderNumber: data?.nextOrderNumber || defaultState.nextOrderNumber,
    users: { ...defaultUsers, ...(data?.users || {}) },
    company: { ...defaultState.company, ...(data?.company || {}) },
    clients: data?.clients || defaultState.clients,
    equipment: data?.equipment || defaultState.equipment,
    orders: data?.orders || defaultState.orders,
  };
  if (!normalized.users.jefe) normalized.users.jefe = defaultUsers.jefe;
  return normalized;
}

function orderConsecutive(order) {
  return order?.consecutive || `OT-${String(order?.id || 0).padStart(4, "0")}`;
}

function nextConsecutive() {
  const number = state.nextOrderNumber || 1;
  state.nextOrderNumber = number + 1;
  return `OT-${String(number).padStart(4, "0")}`;
}

async function loadState() {
  try {
    const response = await fetch("/api/data");
    if (!response.ok) throw new Error("No se pudo leer la base local.");
    state = normalizeState(await response.json());
  } catch (error) {
    const localCopy = JSON.parse(localStorage.getItem("ordenesDemoState") || "null");
    state = normalizeState(localCopy || defaultState);
  }
}

function persistedState() {
  const { currentUser, ...data } = state;
  return data;
}

async function saveState() {
  localStorage.setItem("ordenesCurrentUser", state.currentUser || "");
  localStorage.setItem("ordenesDemoState", JSON.stringify(persistedState()));
  try {
    await fetch("/api/data", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(persistedState()),
    });
  } catch (error) {
    console.warn("No se pudo guardar en el servidor local; se conservo copia en el navegador.", error);
  }
}

function currentUser() {
  return state.currentUser ? state.users[state.currentUser] : null;
}

function isAdmin() {
  return currentUser()?.role === "Administrador";
}

function clientById(id) {
  return state.clients.find((client) => client.id === Number(id));
}

function equipmentById(id) {
  return state.equipment.find((item) => item.id === Number(id));
}

function selectedOrder() {
  if (state.selectedOrderId === null) return null;
  return state.orders.find((order) => order.id === state.selectedOrderId) || state.orders[0] || null;
}

function visibleOrders() {
  if (isAdmin()) return state.orders;
  return state.orders.filter((order) => order.tech === state.currentUser);
}

function technicianUsers() {
  return Object.entries(state.users)
    .filter(([, user]) => user.role === "Tecnico")
    .map(([username, user]) => ({ username, ...user }));
}

function setLogo(target, large = false) {
  const logo = state.company.logo;
  target.innerHTML = logo ? `<img src="${logo}" alt="Logo de empresa">` : "IM";
  target.className = large ? "brand-mark large" : "brand-mark";
}

function setView(view) {
  document.querySelectorAll(".view").forEach((item) => item.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach((item) => item.classList.remove("active"));
  el(view).classList.add("active");
  document.querySelector(`[data-view="${view}"]`)?.classList.add("active");
  el("viewTitle").textContent = viewTitles[view];
  if (view === "report") renderReport();
  if (view === "files") renderFiles();
}

function statusClass(status) {
  if (status === "Concluida") return "Concluida";
  if (status.startsWith("En")) return "En";
  return "Pendiente";
}

function rowCard(title, meta, badge, actionLabel, action) {
  const card = document.createElement("article");
  card.className = "row-card";
  card.innerHTML = `
    <div class="row-title">
      <strong>${title}</strong>
      ${badge ? `<span class="badge ${statusClass(badge)}">${badge}</span>` : ""}
    </div>
    <div class="meta">${meta}</div>
  `;
  if (actionLabel) {
    const button = document.createElement("button");
    button.className = "secondary";
    button.type = "button";
    button.textContent = actionLabel;
    button.addEventListener("click", action);
    card.appendChild(button);
  }
  return card;
}

function addCardActions(card, actions) {
  const wrap = document.createElement("div");
  wrap.className = "card-actions";
  actions.forEach((action) => {
    const button = document.createElement("button");
    button.className = action.className || "secondary";
    button.type = "button";
    button.textContent = action.label;
    button.addEventListener("click", action.onClick);
    wrap.appendChild(button);
  });
  card.appendChild(wrap);
}

function renderSelects() {
  const clientOptions = state.clients.map((client) => `<option value="${client.id}">${client.name}</option>`).join("");
  el("orderClient").innerHTML = clientOptions;
  el("equipmentClient").innerHTML = clientOptions;
  el("orderEquipment").innerHTML = state.equipment
    .map((item) => `<option value="${item.id}">${item.name} - ${item.serial}</option>`)
    .join("");
  el("orderTech").innerHTML = `<option value="Sin asignar">Sin asignar</option>` + technicianUsers()
    .map((user) => `<option value="${user.username}">${user.name} (${user.username})</option>`)
    .join("");
}

function renderDashboard() {
  const orders = visibleOrders();
  el("pendingCount").textContent = orders.filter((order) => order.status === "Pendiente").length;
  el("progressCount").textContent = orders.filter((order) => order.status.startsWith("En")).length;
  el("doneCount").textContent = orders.filter((order) => order.status === "Concluida").length;
  el("equipmentCount").textContent = state.equipment.length;

  const recent = el("recentOrders");
  recent.innerHTML = "";
  orders.slice(0, 4).forEach((order) => {
    const client = clientById(order.clientId);
    const equipment = equipmentById(order.equipmentId);
    recent.appendChild(
      rowCard(
        `${orderConsecutive(order)} | ${client?.name || "Sin cliente"}`,
        `${equipment?.name || "Sin equipo"} | ${order.type} | Tecnico: ${order.tech}`,
        order.status,
        "Abrir",
        () => {
          state.selectedOrderId = order.id;
          fillOrderForm(order);
          setView("orders");
        }
      )
    );
  });
}

function renderOrders() {
  const list = el("ordersList");
  list.innerHTML = "";
  visibleOrders().forEach((order) => {
    const client = clientById(order.clientId);
    const equipment = equipmentById(order.equipmentId);
    list.appendChild(
      rowCard(
        `${orderConsecutive(order)} | ${order.type}`,
        `${client?.name || "Sin cliente"} | ${equipment?.name || "Sin equipo"} | Fotos: ${order.photos.length}`,
        order.status,
        "Editar",
        () => {
          state.selectedOrderId = order.id;
          fillOrderForm(order);
          renderReport();
        }
      )
    );
  });
  if (state.selectedOrderId === null) {
    startBlankOrder(false);
  } else {
    fillOrderForm(selectedOrder());
  }
}

function reportFileName(order) {
  return `${orderConsecutive(order)}_${(clientById(order.clientId)?.name || "cliente").replace(/[^a-z0-9]+/gi, "_")}.pdf`;
}

function renderClients() {
  const list = el("clientsList");
  list.innerHTML = "";
  state.clients.forEach((client) => {
    list.appendChild(
      rowCard(
        client.name,
        `${client.dept}<br>${client.contact}<br>${client.email}`,
        "",
        "",
        null
      )
    );
  });
}

function renderEquipment() {
  const list = el("equipmentList");
  list.innerHTML = "";
  state.equipment.forEach((item) => {
    const client = clientById(item.clientId);
    list.appendChild(
      rowCard(
        `${item.name} | ${item.serial}`,
        `${item.brand} ${item.model}<br>Cliente: ${client?.name || "Sin cliente"}`,
        "",
        "",
        null
      )
    );
  });
}

function renderCompany() {
  el("companyName").value = state.company.name;
  el("companyDomain").value = state.company.domain;
  el("companyEmail").value = state.company.email;
  el("companyPhone").value = state.company.phone;
  el("companyAddress").value = state.company.address;
  el("sidebarCompany").textContent = state.company.name;
  setLogo(el("sidebarLogo"));
  setLogo(el("reportLogo"), true);
  el("logoPreview").innerHTML = state.company.logo ? `<img src="${state.company.logo}" alt="Logo de empresa">` : "IM";
}

function renderUsers() {
  const list = el("usersList");
  list.innerHTML = "";
  technicianUsers().forEach((user) => {
    const card = rowCard(
      user.name,
      `Usuario: ${user.username}<br>Rol: ${user.role}`,
      "",
      "",
      null
    );
    const actions = document.createElement("div");
    actions.className = "user-row";
    const hint = document.createElement("span");
    hint.className = "meta";
    hint.textContent = "Puede iniciar sesion y ver sus ordenes asignadas.";
    const deleteBtn = document.createElement("button");
    deleteBtn.className = "danger";
    deleteBtn.type = "button";
    deleteBtn.textContent = "Borrar";
    deleteBtn.addEventListener("click", () => deleteTechnician(user.username));
    actions.append(hint, deleteBtn);
    card.appendChild(actions);
    list.appendChild(card);
  });
}

function fileSearchText(order) {
  const client = clientById(order.clientId);
  const equipment = equipmentById(order.equipmentId);
  return [
    orderConsecutive(order),
    order.type,
    order.status,
    order.tech,
    client?.name,
    client?.dept,
    client?.contact,
    client?.email,
    equipment?.name,
    equipment?.brand,
    equipment?.model,
    equipment?.serial,
  ].join(" ").toLowerCase();
}

function renderFiles() {
  const list = el("filesList");
  const preview = el("filesPreview");
  const filter = (el("filesSearch")?.value || "").trim().toLowerCase();
  const orders = state.orders.filter((order) => !filter || fileSearchText(order).includes(filter));
  list.innerHTML = "";

  if (!orders.length) {
    list.innerHTML = "<p class='muted'>No se encontraron informes.</p>";
  }

  orders.forEach((order) => {
    const client = clientById(order.clientId);
    const equipment = equipmentById(order.equipmentId);
    const card = rowCard(
      `${orderConsecutive(order)} | ${client?.name || "Sin cliente"}`,
      `${equipment?.name || "Sin equipo"} | Modelo: ${equipment?.model || "-"} | Serie: ${equipment?.serial || "-"}<br>Archivo: ${reportFileName(order)}`,
      order.status,
      "",
      null
    );
    addCardActions(card, [
      {
        label: "Vista previa",
        onClick: () => {
          state.selectedOrderId = order.id;
          renderReport();
          renderFilesPreview(order);
        },
      },
      {
        label: "Descargar PDF",
        onClick: () => downloadOrderPdf(order.id),
      },
      {
        label: "Enviar correo",
        onClick: () => {
          state.selectedOrderId = order.id;
          renderReport();
          window.location.href = el("emailBtn").href;
        },
      },
    ]);
    list.appendChild(card);
  });

  renderFilesPreview(selectedOrder());
  if (!preview.innerHTML) preview.innerHTML = "<p>Seleccione un informe para ver sus datos.</p>";
}

function renderFilesPreview(order) {
  if (!order) return;
  const client = clientById(order.clientId);
  const equipment = equipmentById(order.equipmentId);
  const reportHtml = buildReportHtml(order);
  el("filesPreview").innerHTML = `
    <div class="file-summary">
      <p><strong>Archivo:</strong> ${reportFileName(order)}</p>
      <p><strong>Orden:</strong> ${orderConsecutive(order)}</p>
      <p><strong>Cliente/Hospital:</strong> ${client?.name || ""}</p>
      <p><strong>Equipo:</strong> ${equipment?.name || ""} | ${equipment?.model || ""}</p>
    </div>
    <div class="mini-report">
      <header class="report-header">
        <div class="brand-mark large">${state.company.logo ? `<img src="${state.company.logo}" alt="Logo de empresa">` : "IM"}</div>
        <div>
          <h2>Orden de Trabajo Soporte Tecnico</h2>
          <p>Vista previa del informe</p>
        </div>
      </header>
      ${reportHtml}
    </div>
  `;
}

function renderPhotos(order) {
  const preview = el("photoPreview");
  preview.innerHTML = "";
  order?.photos.forEach((photo) => {
    const image = document.createElement("img");
    image.src = photo;
    image.alt = "Foto de evidencia";
    preview.appendChild(image);
  });
}

function fillOrderForm(order) {
  if (!order) return;
  el("orderConsecutive").value = orderConsecutive(order);
  el("orderClient").value = order.clientId;
  el("orderEquipment").value = order.equipmentId;
  el("orderTech").value = order.tech;
  el("orderType").value = order.type;
  el("orderStatus").value = order.status;
  el("orderWork").value = order.work;
  el("orderNotes").value = order.notes;
  renderPhotos(order);
}

function blankOrderDraft() {
  const firstClient = state.clients[0];
  const firstEquipment = state.equipment[0];
  return {
    id: null,
    consecutive: `OT-${String(state.nextOrderNumber || 1).padStart(4, "0")}`,
    clientId: firstClient?.id || "",
    equipmentId: firstEquipment?.id || "",
    tech: technicianUsers()[0]?.username || "Sin asignar",
    type: "M. Preventivo",
    status: "Pendiente",
    warranty: "No",
    work: "",
    notes: "",
    photos: [],
    createdAt: new Date().toISOString().slice(0, 10),
  };
}

function startBlankOrder(changeView = true) {
  state.selectedOrderId = null;
  fillOrderForm(blankOrderDraft());
  el("photoInput").value = "";
  if (changeView) setView("orders");
}

function orderFromForm(existingOrder = null) {
  return {
    ...(existingOrder || {}),
    id: existingOrder?.id || Date.now(),
    consecutive: el("orderConsecutive").value.trim(),
    clientId: Number(el("orderClient").value),
    equipmentId: Number(el("orderEquipment").value),
    tech: el("orderTech").value,
    type: el("orderType").value,
    status: el("orderStatus").value,
    warranty: existingOrder?.warranty || "No",
    work: el("orderWork").value,
    notes: el("orderNotes").value,
    photos: existingOrder?.photos || [],
    createdAt: existingOrder?.createdAt || new Date().toISOString().slice(0, 10),
  };
}

function renderReport() {
  const order = selectedOrder();
  if (!order) return;
  el("reportContent").innerHTML = buildReportHtml(order);
  renderReportEmail(order);
}

function buildReportHtml(order) {
  const client = clientById(order.clientId);
  const equipment = equipmentById(order.equipmentId);
  const reportPhotos = order.photos.slice(0, 9);
  const extraPhotos = order.photos.length - reportPhotos.length;
  const photos = order.photos.length
    ? `<div class="photo-grid report-photo-grid">${reportPhotos.map((photo, index) => `<figure class="report-photo-cell"><img class="report-photo" src="${photo}" alt="Evidencia ${index + 1}"><figcaption>Foto ${index + 1}</figcaption></figure>`).join("")}</div>${extraPhotos > 0 ? `<p class="muted">Hay ${extraPhotos} foto(s) adicional(es). Genere otro informe o reduzca la seleccion para mantener el formato 3 x 3 en A4.</p>` : ""}`
    : "<p class='muted'>Sin fotografias adjuntas.</p>";

  return `
    <section class="report-section">
      <h3>Datos generales</h3>
      <div class="report-fields">
        <p><strong>Orden:</strong> ${orderConsecutive(order)}</p>
        <p><strong>Fecha:</strong> ${order.createdAt}</p>
        <p><strong>Tecnico:</strong> ${order.tech}</p>
        <p><strong>Estado:</strong> ${order.status}</p>
        <p><strong>Tipo de servicio:</strong> ${order.type}</p>
        <p><strong>Aplica garantia:</strong> ${order.warranty}</p>
        <p><strong>Empresa:</strong> ${state.company.name}</p>
        <p><strong>Dominio:</strong> ${state.company.domain}</p>
      </div>
    </section>
    <section class="report-section">
      <h3>Cliente y equipo</h3>
      <div class="report-fields">
        <p><strong>Cliente:</strong> ${client?.name || ""}</p>
        <p><strong>Departamento:</strong> ${client?.dept || ""}</p>
        <p><strong>Responsable:</strong> ${client?.contact || ""}</p>
        <p><strong>Correo:</strong> ${client?.email || ""}</p>
        <p><strong>Equipo:</strong> ${equipment?.name || ""}</p>
        <p><strong>Serie:</strong> ${equipment?.serial || ""}</p>
        <p><strong>Marca:</strong> ${equipment?.brand || ""}</p>
        <p><strong>Modelo:</strong> ${equipment?.model || ""}</p>
      </div>
    </section>
    <section class="report-section">
      <h3>Trabajos realizados</h3>
      <p>${order.work || "Sin detalle registrado."}</p>
    </section>
    <section class="report-section">
      <h3>Observaciones / pendientes</h3>
      <p>${order.notes || "Sin observaciones."}</p>
    </section>
    <section class="report-section">
      <h3>Fotos de evidencia</h3>
      ${photos}
    </section>
    <section class="report-section">
      <div class="report-fields">
        <p><strong>Realizado por:</strong> ____________________</p>
        <p><strong>Responsable cliente:</strong> ____________________</p>
        <p><strong>Firma:</strong> ____________________</p>
        <p><strong>Sello:</strong> ____________________</p>
      </div>
    </section>
  `;
}

function renderReportEmail(order) {
  const client = clientById(order.clientId);
  const subject = encodeURIComponent(`Informe ${orderConsecutive(order)}`);
  const body = encodeURIComponent(`Adjunto informe tecnico generado por ${state.company.name}. En esta demo debe imprimir/guardar el PDF y adjuntarlo manualmente.\n\n${state.company.domain}`);
  el("emailBtn").href = `mailto:${client?.email || ""}?subject=${subject}&body=${body}`;
}

function downloadOrderPdf(orderId) {
  state.selectedOrderId = orderId;
  renderReport();
  setView("report");
  setTimeout(() => window.print(), 150);
}

function searchRecords(query) {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  const results = [];

  state.clients.forEach((client) => {
    const text = [client.name, client.dept, client.contact, client.email].join(" ").toLowerCase();
    if (text.includes(needle)) {
      results.push({
        type: "Cliente/Hospital",
        title: client.name,
        meta: `${client.dept} | ${client.contact}`,
        action: () => setView("clients"),
      });
    }
  });

  state.equipment.forEach((item) => {
    const client = clientById(item.clientId);
    const text = [item.name, item.brand, item.model, item.serial, client?.name].join(" ").toLowerCase();
    if (text.includes(needle)) {
      results.push({
        type: "Equipo",
        title: `${item.name} | ${item.serial}`,
        meta: `${item.brand} ${item.model} | ${client?.name || "Sin cliente"}`,
        action: () => setView("equipment"),
      });
    }
  });

  state.orders.forEach((order) => {
    if (!isAdmin() && order.tech !== state.currentUser) return;
    if (fileSearchText(order).includes(needle)) {
      const client = clientById(order.clientId);
      const equipment = equipmentById(order.equipmentId);
      results.push({
        type: "Orden / Informe",
        title: `${orderConsecutive(order)} | ${client?.name || "Sin cliente"}`,
        meta: `${equipment?.name || "Sin equipo"} | ${equipment?.model || ""} | ${order.status}`,
        action: () => {
          state.selectedOrderId = order.id;
          fillOrderForm(order);
          renderReport();
          setView("orders");
        },
      });
    }
  });

  return results.slice(0, 10);
}

function renderSearchResults(query) {
  const box = el("searchResults");
  const results = searchRecords(query);
  box.innerHTML = "";
  if (!query.trim()) {
    box.classList.add("hidden");
    return;
  }
  if (!results.length) {
    box.innerHTML = "<div class='meta'>Sin resultados.</div>";
    box.classList.remove("hidden");
    return;
  }
  results.forEach((result) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "search-result";
    button.innerHTML = `<strong>${result.type}: ${result.title}</strong><span class="meta">${result.meta}</span>`;
    button.addEventListener("click", () => {
      result.action();
      el("globalSearch").value = "";
      box.classList.add("hidden");
    });
    box.appendChild(button);
  });
  box.classList.remove("hidden");
}

function renderAll() {
  renderSelects();
  renderDashboard();
  renderOrders();
  renderClients();
  renderEquipment();
  renderCompany();
  renderUsers();
  renderFiles();
  renderReport();
}

function login(username, password) {
  if (!state.users[username] || state.users[username].password !== password) {
    alert("Usuario o contrasena incorrecta.");
    return;
  }
  state.currentUser = username;
  saveState();
  el("loginView").classList.add("hidden");
  el("appView").classList.remove("hidden");
  el("roleLabel").textContent = state.users[username].role;
  document.querySelectorAll(".admin-only").forEach((item) => {
    item.classList.toggle("hidden", !isAdmin());
  });
  renderAll();
  setView("dashboard");
}

el("loginForm").addEventListener("submit", (event) => {
  event.preventDefault();
  login(el("loginUser").value.trim(), el("loginPass").value.trim());
});

el("logoutBtn").addEventListener("click", () => {
  state.currentUser = null;
  saveState();
  el("appView").classList.add("hidden");
  el("loginView").classList.remove("hidden");
});

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => setView(button.dataset.view));
});

document.querySelectorAll("[data-view-link]").forEach((button) => {
  button.addEventListener("click", () => setView(button.dataset.viewLink));
});

el("printBtn").addEventListener("click", () => {
  downloadOrderPdf(selectedOrder()?.id);
});

el("globalSearch").addEventListener("input", (event) => {
  renderSearchResults(event.target.value);
});

el("filesSearch").addEventListener("input", () => {
  renderFiles();
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".global-search")) {
    el("searchResults").classList.add("hidden");
  }
});

el("newOrderBtn").addEventListener("click", () => {
  startBlankOrder();
});

el("orderForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const existingOrder = selectedOrder();
  const order = orderFromForm(existingOrder);
  if (!existingOrder) {
    state.orders.unshift(order);
    state.nextOrderNumber = Math.max(state.nextOrderNumber || 1, Number(order.consecutive.match(/\d+$/)?.[0] || 0) + 1);
  }
  state.selectedOrderId = order.id;
  saveState();
  renderAll();
  alert("Orden guardada.");
  startBlankOrder();
});

el("photoInput").addEventListener("change", async (event) => {
  let order = selectedOrder();
  if (!order) {
    order = orderFromForm(null);
    state.orders.unshift(order);
    state.selectedOrderId = order.id;
    state.nextOrderNumber = Math.max(state.nextOrderNumber || 1, Number(order.consecutive.match(/\d+$/)?.[0] || 0) + 1);
  }
  const files = [...event.target.files].slice(0, 6);
  const readers = files.map((file) => new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  }));
  order.photos.push(...await Promise.all(readers));
  saveState();
  renderPhotos(order);
  renderReport();
});

el("companyForm").addEventListener("submit", (event) => {
  event.preventDefault();
  state.company.name = el("companyName").value.trim();
  state.company.domain = el("companyDomain").value.trim();
  state.company.email = el("companyEmail").value.trim();
  state.company.phone = el("companyPhone").value.trim();
  state.company.address = el("companyAddress").value.trim();
  saveState();
  renderAll();
  alert("Configuracion de empresa guardada.");
});

el("logoInput").addEventListener("change", (event) => {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    state.company.logo = reader.result;
    saveState();
    renderCompany();
    renderReport();
  };
  reader.readAsDataURL(file);
});

function deleteTechnician(username) {
  if (!confirm(`Borrar usuario tecnico "${username}"?`)) return;
  state.orders.forEach((order) => {
    if (order.tech === username) order.tech = "Sin asignar";
  });
  delete state.users[username];
  saveState();
  renderAll();
}

el("userForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const username = el("techUser").value.trim();
  const password = el("techPass").value.trim();
  const name = el("techName").value.trim();
  if (state.users[username]) {
    alert("Ese usuario ya existe.");
    return;
  }
  state.users[username] = { password, role: "Tecnico", name };
  event.target.reset();
  saveState();
  renderAll();
});

el("clientForm").addEventListener("submit", (event) => {
  event.preventDefault();
  state.clients.push({
    id: Date.now(),
    name: el("clientName").value,
    dept: el("clientDept").value,
    contact: el("clientContact").value,
    email: el("clientEmail").value,
  });
  event.target.reset();
  saveState();
  renderAll();
});

el("equipmentForm").addEventListener("submit", (event) => {
  event.preventDefault();
  state.equipment.push({
    id: Date.now(),
    clientId: Number(el("equipmentClient").value),
    name: el("equipmentName").value,
    brand: el("equipmentBrand").value,
    model: el("equipmentModel").value,
    serial: el("equipmentSerial").value,
  });
  event.target.reset();
  saveState();
  renderAll();
});

async function init() {
  await loadState();
  if (state.currentUser && state.users[state.currentUser]) {
    login(state.currentUser, state.users[state.currentUser].password);
  }
}

init();
