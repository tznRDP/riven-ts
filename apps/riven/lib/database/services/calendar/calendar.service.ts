import { Episode, MediaItem, Season } from "@repo/util-plugin-sdk/dto/entities";

import { EnsureRequestContext } from "@mikro-orm/decorators/legacy";
import { DateTime } from "luxon";

import { BaseService } from "#database/services/core/base-service.ts";

export class CalendarService extends BaseService {
  @EnsureRequestContext()
  public async getCalendarItems(from: Date, to: Date) {
    const items = await this.em.getRepository(MediaItem).find(
      {
        releaseDate: {
          $gte: DateTime.fromJSDate(from).startOf("day").toJSDate(),
          $lte: DateTime.fromJSDate(to).endOf("day").toJSDate(),
        },
      },
      {
        orderBy: {
          type: "desc", // Place items closer to the root of the hierarchy first (e.g. show before episodes)
          fullTitle: "asc", // Place a show's episodes in order
        },
      },
    );

    // Seasons and episodes are shown with their show's name and poster, so all of
    // the shows are loaded at once, rather than one at a time as they're asked for
    await this.em.populate(
      items.filter((item) => item instanceof Season),
      ["show"],
    );
    await this.em.populate(
      items.filter((item) => item instanceof Episode),
      ["show", "season"],
    );

    return items;
  }
}
