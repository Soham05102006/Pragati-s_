import { useSearchParams } from "react-router-dom";
import MCQQuestionForm from "./MCQQuestionForm";
import CodingQuestionForm from "./CodingQuestionForm";

function QuestionFormPage() {
  const [searchParams] = useSearchParams();

  const type = searchParams.get("type");

  if (type && type.toLowerCase() === "coding") {
    return <CodingQuestionForm />;
  }

  return <MCQQuestionForm />;
}

export default QuestionFormPage;
