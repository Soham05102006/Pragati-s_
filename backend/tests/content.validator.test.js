import test from "node:test";
import assert from "node:assert/strict";
import {
  validateAddLesson,
  validateDeleteLessonParams,
  validateMoveLesson,
  validateReorderModules,
  validateUpdateLesson,
  validateUpdateModule,
} from "../validators/content.validator.js";

test("lesson validator accepts each curriculum item type", () => {
  for (const type of ["Video", "Article", "Quiz", "Lesson"]) {
    assert.equal(validateAddLesson({ title: "Valid lesson", type }), null);
    assert.equal(validateUpdateLesson({ type }), null);
  }
});

test("lesson validator rejects unsupported curriculum item types", () => {
  assert.match(validateAddLesson({ title: "Valid lesson", type: "Poll" })[0], /type/);
  assert.match(validateUpdateLesson({ type: "Poll" })[0], /type/);
});

test("module reorder validator requires unique IDs and order indexes", () => {
  assert.equal(
    validateReorderModules({
      moduleOrder: [
        { id: 2, orderIndex: 0 },
        { id: 1, orderIndex: 1 },
      ],
    }),
    null,
  );
  assert.ok(
    validateReorderModules({
      moduleOrder: [
        { id: 2, orderIndex: 0 },
        { id: 2, orderIndex: 1 },
      ],
    }),
  );
});

test("module and lesson update validators reject invalid identifiers and titles", () => {
  assert.ok(validateUpdateModule({ title: "  " }));
  assert.equal(validateUpdateModule({ title: "Renamed section" }), null);
  assert.ok(validateMoveLesson({ moduleId: 0 }));
  assert.equal(validateMoveLesson({ moduleId: 12 }), null);
  assert.ok(validateDeleteLessonParams({ lessonId: "invalid" }));
  assert.equal(validateDeleteLessonParams({ lessonId: "12" }), null);
});
