const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 8080;
const ROOT = __dirname;
const DATA_FILE = path.join(ROOT, "data.json");

const seedData = {
  selectedOrderId: 1,
  nextOrderNumber: 3,
  users: {
    jefe: { password: "1234", role: "Administrador", name: "Jefe" },
    tecnico: { password: "1234", role: "Tecnico", name: "tecnico" },
  },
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
      tech: "Sin asignar",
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

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
};

function ensureDataFile() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(seedData, null, 2), "utf8");
  }
}

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 25 * 1024 * 1024) {
        reject(new Error("Datos demasiado grandes."));
        req.destroy();
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function serveFile(req, res) {
  const requestedPath = decodeURIComponent(req.url.split("?")[0]);
  const safePath = requestedPath === "/" ? "/index.html" : requestedPath;
  const filePath = path.normalize(path.join(ROOT, safePath));

  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end("Acceso denegado");
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      res.writeHead(404);
      res.end("No encontrado");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": contentTypes[ext] || "application/octet-stream" });
    res.end(content);
  });
}

ensureDataFile();

const server = http.createServer(async (req, res) => {
  try {
    if (req.url === "/api/data" && req.method === "GET") {
      ensureDataFile();
      const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
      sendJson(res, 200, data);
      return;
    }

    if (req.url === "/api/data" && req.method === "POST") {
      const body = await readBody(req);
      const data = JSON.parse(body);
      delete data.currentUser;
      fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf8");
      sendJson(res, 200, { ok: true });
      return;
    }

    serveFile(req, res);
  } catch (error) {
    sendJson(res, 500, { ok: false, error: error.message });
  }
});

server.listen(PORT, () => {
  console.log(`Sistema disponible en http://localhost:${PORT}`);
  console.log(`Base de datos local: ${DATA_FILE}`);
});
