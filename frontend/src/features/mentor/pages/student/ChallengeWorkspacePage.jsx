import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import ProblemDescriptionPanel from "../../components/student/workspace/ProblemDescriptionPanel";
import CodeEditorPanel from "../../components/student/workspace/CodeEditorPanel";
import TerminalDrawer from "../../components/student/workspace/TerminalDrawer";
import { challengeService } from "../../services/challengeService";

export default function ChallengeWorkspacePage() {
  const [searchParams] = useSearchParams();
  const requestedId = searchParams.get("challengeId");

  const [challenge, setChallenge] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [executionResult, setExecutionResult] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    challengeService
      .getChallenges()
      .then((list) => {
        if (!active) return;
        const selected = requestedId
          ? list.find((c) => String(c.id) === String(requestedId)) || list[0]
          : list[0];
        setChallenge(selected || null);
      })
      .catch((err) => {
        if (active) setError(err?.message || "Failed to load coding challenges");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [requestedId]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#F8FAFC] text-sm text-[#6B7280]">
        Loading challenge workspace...
      </div>
    );
  }

  if (error || !challenge) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-[#F8FAFC] p-6 text-center">
        <p className="text-base font-semibold text-[#111827]">
          {error || "No coding challenges available"}
        </p>
        <p className="mt-1 text-sm text-[#6B7280]">
          {error
            ? "Please check your connection and try again."
            : "Create a coding challenge first to preview it in the workspace."}
        </p>
      </div>
    );
  }

  const normalizedChallenge = {
    ...challenge,
    allowedLanguages: Array.isArray(challenge.allowedLanguages) && challenge.allowedLanguages.length > 0
      ? challenge.allowedLanguages
      : [
          { id: 71, name: "Python 3" },
          { id: 62, name: "Java" },
          { id: 54, name: "C++" },
        ],
  };

  return (
    <div className="flex flex-col h-screen bg-[#F8FAFC] text-[#111827] overflow-hidden font-sans">
      <header className="h-14 shrink-0 border-b border-[#E5E7EB] flex items-center justify-between px-4 md:px-6 bg-[#FFFFFF] z-10 shadow-sm">
        <div className="flex items-center space-x-4 min-w-0">
          <h1 className="text-base md:text-lg font-bold tracking-tight text-[#111827] truncate">
            {normalizedChallenge.title}
          </h1>
        </div>
      </header>

      <main className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
        <div className="w-full md:w-1/2 h-1/2 md:h-full border-b md:border-b-0 md:border-r border-[#E5E7EB] bg-[#FFFFFF] flex flex-col overflow-hidden">
          <ProblemDescriptionPanel challenge={normalizedChallenge} />
        </div>

        <div className="w-full md:w-1/2 h-1/2 md:h-full flex flex-col overflow-hidden bg-[#FFFFFF] relative">
          <CodeEditorPanel
            challenge={normalizedChallenge}
            setIsDrawerOpen={setIsDrawerOpen}
            isEvaluating={isEvaluating}
            setIsEvaluating={setIsEvaluating}
            setExecutionResult={setExecutionResult}
          />
        </div>

        <TerminalDrawer
          isOpen={isDrawerOpen}
          setIsOpen={setIsDrawerOpen}
          isLoading={isEvaluating}
          result={executionResult}
        />
      </main>
    </div>
  );
}
