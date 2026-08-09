import { createConnection } from "node:net";

export function isLoopbackPortListening(value: string, timeoutMs = 500) {
    const url = new URL(value);
    const host = url.hostname.replace(/^\[(.*)\]$/, "$1");
    return new Promise<boolean>((resolve) => {
        const socket = createConnection({ host, port: Number(url.port) });
        let finished = false;
        const finish = (listening: boolean) => {
            if (finished) return;
            finished = true;
            socket.destroy();
            resolve(listening);
        };
        socket.once("connect", () => finish(true));
        socket.once("error", () => finish(false));
        socket.setTimeout(timeoutMs, () => finish(false));
    });
}
