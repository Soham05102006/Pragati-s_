import ConfirmationModal from "../common/ConfirmationModal";

export default function SubmitConfirmation({
  isOpen,
  unansweredCount,
  onConfirm,
  onCancel,
  isProcessing,
}) {
  const message =
    unansweredCount > 0
      ? `You have ${unansweredCount} unanswered question(s). Once submitted, you cannot make further changes.`
      : "Once submitted, you cannot make further changes. Are you sure you want to submit?";

  return (
    <ConfirmationModal
      isOpen={isOpen}
      title="Submit Assessment?"
      message={message}
      confirmLabel="Yes, Submit"
      cancelLabel="Go Back"
      onConfirm={onConfirm}
      onCancel={onCancel}
      isProcessing={isProcessing}
    />
  );
}
