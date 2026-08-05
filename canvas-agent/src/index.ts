#!/usr/bin/env node
import { startHttpServer } from "./http-server.js";
import { startMcpServer } from "./mcp-server.js";
import { loadConfig } from "./config.js";
import { runDoctor } from "./doctor.js";
import { runRepair } from "./repair.js";

if (process.argv[2] === "mcp") await startMcpServer();
else if (process.argv[2] === "stop") await stopHttpServer();
else if (process.argv[2] === "doctor") process.exitCode = await runDoctor(process.argv.slice(3));
else if (process.argv[2] === "repair") process.exitCode = await runRepair(process.argv.slice(3));
else startHttpServer();

async function stopHttpServer() {
    const config = loadConfig();
    try {
        const res = await fetch(`${config.url}/api/shutdown`, { method: "POST", headers: { "x-canvas-agent-token": config.token } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        console.log("Canvas Agent 已停止");
    } catch (error) {
        throw new Error(`停止 Canvas Agent 失败：${error instanceof Error ? error.message : String(error)}`);
    }
}
