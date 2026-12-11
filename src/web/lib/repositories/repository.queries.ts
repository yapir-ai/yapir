import { query } from "@web/lib/db/query";

import { repositoriesCollection } from "./repository.collection";

export const repositoryListQuery = query((q) =>
  q.from({ repository: repositoriesCollection })
);
