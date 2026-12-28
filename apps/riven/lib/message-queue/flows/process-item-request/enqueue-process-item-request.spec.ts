import { expect } from "vitest";

import { it } from "#__tests__/test-context.ts";
import { createQueue } from "#message-queue/utilities/create-queue.ts";

import { enqueueProcessItemRequest } from "./enqueue-process-item-request.ts";

it("creates a root job to index the item request", async ({
  factories: { movieItemRequestFactory },
  flowAddSpy,
}) => {
  const itemRequest = await movieItemRequestFactory.createOne();

  await enqueueProcessItemRequest({ item: itemRequest });

  expect(flowAddSpy).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      name: `Indexing [${itemRequest.externalIdsLabel.join(" | ")}]`,
      queueName: "process-item-request",
      data: { itemRequestId: itemRequest.id, step: "request" },
      opts: {
        deduplication: {
          id: `process-item-request-${itemRequest.id}`,
          replace: true,
        },
      },
    }),
  );
});

it("creates a delayed root job to reindex the item request", async ({
  factories: { movieItemRequestFactory },
  flowAddSpy,
}) => {
  const itemRequest = await movieItemRequestFactory.createOne();

  await enqueueProcessItemRequest(
    { item: itemRequest },
    {
      delay: 60_000,
      deduplication: { id: `reindex-item-${itemRequest.id}`, ttl: 60_000 },
    },
  );

  expect(flowAddSpy).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      name: `Reindexing [${itemRequest.externalIdsLabel.join(" | ")}]`,
      opts: {
        delay: 60_000,
        deduplication: {
          id: `reindex-item-${itemRequest.id}`,
          replace: true,
          ttl: 60_000,
        },
      },
    }),
  );
});

it("takes the place of a job that waits to retry", async ({
  factories: { movieItemRequestFactory },
}) => {
  const itemRequest = await movieItemRequestFactory.createOne();
  const queue = createQueue("process-item-request");

  await enqueueProcessItemRequest({ item: itemRequest }, { delay: 60_000 });
  await enqueueProcessItemRequest({ item: itemRequest });

  await expect(queue.getJobCounts("delayed", "waiting")).resolves.toMatchObject(
    { delayed: 0, waiting: 1 },
  );
});
