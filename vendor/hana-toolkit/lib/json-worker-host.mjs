/**
 * json-worker-host.mjs — JSON Lines 子进程宿主。
 *
 * 子树进程只处理结构化请求，不把业务细节暴露给 App 主进程。
 * 每行一个 JSON；有数字 id 的请求一定会得到同 id 的响应。
 */

export function serveJsonLines({
  handle,
  input = process.stdin,
  output = process.stdout,
} = {}) {
  if (typeof handle !== "function") throw new TypeError("handle must be a function");

  let buffer = "";
  let queue = Promise.resolve();

  function send(message) {
    output.write(`${JSON.stringify(message)}\n`);
  }

  async function dispatch(line) {
    let request;
    try {
      request = JSON.parse(line);
    } catch {
      return;
    }
    if (!request || typeof request !== "object" || typeof request.id !== "number") return;
    try {
      const result = await handle({
        id: request.id,
        action: request.action,
        payload: request.payload ?? {},
      });
      send({ id: request.id, ok: true, result });
    } catch (error) {
      send({
        id: request.id,
        ok: false,
        error: String(error?.message || error),
      });
    }
  }

  function onData(chunk) {
    buffer += String(chunk);
    let at;
    while ((at = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, at).trim();
      buffer = buffer.slice(at + 1);
      if (!line) continue;
      queue = queue.then(() => dispatch(line));
    }
  }

  input.setEncoding?.("utf8");
  input.on("data", onData);
  if (input === process.stdin) {
    input.on("end", () => process.exit(0));
    input.on("close", () => process.exit(0));
    process.on("SIGTERM", () => process.exit(0));
    process.on("SIGINT", () => process.exit(0));
  }
  return {
    get done() {
      return queue;
    },
  };
}
