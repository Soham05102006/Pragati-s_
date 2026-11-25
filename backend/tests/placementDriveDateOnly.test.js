import test from "node:test";
import assert from "node:assert/strict";
import { formatDate } from "../../frontend/src/features/college/placement-drives/utils/placementDriveHelpers.js";
import {
  validatePlacementDrive,
  validateSchedule,
} from "../../frontend/src/features/college/placement-drives/validations/placementDriveValidation.js";

test("placement drive date-only values format consistently across timezones", () => {
  const previousTimezone = process.env.TZ;
  process.env.TZ = "Pacific/Kiritimati";

  try {
    assert.equal(formatDate("2026-11-25"), "25 Nov 2026");
    assert.equal(formatDate("2026-12-03"), "3 Dec 2026");
    assert.equal(formatDate("2026-02-29"), "-");
  } finally {
    if (previousTimezone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = previousTimezone;
    }
  }
});

test("placement drive date validation compares date-only values without timezone parsing", () => {
  const validDrive = validatePlacementDrive({
    company: "Example Corp",
    role: "Engineer",
    package: "10 LPA",
    driveDate: "2026-11-25",
    deadline: "2026-11-25",
  });
  assert.deepEqual(validDrive, {});

  const invalidDrive = validatePlacementDrive({
    company: "Example Corp",
    role: "Engineer",
    package: "10 LPA",
    driveDate: "2026-11-25",
    deadline: "2026-11-26",
  });
  assert.equal(invalidDrive.deadline, "Application deadline cannot be after the drive date.");

  assert.deepEqual(
    validateSchedule({ driveDate: "2026-12-03", deadline: "2026-11-30" }),
    {}
  );
});
