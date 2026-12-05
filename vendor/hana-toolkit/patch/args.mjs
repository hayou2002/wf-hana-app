/**
 * 极简命令行参数解析。所有扩展的 patch 脚本共用，避免各写一份。
 *
 * 支持：
 *   --name value
 *   --flag            （在 booleans 中声明）
 *   --name=value
 */
export function parseArgs(argv = process.argv.slice(2), { booleans = [] } = {}) {
  const flags = new Set(booleans);
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith("--")) continue;
    const equalAt = token.indexOf("=");
    if (equalAt > 2) {
      args[token.slice(2, equalAt)] = token.slice(equalAt + 1);
      continue;
    }
    const name = token.slice(2);
    if (flags.has(name)) {
      args[name] = true;
      continue;
    }
    const value = argv[index + 1];
    if (value === undefined || value.startsWith("--")) {
      args[name] = true;
      continue;
    }
    args[name] = value;
    index += 1;
  }
  return args;
}
