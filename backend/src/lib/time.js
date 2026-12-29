import { DateTime } from "luxon";

export const isValidTimezone = (timezone) =>
  Boolean(timezone) && DateTime.now().setZone(timezone).isValid;

export const publishDateTimeToUtc = ({ publishDate, publishTime, timezone }) => {
  const local = DateTime.fromFormat(
    `${publishDate} ${publishTime}`,
    "yyyy-MM-dd HH:mm",
    { zone: timezone },
  );

  if (!local.isValid) {
    throw new Error("Invalid publish date or time");
  }

  if (local.toUTC() <= DateTime.utc()) {
    throw new Error("Publish time must be in the future");
  }

  return local.toUTC().toJSDate();
};

export const formatEvent = (event, timezone) =>
  ({
    ...event,
    publishAtLocal: DateTime.fromJSDate(event.publishAt)
      .setZone(timezone)
      .toISO(),
  });
