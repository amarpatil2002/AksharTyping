import {
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { ROUTES } from "../../../app/config/routes";
import { ENGLISH_LANGUAGE, PRACTICE_LANGUAGES } from "../data/languages";
import { PRACTICE_MODES } from "../data/practiceModes";
import type { PracticeModeId } from "../types/practice.types";
import { PracticeWorkspace } from "./PracticeWorkspace";

const LANGUAGES = [ENGLISH_LANGUAGE, ...PRACTICE_LANGUAGES];
const DURATIONS = new Set([30, 60, 120, 180, 300]);

export default function PracticeWorkspaceRoute() {
  const { language: languageCode, mode: modeId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const language = LANGUAGES.find((item) => item.code === languageCode);
  const mode = PRACTICE_MODES.find((item) => item.id === modeId);
  const requestedDuration = Number(searchParams.get("duration"));
  const duration = DURATIONS.has(requestedDuration) ? requestedDuration : 60;

  if (!language || !mode) {
    return <Navigate to={ROUTES.practice} replace />;
  }

  return (
    <PracticeWorkspace
      language={language}
      mode={mode.id as PracticeModeId}
      duration={duration}
      onBack={() => navigate(ROUTES.practice)}
    />
  );
}
