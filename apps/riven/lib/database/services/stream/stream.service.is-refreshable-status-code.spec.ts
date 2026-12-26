import { StatusCodes } from "@repo/util-plugin-sdk/utilities/status-codes";

import { expect } from "vitest";

import { it } from "#__tests__/test-context.ts";

it.for([
  [StatusCodes.INTERNAL_SERVER_ERROR, true],
  [StatusCodes.BAD_GATEWAY, true],
  [StatusCodes.SERVICE_UNAVAILABLE, true],
  [StatusCodes.GATEWAY_TIMEOUT, true],
  [StatusCodes.TOO_MANY_REQUESTS, false],
  [StatusCodes.UNAVAILABLE_FOR_LEGAL_REASONS, false],
  [StatusCodes.NOT_FOUND, true],
  [StatusCodes.GONE, true],
  [StatusCodes.BAD_REQUEST, false],
] as const)(
  "returns %s for %s status code",
  ([statusCode, expected], { services: { streamService } }) => {
    expect(streamService.isRefreshableStatusCode(statusCode)).toBe(expected);
  },
);
