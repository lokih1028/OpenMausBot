import { execSync, spawn } from "node:child_process";
import http from "node:http";
import process from "node:process";

const isWindows = process.platform === "win32";
const npxCmd = isWindows ? "npx.cmd" : "npx";

// 清理可能占用的旧端口残留
function freePort(port) {
  if (!isWindows) return;
  try {
    const stdout = execSync(`netstat -ano | findstr :${port}`, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    const lines = stdout.trim().split("\n");
    for (const line of lines) {
      const parts = line.trim().split(/\s+/);
      const pid = parts[parts.length - 1];
      if (pid && pid !== "0" && Number(pid) !== process.pid) {
        try {
          execSync(`taskkill /F /PID ${pid}`, { stdio: "ignore" });
        } catch {}
      }
    }
  } catch {}
}

console.log("\x1b[36m%s\x1b[0m", "正在检查并清理端口占用 (8799, 8800, 5199)...");
[8799, 8800, 5199].forEach(freePort);

console.log("\x1b[36m%s\x1b[0m", "[1/3] 正在启动 OpenMausBot 本地后端内核服务 (127.0.0.1:8799)...");

const serverProc = spawn("node", ["--experimental-strip-types", "server/index.ts"], {
  stdio: "inherit",
  shell: isWindows,
  env: process.env,
});

console.log("\x1b[36m%s\x1b[0m", "[2/3] 正在启动 OpenMausBot 前端界面 (127.0.0.1:5199)...");

const viteProc = spawn(npxCmd, ["vite"], {
  stdio: "inherit",
  shell: isWindows,
  env: process.env,
});

function checkPort(port, timeoutMs = 30000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const tryConnect = () => {
      const req = http.get(`http://127.0.0.1:${port}`, (res) => {
        resolve(true);
      });
      req.on("error", () => {
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`等待端口 ${port} 超时`));
        } else {
          setTimeout(tryConnect, 300);
        }
      });
      req.end();
    };
    tryConnect();
  });
}

async function start() {
  try {
    await checkPort(5199);
    console.log("\x1b[32m%s\x1b[0m", "[3/3] 前后端服务均已就绪！正在拉起桌面客户端窗口...");

    const prepare = spawn("node", ["scripts/prepare-cloudflared.mjs", "--current"], {
      stdio: "ignore",
      shell: isWindows,
    });
    prepare.on("close", () => {
      const electronProc = spawn(npxCmd, ["electron", "."], {
        stdio: "inherit",
        shell: isWindows,
        env: process.env,
      });

      electronProc.on("close", (code) => {
        console.log("桌面客户端已退出，正在关闭后台服务...");
        cleanup();
        process.exit(code ?? 0);
      });
    });
  } catch (err) {
    console.error("启动失败:", err);
    cleanup();
    process.exit(1);
  }
}

function cleanup() {
  try {
    serverProc.kill();
  } catch {}
  try {
    viteProc.kill();
  } catch {}
}

process.on("SIGINT", () => {
  cleanup();
  process.exit(0);
});

process.on("SIGTERM", () => {
  cleanup();
  process.exit(0);
});

process.on("exit", () => {
  cleanup();
});

start();
