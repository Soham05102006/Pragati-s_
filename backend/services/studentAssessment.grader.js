
const parseJson = (value) => {
  if (value === null || value === undefined) return null;
  if (typeof value === "object") return value;

  try {
    return JSON.parse(String(value));
  } catch {
    return value;
  }
};

export const normalizeQuestionType = (value) => {
  const type = String(value || "MCQ")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");

  if (["TRUEFALSE", "TRUE_FALSE", "TRUE/FALSE"].includes(type)) {
    return "TRUE_FALSE";
  }

  if (["FIB", "FILL_BLANK", "FILL_IN_THE_BLANK", "FILL_IN_BLANK"].includes(type)) {
    return "FILL_BLANK";
  }

  if (["MATCH", "MATCH_THE_FOLLOWING", "MATCH_FOLLOWING"].includes(type)) {
    return "MATCH";
  }

  if (["CODING", "CODE", "PROGRAMMING"].includes(type)) {
    return "CODING";
  }

  return type;
};

const normalizeOptions = (options) =>
  Array.isArray(options)
    ? options.map((option, index) =>
      option && typeof option === "object"
        ? {
          id: String(option.id ?? `option_${index}`),
          text: String(option.text ?? option.label ?? option.value ?? ""),
        }
        : {
          id: `option_${index}`,
          text: String(option),
        }
    )
    : [];

const normalizeMap = (value) => {
  const parsed = parseJson(value);

  if (Array.isArray(parsed)) {
    return Object.fromEntries(
      parsed
        .filter((pair) => pair && typeof pair === "object")
        .map((pair) => [
          String(pair.left ?? pair.key ?? ""),
          String(pair.right ?? pair.value ?? ""),
        ])
    );
  }

  if (parsed && typeof parsed === "object") {
    return parsed.matches && typeof parsed.matches === "object"
      ? parsed.matches
      : parsed;
  }

  return {};
};

const acceptedStrings = (value) => {
  const parsed = parseJson(value);

  if (Array.isArray(parsed)) {
    return parsed.map((item) => String(item).trim().toLowerCase());
  }

  return parsed === null || parsed === undefined
    ? []
    : [String(parsed).trim().toLowerCase()];
};

export const gradeQuestion = (question, answer, optionOrder = []) => {
  const type = normalizeQuestionType(question.type);
  const correctAnswer = parseJson(question.correct_answer);

  // MCQ grading
  if (type === "MCQ") {
    if (answer === null || typeof answer !== "object") return false;

    const hasOptionId =
      answer.optionId !== null &&
      answer.optionId !== undefined &&
      String(answer.optionId).trim() !== "";

    const rawOptionIndex = answer.optionIndex;

    const hasOptionIndex =
      rawOptionIndex !== null &&
      rawOptionIndex !== undefined &&
      String(rawOptionIndex).trim() !== "" &&
      Number.isInteger(Number(rawOptionIndex)) &&
      Number(rawOptionIndex) >= 0;

    if (!hasOptionId && !hasOptionIndex) return false;

    const options = normalizeOptions(question.options);

    const selectedId =
      answer.optionId !== null &&
        answer.optionId !== undefined &&
        String(answer.optionId).trim() !== ""
        ? String(answer.optionId)
        : null;

    const visibleIndex = Number(answer.optionIndex);

    const selectedOriginalIndex = selectedId
      ? options.findIndex((option) => option.id === selectedId)
      : Number.isInteger(visibleIndex) &&
        visibleIndex >= 0 &&
        visibleIndex < optionOrder.length
        ? Number(optionOrder[visibleIndex])
        : -1;

    const rawConfiguredIndex = question.correct_option;

    const configuredIndex =
      rawConfiguredIndex !== null &&
        rawConfiguredIndex !== undefined &&
        String(rawConfiguredIndex).trim() !== ""
        ? Number(rawConfiguredIndex)
        : NaN;

    if (Number.isInteger(configuredIndex) && configuredIndex >= 0) {
      return selectedOriginalIndex === configuredIndex;
    }

    if (correctAnswer && typeof correctAnswer === "object") {
      return String(correctAnswer.id ?? correctAnswer.optionId) === String(selectedId);
    }

    return String(correctAnswer ?? "") === String(selectedId ?? "");
  }

  // True/False grading
  if (type === "TRUE_FALSE") {
    const raw = answer?.value ?? answer?.answer ?? answer;

    if (
      raw === null ||
      raw === undefined ||
      typeof raw === "object" ||
      (typeof raw === "string" && raw.trim() === "")
    ) {
      return false;
    }

    const selected =
      typeof raw === "boolean"
        ? raw
        : String(raw).trim().toLowerCase() === "true";

    const expectedRaw = correctAnswer ?? question.correct_option === 1;

    const expected =
      typeof expectedRaw === "boolean"
        ? expectedRaw
        : ["true", "1", "yes"].includes(
          String(expectedRaw).trim().toLowerCase()
        );

    return selected === expected;
  }

  // Fill-in-the-Blank grading
  if (type === "FILL_BLANK") {
    const actual = String(
      answer?.text ?? answer?.value ?? answer ?? ""
    )
      .trim()
      .toLowerCase();

    if (!actual) return false;

    const accepted = acceptedStrings(correctAnswer);

    const fallback = String(question.correct_option ?? "")
      .trim()
      .toLowerCase();

    return accepted.length
      ? accepted.includes(actual)
      : actual === fallback;
  }

  // Match-the-Following grading
  if (type === "MATCH") {
    const expected = normalizeMap(correctAnswer);
    const actual = normalizeMap(answer);

    const keys = Object.keys(expected);

    if (!keys.length || keys.length !== Object.keys(actual).length) {
      return false;
    }

    return keys.every(
      (key) =>
        String(expected[key]).trim().toLowerCase() ===
        String(actual[key]).trim().toLowerCase()
    );
  }

  // Coding challenge grading
  if (type === "CODING") {
    const code = String(
      answer?.code ?? answer?.sourceCode ?? answer?.solution ?? (typeof answer === "string" ? answer : "")
    ).trim();

    if (!code) return false;

    if (correctAnswer && typeof correctAnswer === "string" && correctAnswer.trim()) {
      return code === correctAnswer.trim();
    }

    return false;
  }

  return false;
};

export const gradeAssessment = (questions, answersByQuestionId) => {
  let score = 0;
  let totalMarks = 0;
  let correctAnswers = 0;

  const results = [];

  for (const question of questions) {
    const marks = Number(question.marks) || 0;
    totalMarks += marks;

    const answer = answersByQuestionId.get(Number(question.id));

    const optionOrder = Array.isArray(question.option_order)
      ? question.option_order.map(Number)
      : [];

    const correct =
      answer !== undefined &&
      gradeQuestion(question, answer, optionOrder);

    const awarded = correct ? marks : 0;

    if (correct) correctAnswers += 1;

    score += awarded;

    results.push({
      questionId: Number(question.id),
      isCorrect: correct,
      marksAwarded: awarded,
    });
  }

  return {
    score,
    totalMarks,
    correctAnswers,
    totalQuestions: questions.length,
    results,
  };
};
