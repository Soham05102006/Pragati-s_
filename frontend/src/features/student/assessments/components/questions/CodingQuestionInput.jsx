import React, { useState, useEffect, useRef, useCallback } from "react";
import Editor from "@monaco-editor/react";
import {
  Code2,
  RotateCcw,
  Terminal,
  FileCode2,
  Info,
  Play,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  X,
} from "lucide-react";
import { runAssessmentCode } from "../../services/assessmentService";

const LANGUAGE_LABELS = {
  javascript: "JavaScript",
  python: "Python 3",
  java: "Java",
  cpp: "C++",
};

const STARTER_CODE = {
  javascript: `/**\n * Write your solution below.\n */\nfunction solution(input) {\n  // Your code here\n}\n`,
  python: `# Write your solution below.\ndef solution(input):\n    # Your code here\n    pass\n`,
  java: `// Write your solution below.\nclass Solution {\n    public static void main(String[] args) {\n        // Your code here\n    }\n}\n`,
  cpp: `// Write your solution below.\n#include <iostream>\nusing namespace std;\n\nint main() {\n    // Your code here\n    return 0;\n}\n`,
};

export default function CodingQuestionInput({ attemptId, question, answer, onChangeAnswer }) {
  const supportedLanguages = Array.isArray(question?.languageSupport) && question.languageSupport.length
    ? question.languageSupport.map((l) => String(l).toLowerCase())
    : ["javascript", "python", "java", "cpp"];

  const initialLanguage = (
    answer?.language && supportedLanguages.includes(String(answer.language).toLowerCase())
      ? String(answer.language).toLowerCase()
      : supportedLanguages[0] || "javascript"
  );

  const [language, setLanguage] = useState(initialLanguage);
  const [code, setCode] = useState(
    answer?.code !== undefined && answer?.code !== null
      ? String(answer.code)
      : STARTER_CODE[initialLanguage] || ""
  );

  const [isRunning, setIsRunning] = useState(false);
  const [runResult, setRunResult] = useState(null);
  const [runError, setRunError] = useState(null);
  const [activeTab, setActiveTab] = useState(0);

  const debounceRef = useRef(null);
  const lastEmittedRef = useRef({ code, language });

  // Sync internal state when external answer changes significantly
  useEffect(() => {
    if (answer?.language && supportedLanguages.includes(String(answer.language).toLowerCase())) {
      setLanguage(String(answer.language).toLowerCase());
    }
    if (answer?.code !== undefined && answer?.code !== null && answer.code !== code) {
      setCode(String(answer.code));
    }
  }, [answer?.code, answer?.language]);

  const emitChange = useCallback((nextCode, nextLang) => {
    lastEmittedRef.current = { code: nextCode, language: nextLang };
    onChangeAnswer?.({
      code: nextCode,
      language: nextLang,
    });
  }, [onChangeAnswer]);

  const handleCodeChange = (nextValue) => {
    const nextCode = nextValue ?? "";
    setCode(nextCode);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      emitChange(nextCode, language);
    }, 350);
  };

  const handleLanguageChange = (nextLang) => {
    setLanguage(nextLang);
    const currentIsStarter = Object.values(STARTER_CODE).includes(code.trim()) || !code.trim();
    const nextCode = currentIsStarter ? (STARTER_CODE[nextLang] || "") : code;
    if (currentIsStarter) setCode(nextCode);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    emitChange(nextCode, nextLang);
  };

  const handleReset = () => {
    const starter = STARTER_CODE[language] || "";
    setCode(starter);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    emitChange(starter, language);
  };

  const handleRunCode = async () => {
    if (isRunning) return;
    if (!attemptId) {
      setRunError("Assessment attempt ID is missing; cannot run code.");
      return;
    }
    if (!code || !code.trim()) {
      setRunError("Please write code before running.");
      return;
    }

    setIsRunning(true);
    setRunError(null);
    try {
      // First ensure latest code is saved in answer state
      emitChange(code, language);
      const res = await runAssessmentCode(attemptId, question?.id || question?.questionId, {
        code,
        language,
      });
      setRunResult(res);
      setActiveTab(0);
    } catch (err) {
      setRunError(err?.response?.data?.message || err?.message || "Execution failed. Please try again.");
    } finally {
      setIsRunning(false);
    }
  };

  useEffect(() => () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
  }, []);

  const problemStatement = question?.problemStatement || question?.questionText;
  const sampleInput = question?.sampleInput;
  const sampleOutput = question?.sampleOutput;

  return (
    <div className="space-y-4">
      {/* Problem details */}
      {problemStatement && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4">
          <div className="flex items-center gap-2 mb-2">
            <Info className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Problem Description
            </span>
          </div>
          <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
            {problemStatement}
          </p>
        </div>
      )}

      {/* Sample Input & Output */}
      {(sampleInput || sampleOutput) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {sampleInput && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 p-3">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Sample Input
              </span>
              <pre className="mt-1.5 overflow-x-auto rounded-lg bg-slate-100 dark:bg-slate-800/80 p-2.5 font-mono text-xs text-slate-900 dark:text-slate-100">
                {sampleInput}
              </pre>
            </div>
          )}
          {sampleOutput && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 p-3">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Sample Output
              </span>
              <pre className="mt-1.5 overflow-x-auto rounded-lg bg-slate-100 dark:bg-slate-800/80 p-2.5 font-mono text-xs text-slate-900 dark:text-slate-100">
                {sampleOutput}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* Editor Container */}
      <div className="overflow-hidden rounded-xl border border-slate-700 bg-[#1e1e1e] shadow-md">
        {/* Editor Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#252526] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Code2 className="h-4 w-4 text-emerald-400" />
            <span className="text-xs font-semibold text-slate-300">Code Editor</span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-1.5">
              <FileCode2 className="h-3.5 w-3.5 text-slate-400" />
              <label htmlFor="code-language-select" className="sr-only">Language</label>
              <select
                id="code-language-select"
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#1e1e1e] px-2.5 py-1 text-xs font-medium text-slate-200 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                {supportedLanguages.map((lang) => (
                  <option key={lang} value={lang}>
                    {LANGUAGE_LABELS[lang] || lang}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-transparent px-2.5 py-1 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors"
              title="Reset code to template"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>

            <button
              type="button"
              onClick={handleRunCode}
              disabled={isRunning}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold text-white transition-all ${
                isRunning
                  ? "bg-blue-600/60 cursor-not-allowed"
                  : "bg-blue-600 hover:bg-blue-500 active:bg-blue-700 shadow-sm"
              }`}
              title="Run code against sample test cases"
            >
              {isRunning ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Running…</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Run Code</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Monaco Editor with textarea fallback */}
        <div className="min-h-[360px]">
          <Editor
            height="380px"
            language={language === "cpp" ? "cpp" : language === "python" ? "python" : language === "java" ? "java" : "javascript"}
            value={code}
            theme="vs-dark"
            onChange={handleCodeChange}
            options={{
              fontSize: 13,
              fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace",
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              lineNumbers: "on",
              tabSize: 2,
              automaticLayout: true,
              wordWrap: "on",
              padding: { top: 12, bottom: 12 },
            }}
            loading={
              <div className="flex h-[380px] items-center justify-center text-xs text-slate-400">
                <Terminal className="mr-2 h-4 w-4 animate-spin" /> Loading editor...
              </div>
            }
          />
        </div>

        {/* Execution Error Banner */}
        {runError && (
          <div className="border-t border-rose-900/60 bg-rose-950/40 p-3 text-xs text-rose-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-rose-400">
                <AlertTriangle className="h-4 w-4" />
                <span>Execution Error</span>
              </div>
              <button
                type="button"
                onClick={() => setRunError(null)}
                className="text-rose-400 hover:text-rose-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-1 font-mono">{runError}</p>
          </div>
        )}

        {/* Run Results Panel */}
        {runResult && (
          <div className="border-t border-slate-800 bg-[#252526]">
            {/* Verdict header */}
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    runResult.verdict === "Accepted"
                      ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                      : "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                  }`}
                >
                  {runResult.verdict === "Accepted" ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" />
                  )}
                  {runResult.verdict}
                </span>

                <span className="text-xs font-medium text-slate-400">
                  {runResult.passed}/{runResult.total} sample cases passed
                </span>

                {runResult.runtime != null && (
                  <span className="text-xs text-slate-500">
                    • {Math.round(runResult.runtime)} ms
                  </span>
                )}
                {runResult.memory != null && (
                  <span className="text-xs text-slate-500">
                    • {Math.round(runResult.memory)} KB
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setRunResult(null)}
                className="text-slate-400 hover:text-slate-200 transition-colors"
                title="Dismiss results"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Compiler Output */}
            {runResult.compileOutput && (
              <div className="m-3 rounded-lg border border-rose-900/50 bg-rose-950/30 p-3 font-mono text-xs text-rose-300 whitespace-pre-wrap">
                <div className="font-bold text-rose-400 mb-1">Compiler Output:</div>
                {runResult.compileOutput}
              </div>
            )}

            {/* Stderr (if not compiler output) */}
            {runResult.stderr && !runResult.compileOutput && (
              <div className="m-3 rounded-lg border border-rose-900/50 bg-rose-950/30 p-3 font-mono text-xs text-rose-300 whitespace-pre-wrap">
                <div className="font-bold text-rose-400 mb-1">Standard Error:</div>
                {runResult.stderr}
              </div>
            )}

            {/* Test Case Tabs & Details */}
            {Array.isArray(runResult.testResults) && runResult.testResults.length > 0 && (
              <div>
                <div className="flex items-center gap-1 border-b border-slate-800 px-4 pt-2 overflow-x-auto">
                  {runResult.testResults.map((tc, idx) => {
                    const isPass = tc.passed || tc.verdict === "Accepted";
                    return (
                      <button
                        key={tc.id || idx}
                        type="button"
                        onClick={() => setActiveTab(idx)}
                        className={`flex items-center gap-1.5 border-b-2 px-3 py-1.5 text-xs font-semibold transition-colors ${
                          activeTab === idx
                            ? "border-blue-500 text-blue-400 bg-slate-800/40"
                            : "border-transparent text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        {isPass ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                        )}
                        <span>Case {idx + 1}</span>
                      </button>
                    );
                  })}
                </div>

                {runResult.testResults[activeTab] && (
                  <div className="space-y-3 p-4 text-xs">
                    <div>
                      <div className="font-semibold text-slate-400 mb-1">Input</div>
                      <pre className="rounded bg-[#1e1e1e] p-2.5 font-mono text-slate-200 whitespace-pre-wrap border border-slate-800">
                        {runResult.testResults[activeTab].input || "(empty)"}
                      </pre>
                    </div>

                    <div>
                      <div className="font-semibold text-slate-400 mb-1">Expected Output</div>
                      <pre className="rounded bg-[#1e1e1e] p-2.5 font-mono text-slate-200 whitespace-pre-wrap border border-slate-800">
                        {runResult.testResults[activeTab].expected || "(empty)"}
                      </pre>
                    </div>

                    <div>
                      <div className="font-semibold text-slate-400 mb-1">Your Output</div>
                      <pre
                        className={`rounded p-2.5 font-mono whitespace-pre-wrap border ${
                          runResult.testResults[activeTab].passed ||
                          runResult.testResults[activeTab].verdict === "Accepted"
                            ? "bg-emerald-950/20 text-emerald-300 border-emerald-900/40"
                            : "bg-rose-950/20 text-rose-300 border-rose-900/40"
                        }`}
                      >
                        {runResult.testResults[activeTab].actual || "(no output)"}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
