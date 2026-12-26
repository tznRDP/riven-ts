import Link from "next/link";
import { Fragment } from "react";

import { textLinkClassName } from "./text-link.ts";

interface PeopleLinksProps {
  people: { id: string; name: string }[];
}

/** People's names, like a show's creators, each linking to their page. */
export function PeopleLinks({ people }: PeopleLinksProps) {
  return people.map(({ id, name }, index) => (
    <Fragment key={id}>
      {index > 0 && ", "}
      <Link href={`/details/person/${id}`} className={textLinkClassName}>
        {name}
      </Link>
    </Fragment>
  ));
}
