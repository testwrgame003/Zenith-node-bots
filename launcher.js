const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const BOTS = [
  {
    name: "COMMANDS",
    dir: "commands",
    script: "index.js",
    maxMemMb: 96,
    tokenEnv: "COMMANDS_TOKEN",
    mapEnv: (token, env) => ({
      TOKEN: token,
      DISCORD_TOKEN: token,
      CLIENT_ID: env.COMMANDS_CLIENT_ID || ""
    })
  },
  {
    name: "STATS",
    dir: "stats",
    script: "bot.js",
    maxMemMb: 112,
    tokenEnv: "STATS_TOKEN",
    mapEnv: (token, env) => ({
      LATIOS_TOKEN: token,
      DISCORD_TOKEN: token,
      TOKEN: token,
      CLIENT_ID: env.STATS_CLIENT_ID || ""
    })
  },
  {
    name: "ALL-GP",
    dir: "all-god-packs",
    script: "index.js",
    maxMemMb: 160,
    tokenEnv: "ALLGP_TOKEN",
    mapEnv: (token) => ({
      DISCORD_TOKEN: token
    })
  },
  {
    name: "MAIN-RUNNER",
    dir: "main-runner",
    script: "index.js",
    maxMemMb: 64,
    tokenEnv: "MAIN_RUNNER_TOKEN",
    mapEnv: (token) => ({
      DISCORD_TOKEN: token
    })
  }
];

const children = new Map();
let shuttingDown = false;

function pipeLogs(stream, prefix, isErr = false) {
  let buffer = "";
  stream.on("data", (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || "";
    for (const line of lines) {
      if (line.trim()) {
        (isErr ? console.error : console.log)(`[${prefix}] ${line}`);
      }
    }
  });
  stream.on("end", () => {
    if (buffer.trim()) {
      (isErr ? console.error : console.log)(`[${prefix}] ${buffer}`);
    }
  });
}

function startBot(bot) {
  const cwd = path.join(__dirname, bot.dir);
  const fullScript = path.join(cwd, bot.script);
  const token = process.env[bot.tokenEnv];

  if (!fs.existsSync(fullScript)) {
    console.warn(`[LAUNCHER] ⚠️ Saltando ${bot.name}: no existe ${bot.dir}/${bot.script}`);
    return;
  }
  if (!token) {
    console.warn(`[LAUNCHER] ⚠️ Saltando ${bot.name}: falta la variable ${bot.tokenEnv}`);
    return;
  }

  // Clonar entorno base y borrar claves genéricas para evitar cruces entre bots
  const baseEnv = { ...process.env };
  delete baseEnv.TOKEN;
  delete baseEnv.DISCORD_TOKEN;
  delete baseEnv.LATIOS_TOKEN;
  delete baseEnv.CLIENT_ID;

  const childEnv = {
    ...baseEnv,
    ...bot.mapEnv(token, process.env)
  };

  console.log(`[LAUNCHER] 🚀 Iniciando ${bot.name} (${bot.dir}/${bot.script})...`);

  const child = spawn(
    process.execPath,
    [`--max-old-space-size=${bot.maxMemMb}`, bot.script],
    {
      cwd,
      env: childEnv,
      stdio: ["ignore", "pipe", "pipe"]
    }
  );

  children.set(bot.name, child);
  pipeLogs(child.stdout, bot.name, false);
  pipeLogs(child.stderr, bot.name, true);

  child.on("exit", (code, signal) => {
    children.delete(bot.name);
    if (shuttingDown) return;
    console.error(`[LAUNCHER] ❌ ${bot.name} se detuvo (code=${code}, signal=${signal}). Reiniciando en 5s...`);
    setTimeout(() => startBot(bot), 5000);
  });
}

function shutdown(sig) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[LAUNCHER] 🛑 Señal ${sig} recibida. Deteniendo bots...`);
  for (const [name, child] of children.entries()) {
    console.log(`[LAUNCHER] Deteniendo ${name}...`);
    child.kill("SIGTERM");
  }
  setTimeout(() => process.exit(0), 3000);
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

for (const bot of BOTS) {
  startBot(bot);
}
