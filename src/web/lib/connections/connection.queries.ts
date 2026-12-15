import { infoQuery, query } from "@web/lib/db/query";

import { connectionsCollection } from "./connection.collection";

export const connectionListQuery = query((q) =>
  q.from({ connection: connectionsCollection })
);

export function connectionInfoQuery(connectionId: string) {
  return infoQuery(connectionsCollection, connectionId);
}
