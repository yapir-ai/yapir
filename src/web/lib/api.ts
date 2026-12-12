import type { AppType } from "@server";
import { hc } from "hono/client";

import { batchedFetch } from "./batch-fetch";

export const client = hc<AppType>("", { fetch: batchedFetch });
