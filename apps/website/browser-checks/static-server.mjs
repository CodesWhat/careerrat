// Static file server for the built website export (apps/website/out). It mirrors
// the production host's routing (trailing-slash directories, /x -> x.html, the
// 404.html fallback) and sends the global headers from vercel.json on every
// response, so header findings from a scanner match production.
//
// Used by smoke.mjs and, run directly, by the DAST workflow:
//   node apps/website/browser-checks/static-server.mjs --port 4173
import { createReadStream, readFileSync } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".xml": "application/xml",
};

const GLOBAL_HEADERS = Object.fromEntries(
  JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"))
    .headers.find((entry) => entry.source === "/(.*)")
    .headers.map(({ key, value }) => [key, value])
);

async function isFile(path) {
  return stat(path).then(
    (s) => s.isFile(),
    () => false
  );
}

async function isDir(path) {
  return stat(path).then(
    (s) => s.isDirectory(),
    () => false
  );
}

// Same rules as the production host: trailing-slash directories, /x -> x.html.
export async function resolveRequest(root, pathname) {
  const clean = normalize(decodeURIComponent(pathname));
  const target = join(root, clean);
  if (target !== root && !target.startsWith(root + sep)) return { status: 403 };
  if (await isDir(target)) {
    if (!pathname.endsWith("/")) return { status: 308, location: `${pathname}/` };
    const index = join(target, "index.html");
    return (await isFile(index)) ? { status: 200, file: index } : { status: 404 };
  }
  if (await isFile(target)) return { status: 200, file: target };
  if (await isFile(`${target}.html`)) return { status: 200, file: `${target}.html` };
  return { status: 404 };
}

export function startStaticServer({ root, port = 0, host = "127.0.0.1" }) {
  const base = resolve(root);
  const server = createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, "http://localhost");
      const found = await resolveRequest(base, pathname);
      if (found.status === 308) {
        res.writeHead(308, { ...GLOBAL_HEADERS, location: found.location }).end();
      } else if (found.status === 200) {
        res.writeHead(200, {
          ...GLOBAL_HEADERS,
          "content-type": MIME[extname(found.file)] ?? "application/octet-stream",
        });
        createReadStream(found.file).pipe(res);
      } else {
        const page = join(base, "404.html");
        res.writeHead(found.status, { ...GLOBAL_HEADERS, "content-type": MIME[".html"] });
        if (await isFile(page)) createReadStream(page).pipe(res);
        else res.end("not found");
      }
    } catch {
      res.writeHead(400, GLOBAL_HEADERS).end();
    }
  });
  return new Promise((ok, fail) => {
    server.once("error", fail);
    server.listen(port, host, () => ok(server));
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const flag = process.argv.indexOf("--port");
  const port = flag === -1 ? 4173 : Number(process.argv[flag + 1]);
  const root = resolve(
    process.env.WEBSITE_OUT ?? join(dirname(fileURLToPath(import.meta.url)), "..", "out")
  );
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    console.error(`invalid --port: ${process.argv[flag + 1]}`);
    process.exit(1);
  }
  if (!(await isFile(join(root, "index.html")))) {
    console.error(`no built site at ${root}; build apps/website first`);
    process.exit(1);
  }
  const server = await startStaticServer({ root, port });
  console.log(`serving ${root} at http://127.0.0.1:${server.address().port}`);
}
