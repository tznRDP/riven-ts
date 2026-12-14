import type { TmdbCreditRole } from "#app/_types/__generated__/graphql.ts";
import type { GetPersonQuery } from "../_queries/get-person.query.typegen.ts";

type Credit = GetPersonQuery["tmdbPerson"]["cast"][number];

/** A movie or show in a person's credits, with the roles they had in it */
export type CreditItem = Credit["item"] & Pick<Credit, "roles">;

/** Fetches a further page of a person's credits in one role */
export type FetchCreditsPage = (
  role: TmdbCreditRole,
  page: number,
) => Promise<Map<string, CreditItem>>;

/**
 * A page of a person's credits as the item grid takes them, keyed by type and
 * ID, as a movie and a show can share an ID.
 */
export const toCreditItems = (credits: Credit[]) =>
  new Map<string, CreditItem>(
    credits.map(({ item, roles }) => [
      `${item.type}:${item.id}`,
      { ...item, roles },
    ]),
  );

/** Who an actor played, like `as Vi (voice)` */
export const castCaption = ({ roles }: CreditItem) =>
  roles.length > 0 ? `as ${roles.join(" / ")}` : null;

/** What someone did behind the camera, like `Director, Writer` */
export const crewCaption = ({ roles }: CreditItem) =>
  roles.length > 0 ? roles.join(", ") : null;
