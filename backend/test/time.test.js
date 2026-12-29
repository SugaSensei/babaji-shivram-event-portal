import test from "node:test";
import assert from "node:assert/strict";
import { DateTime } from "luxon";
import { isValidTimezone, publishDateTimeToUtc } from "../src/lib/time.js";

test("accepts IANA timezones and rejects invalid zones", () => {
  assert.equal(isValidTimezone("Asia/Kolkata"), true);
  assert.equal(isValidTimezone("Not/A_Timezone"), false);
});

test("converts a local publish time to UTC", () => {
  const futureDate = DateTime.utc().plus({ days: 2 });
  const result = publishDateTimeToUtc({
    publishDate: futureDate.toFormat("yyyy-MM-dd"),
    publishTime: futureDate.toFormat("HH:mm"),
    timezone: "UTC",
  });

  assert.equal(result instanceof Date, true);
  assert.equal(result.getTime() > Date.now(), true);
});
