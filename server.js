const express = require("express");
const session = require("express-session");
const SQLiteStore = require("connect-sqlite3")(session);
const bcrypt = require("bcryptjs");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET;

if (!SESSION_SECRET || SESSION_SECRET.length < 32) {
  console.error("FEHLER: Bitte eine SESSION_SECRET-Umgebungsvariable mit mindestens 32 Zeichen setzen.");
  process.exit(1);
}

const dataDir = path.join(__dirname, "data");
const dbPath = path.join(dataDir, "users.json");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(dbPath)) fs.writeFileSync(dbPath, "[]", "utf8");

function readUsers() {
  try { return JSON.parse(fs.readFileSync(dbPath, "utf8")); }
  catch { return []; }
}
function writeUsers(users) {
  const temp = dbPath + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(users, null, 2), { mode: 0o600 });
  fs.renameSync(temp, dbPath);
}
function normalizeName(name) {
  return String(name || "").normalize("NFKC").toLowerCase().replace(/[\s._-]+/g, "");
}

// Base denylist; add project-specific terms to data/blocked-words.txt.
// The check normalizes accents, separators and common leetspeak substitutions.
const builtInBlocked = [
  "arsch","arschloch","bastard","wichser","wixer","hurensohn","huso","fotze","f*tze",
  "fick","ficken","ficker","schlampe","nutte","hure","missgeburt","mongo","spast",
  "idiot","depp","dummkopf","vollidiot","schwuchtel","kanake","nigger","neger",
  " nazi","hitler","heilhitler","judensau","zigeunersau","behindert","retard",
  "motherfucker","fuck","shit","bitch","asshole","bastard","slut","whore","fag",
  "faggot","nazi","kkk","rape","rapist"
];
const customPath = path.join(dataDir, "blocked-words.txt");
if (!fs.existsSync(customPath)) {
  fs.writeFileSync(customPath,
    "# Eine gesperrte Bezeichnung pro Zeile. Nur Begriffe eintragen, die als Nutzername unzulässig sind.\n",
    "utf8");
}
function leetNormalize(value) {
  return normalizeName(value)
    .replace(/[0]/g, "o").replace(/[1!|]/g, "i").replace(/[3]/g, "e")
    .replace(/[4@]/g, "a").replace(/[5$]/g, "s").replace(/[7]/g, "t")
    .replace(/[8]/g, "b").replace(/[6]/g, "g");
}
function isNameAllowed(name) {
  const normalized = leetNormalize(name);
  const custom = fs.readFileSync(customPath, "utf8").split(/\r?\n/)
    .map(x => leetNormalize(x.replace(/#.*/, "").trim())).filter(Boolean);
  return ![...builtInBlocked, ...custom].some(term => {
    const t = leetNormalize(term);
    return t && normalized.includes(t);
  });
}

app.disable("x-powered-by");
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "20kb" }));
app.use(express.urlencoded({ extended: false }));
app.use(session({
  store: new SQLiteStore({ db: "sessions.sqlite", dir: dataDir }),
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  name: "nexora.sid",
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 1000 * 60 * 60 * 24 * 7
  }
}));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Zu viele Versuche. Bitte warte kurz und versuche es erneut." }
});
app.use("/api/register", authLimiter);
app.use("/api/login", authLimiter);

app.post("/api/register", async (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");
  if (!/^[\p{L}\p{N}_ -]{3,20}$/u.test(username))
    return res.status(400).json({ error: "Der Name muss 3–20 Zeichen lang sein und darf nur Buchstaben, Zahlen, Leerzeichen, _ und - enthalten." });
  if (!isNameAllowed(username))
    return res.status(400).json({ error: "Dieser Name ist nicht erlaubt. Bitte wähle einen anderen Namen." });
  if (password.length < 8 || password.length > 72)
    return res.status(400).json({ error: "Dein Passwort muss mindestens 8 Zeichen lang sein (maximal 72)." });

  const users = readUsers();
  if (users.some(u => normalizeName(u.username) === normalizeName(username)))
    return res.status(409).json({ error: "Dieser Name ist bereits vergeben." });

  const passwordHash = await bcrypt.hash(password, 12);
  const user = { username, passwordHash, createdAt: new Date().toISOString() };
  users.push(user);
  writeUsers(users);
  req.session.user = { username };
  res.json({ ok: true, user: { username } });
});

app.post("/api/login", async (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");
  const users = readUsers();
  const user = users.find(u => normalizeName(u.username) === normalizeName(username));
  if (!user || !(await bcrypt.compare(password, user.passwordHash)))
    return res.status(401).json({ error: "Name oder Passwort ist falsch." });
  req.session.regenerate(err => {
    if (err) return res.status(500).json({ error: "Anmeldung gerade nicht möglich." });
    req.session.user = { username: user.username };
    req.session.save(() => res.json({ ok: true, user: { username: user.username } }));
  });
});

app.get("/api/me", (req, res) => {
  res.json({ user: req.session.user || null });
});

app.post("/api/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("nexora.sid");
    res.json({ ok: true });
  });
});

app.get("/api/health", (_req, res) => res.json({ ok: true, app: "Nexora RP" }));

app.use(express.static(path.join(__dirname, "public")));
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

app.listen(PORT, () => console.log(`Nexora RP Website läuft auf Port ${PORT}`));
