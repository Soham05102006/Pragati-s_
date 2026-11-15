import React from "react";
import { useNavigate } from "react-router-dom";
import { useOutletContext } from "react-router-dom";

function AssessmentQuestionList({
  questions = [],
  onEdit,
  onDelete,
}) {
  const navigate = useNavigate();
  const { darkMode } = useOutletContext();
  
  if (!Array.isArray(questions) || questions.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500 dark:border-slate-700 dark:text-gray-400">
        No questions have been added to this assessment yet.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {questions.map((question, idx) => {
        const title = question.questionText ?? question.text ?? question.problemStatement ?? `Question ${idx + 1}`;
        const isMCQ = question.type === "MCQ" || question.type === "mcq" || (!question.problemStatement && Array.isArray(question.options) && question.options.length > 0);

        return (
          <div
            key={question.id || question.questionId || idx}
            className="rounded-lg border border-gray-200 bg-white p-3 md:p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900"
          >
            {isMCQ ? (
              <>
                <h4 className="mb-2 text-base md:text-lg font-semibold">
                  {title}
                </h4>

                {Array.isArray(question.options) && question.options.length > 0 && (
                  <ul className="list-disc pl-5 text-sm md:text-base wrap-break-word">
                    {question.options.map((option, index) => (
                      <li key={index}>{option}</li>
                    ))}
                  </ul>
                )}

                <p className="mt-2 text-sm">
                  Correct Answer:{" "}
                  {question.correctAnswer
                    ? (typeof question.correctAnswer === "number" ? `Option ${question.correctAnswer + 1}` : question.correctAnswer)
                    : (question.correctOption !== undefined
                        ? (typeof question.correctOption === "number" ? `Option ${question.correctOption + 1}` : question.correctOption)
                        : "N/A")}
                </p>

                <p className="text-sm">
                  Marks: {question.marks ?? 1}
                </p>
              </>
            ) : (
              <>
                <h4 className="mb-2 text-base md:text-lg font-semibold wrap-break-word">
                  {title}
                </h4>

                <p className="text-sm md:text-base wrap-break-word">
                  Languages: {Array.isArray(question.languages)
                    ? question.languages.join(", ")
                    : (question.languageSupport || "Standard Languages")}
                </p>

                {question.sampleInput && (
                  <p className="text-sm md:text-base">
                    Sample Input: {question.sampleInput}
                  </p>
                )}

                {question.sampleOutput && (
                  <p className="text-sm md:text-base">
                    Sample Output: {question.sampleOutput}
                  </p>
                )}

                <p className="text-sm md:text-base">
                  Marks: {question.marks ?? 1}
                </p>
              </>
            )}

            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <button
                onClick={() => onEdit(question)}
                className="rounded-lg bg-orange-500 px-3 py-2 text-sm text-white transition hover:bg-orange-600 md:px-4 md:text-base cursor-pointer"
              >
                Edit
              </button>

              <button
                onClick={() => onDelete(question.id || question.questionId || idx)}
                className="px-3 py-2 text-sm md:px-4 md:text-base bg-red-500 text-white rounded cursor-pointer hover:bg-red-600 transition"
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