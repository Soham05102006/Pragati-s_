import { useCallback, useEffect, useState } from "react";
import Step1Metadata from "../../components/mentor/challenges/Step1Metadata";
import Step2TestCases from "../../components/mentor/challenges/Step2TestCases";
import { challengeService } from "../../services/challengeService";

const EMPTY_CHALLENGE = {
  title: "",
  description: "",
  maxScore: "",
  allowedLanguages: [],
};

const ChallengeCreatorPage = () => {
  const [challenges, setChallenges] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [step, setStep] = useState(1);
  const [challengeData, setChallengeData] = useState(EMPTY_CHALLENGE);

  const loadChallenges = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      setChallenges(await challengeService.getChallenges());
      return true;
    } catch (loadError) {
      setError(loadError.message || "Failed to load challenges.");
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    challengeService.getChallenges()
      .then((records) => {
        if (active) setChallenges(records);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Failed to load challenges.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const startCreating = () => {
    setChallengeData(EMPTY_CHALLENGE);
    setStep(1);
    setIsCreating(true);
  };

  const cancelCreating = () => {
    setChallengeData(EMPTY_CHALLENGE);
    setStep(1);
    setIsCreating(false);
  };

  const handleNext = (updatedData) => {
    setChallengeData(updatedData);
    setStep(2);
  };

  const handlePublished = async () => {
    await loadChallenges();
    setChallengeData(EMPTY_CHALLENGE);
    setStep(1);
    setIsCreating(false);
  };

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <div style={styles.header}>
          <div>
            <h1 style={styles.heading}>Challenge Creator</h1>
            <p style={styles.subtitle}>Create and manage your coding challenges.</p>
          </div>
          {!isCreating && (
            <button type="button" onClick={startCreating} style={styles.createButton}>
              + Create Challenge
            </button>
          )}
        </div>

        {isCreating ? (
          step === 1 ? (
            <Step1Metadata onNext={handleNext} onCancel={cancelCreating} />
          ) : (
            <div style={styles.card}>
              <Step2TestCases
                challengeData={challengeData}
                onBack={() => setStep(1)}
                onPublished={handlePublished}
              />
            </div>
          )
        ) : (
          <section aria-label="Your challenges" style={styles.listCard}>
            <div style={styles.listHeader}>
              <h2 style={styles.listTitle}>Your Challenges</h2>
              <button
                type="button"
                onClick={loadChallenges}
                disabled={isLoading}
                style={styles.refreshButton}
              >
                {isLoading ? "Refreshing..." : "Refresh"}
              </button>
            </div>

            {isLoading ? (
              <p style={styles.message}>Loading challenges...</p>
            ) : error ? (
              <div role="alert" style={styles.error}>
                <p>{error}</p>
                <button type="button" onClick={loadChallenges} style={styles.retryButton}>
                  Try again
                </button>
              </div>
            ) : challenges.length === 0 ? (
              <p style={styles.message}>No challenges yet. Create one to get started.</p>
            ) : (
              <div style={styles.challengeList}>
                {challenges.map((challenge) => (
                  <article key={challenge.id} style={styles.challenge}>
                    <div style={styles.challengeHeader}>
                      <div>
                        <h3 style={styles.challengeTitle}>{challenge.title}</h3>
                        <p style={styles.challengeDescription}>{challenge.description}</p>
                      </div>
                      <span style={challenge.status === "active" ? styles.published : styles.draft}>
                        {challenge.status === "active" ? "Published" : "Draft"}
                      </span>
                    </div>
                    <div style={styles.details}>
                      <span>{challenge.difficulty}</span>
                      <span>{challenge.maxScore} points</span>
                      <span>{challenge.testCaseCount} test cases</span>
                      <span>{challenge.languages.join(", ")}</span>
                      <span>{new Date(challenge.createdAt).toLocaleDateString()}</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};

const styles = {
  page: { minHeight: "100vh", background: "#F8FAFC", padding: "40px" },
  container: { maxWidth: "1100px", margin: "0 auto" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "28px", gap: "20px" },
  heading: { fontSize: "32px", fontWeight: "700", color: "#111827", margin: 0 },
  subtitle: { color: "#6B7280", margin: "8px 0 0" },
  createButton: { background: "#2563EB", color: "#FFFFFF", border: "none", padding: "12px 20px", borderRadius: "10px", fontWeight: "600", cursor: "pointer" },
  card: { background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: "12px", padding: "24px" },
  listCard: { background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: "12px", padding: "24px" },
  listHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" },
  listTitle: { margin: 0, fontSize: "20px", color: "#111827" },
  refreshButton: { background: "#FFFFFF", border: "1px solid #D1D5DB", borderRadius: "8px", padding: "8px 14px", color: "#374151", cursor: "pointer" },
  message: { color: "#6B7280", padding: "24px 0" },
  error: { color: "#B91C1C", padding: "16px 0" },
  retryButton: { background: "#FFFFFF", border: "1px solid #FCA5A5", borderRadius: "8px", padding: "8px 14px", color: "#B91C1C", cursor: "pointer" },
  challengeList: { display: "grid", gap: "12px" },
  challenge: { border: "1px solid #E5E7EB", borderRadius: "10px", padding: "18px" },
  challengeHeader: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "16px" },
  challengeTitle: { margin: 0, fontSize: "18px", color: "#111827" },
  challengeDescription: { color: "#6B7280", margin: "8px 0 0", whiteSpace: "pre-wrap" },
  details: { display: "flex", flexWrap: "wrap", gap: "8px 18px", marginTop: "16px", color: "#4B5563", fontSize: "14px" },
  published: { background: "#D1FAE5", color: "#047857", borderRadius: "999px", padding: "4px 10px", fontSize: "13px", fontWeight: "600" },
  draft: { background: "#FEF3C7", color: "#92400E", borderRadius: "999px", padding: "4px 10px", fontSize: "13px", fontWeight: "600" },
};

export default ChallengeCreatorPage;
