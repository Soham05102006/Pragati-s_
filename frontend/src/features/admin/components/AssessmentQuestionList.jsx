import React from "react";
import { useOutletContext } from "react-router-dom";
import { AdminEmptyCard } from "./AdminTableEmptyState";

function AssessmentQuestionList({
  questions = [],
  onEdit,
  onDelete,
  darkMode,
}) {
  const outletCtx = useOutletContext() || {};
  const isDark = darkMode ?? outletCtx.darkMode ?? false;

  if (!Array.isArray(questions) || questions.length === 0) {
    return (
      <AdminEmptyCard
        title="No questions in this assessment"
        description="Add multiple-choice or coding problems to build your evaluation."
        darkMode={isDark}
      />
    );
  }

  return (
    <div className="space-y-4">
      {questions.map((question, idx) => {
        const title =
          question.questionText ??
          question.text ??
          question.problemStatement ??
          `Question ${idx + 1}`;
        const isMCQ =
          question.type === "MCQ" ||
          question.type === "mcq" ||
          (!question.problemStatement &&
            Array.isArray(question.options) &&
            question.options.length > 0);

        return (
          <div
            key={question.id || question.questionId || idx}
            className={`rounded-2xl border p-5 shadow-sm transition ${
              isDark
                ? "bg-[#242424] border-[#383838] text-white"
                : "bg-white border-gray-200 text-gray-900"
            }`}
          >
            <div className="flex items-start justify-between gap-4 mb-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-500/10 text-orange-400 border border-orange-500/20">
                  {isMCQ ? "MCQ" : "Coding"}
                </span>
                <span className="text-xs font-semibold text-gray-400">
                  Question #{idx + 1}
                </span>
              </div>

              <span className={`text-xs font-bold px-2 py-0.5 rounded ${isDark ? "bg-[#1c1c1c] text-amber-400" : "bg-amber-50 text-amber-700 border border-amber-200"}`}>
                {question.marks ?? 1} {Number(question.marks) === 1 ? "Mark" : "Marks"}
              </span>
            </div>

            {isMCQ ? (
              <div className="space-y-3">
                <h4 className="text-sm md:text-base font-semibold">
                  {title}
                </h4>

                {Array.isArray(question.options) && question.options.length > 0 && (
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {question.options.map((option, index) => (
                      <li
                        key={index}
                        className={`p-2.5 rounded-xl border ${
                          isDark
                            ? "bg-[#1E1E1E] border-[#383838] text-gray-300"
                            : "bg-gray-50 border-gray-200 text-gray-700"
                        }`}
                      >
                        <span className="font-bold mr-2 text-orange-500">
                          {String.fromCharCode(65 + index)}.
                        </span>
                        {option}
                      </li>
                    ))}
                  </ul>
                )}

                <p className="text-xs text-emerald-500 font-semibold pt-1">
                  ✓ Correct Answer:{" "}
                  {question.correctAnswer
                    ? typeof question.correctAnswer === "number"
                      ? `Option ${String.fromCharCode(65 + question.correctAnswer)}`
                      : question.correctAnswer
                    : question.correctOption !== undefined
                    ? typeof question.correctOption === "number"
                      ? `Option ${String.fromCharCode(65 + question.correctOption)}`
                      : question.correctOption
                    : "N/A"}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <h4 className="text-sm md:text-base font-semibold wrap-break-word">
                  {title}
                </h4>

                <p className="text-xs text-gray-400">
                  Supported Languages:{" "}
                  <span className={isDark ? "text-gray-200" : "text-gray-800"}>
                    {Array.isArray(question.languages)
                      ? question.languages.join(", ")
                      : question.languageSupport || "Standard Languages"}
                  </span>
                </p>

                {question.sampleInput && (
                  <div className={`p-3 rounded-xl border text-xs font-mono ${isDark ? "bg-[#1c1c1c] border-[#383838] text-gray-300" : "bg-gray-50 border-gray-200 text-gray-800"}`}>
                    <span className="text-gray-400 block mb-1 font-sans font-bold">Sample Input:</span>
                    {question.sampleInput}
                  </div>
                )}

                {question.sampleOutput && (
                  <div className={`p-3 rounded-xl border text-xs font-mono ${isDark ? "bg-[#1c1c1c] border-[#383838] text-gray-300" : "bg-gray-50 border-gray-200 text-gray-800"}`}>
                    <span className="text-gray-400 block mb-1 font-sans font-bold">Sample Output:</span>
                    {question.sampleOutput}
                  </div>
                )}
              </div>
            )}

            <div className="mt-4 pt-3 border-t border-gray-100 dark:border-[#383838] flex items-center justify-end gap-2">
              <button
                onClick={() => onEdit(question)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                  isDark
                    ? "border-amber-500/30 text-amber-400 bg-amber-500/10 hover:bg-amber-500/20"
                    : "border-amber-200 text-amber-700 bg-amber-50 hover:bg-amber-100"
                }`}
              >
                Edit
              </button>

              <button
                onClick={() => onDelete(question.id || question.questionId || idx)}
                className="px-3 py-1.5 rounded-lg border border-red-500/20 text-red-400 bg-red-500/10 hover:bg-red-500/20 text-xs font-semibold transition cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default AssessmentQuestionList;
