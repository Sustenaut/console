import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { areas } from "../../app/src/areas";
import { fromEnv } from "./config";
import { createHandler } from "./server";

const config = fromEnv(process.env, join(dirname(fileURLToPath(import.meta.url)), "public"));
const server = createServer(createHandler(config, areas));
server.listen(config.port, () => console.log(`console: listening on ${config.port}`));
// Kubernetes' stop: finish what is being answered, then go.
process.on("SIGTERM", () => server.close(() => process.exit(0)));
