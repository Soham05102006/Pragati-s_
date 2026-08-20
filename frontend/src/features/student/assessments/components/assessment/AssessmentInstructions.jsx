const DEFAULT_INSTRUCTIONS = [
  "Read each question carefully before selecting an answer.",
  "You can navigate between questions using the question palette.",
  "You can change your answer any time before submitting.",
  "The assessment will auto-submit once the timer runs out.",
  "Once submitted, you cannot make further changes.",
];

export default function AssessmentInstructions({ description, instructions = DEFAULT_INSTRUCTIONS }) {
  return (
    <div className="border border-indigo-100 rounded-2xl p-5 bg-gradient-to-br from-indigo-50/60 to-violet-50/60">
      <h2 className="text-base font-semibold text-gray-900 mb-2 flex items-center gap-2">
        <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center text-white text-xs">i</span>
        Instructions
      </h2>
      {description && <p className="text-sm text-gray-600 mb-3">{description}</p>}
      <ul className="space-y-2">
        {instructions.map((instruction, idx) => (
          <li key={idx} className="flex items-start gap-2 text-sm text-gray-700">
            <span className="mt-1 w-1.5 h-1.5 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 shrink-0" />
            {instruction}
          </li>
        ))}
      </ul>
    </div>
  );
}
