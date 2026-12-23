import { gql } from "@apollo/client";

import type {
  OnManualScrapeProgressSubscription,
  OnManualScrapeProgressSubscriptionVariables,
} from "./on-manual-scrape-progress.subscription.typegen.ts";
import type { TypedDocumentNode } from "@apollo/client";

export const ON_MANUAL_SCRAPE_PROGRESS: TypedDocumentNode<
  OnManualScrapeProgressSubscription,
  OnManualScrapeProgressSubscriptionVariables
> = gql`
  subscription OnManualScrapeProgress($attemptId: ID!) {
    manualScrapeProgress(attemptId: $attemptId) {
      status
      failureReason
    }
  }
`;
