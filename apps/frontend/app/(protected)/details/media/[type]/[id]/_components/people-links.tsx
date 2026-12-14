import Link from "next/link";
import { Fragment } from "react";

interface PeopleLinksProps {
  people: { id: string; name: string }[];
}

/** People's names, like a show's creators, each linking to their page. */
export function PeopleLinks({ people }: PeopleLinksProps) {
  return people.map(({ id, name }, index) => (
    <Fragment key={id}>
      {index > 0 && ", "}
      <Link
        href={`/details/person/${id}`}
        className="
          underline decoration-foreground/30 underline-offset-4
          transition-colors
          hover:decoration-foreground
        "
      >
        {name}
      </Link>
    </Fragment>
  ));
}
