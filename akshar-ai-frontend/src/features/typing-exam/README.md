# Typing Exam Feature

This ZIP contains the frontend typing-exam feature files.

## Included
- Exam catalogue and filters
- Exam details with overview, rules, pattern, FAQ and official sources
- Passage selection (demo and login-required passage filtering)
- Typing workspace with periodic performance snapshots
- Submit result page compatible with the compact submit API response
- API service, feature types, UI components, async hook and formatting utilities

## Expected existing application dependencies
This feature expects your app to already provide:
- `src/shared/api/axios.ts` with `api`, `getAccessToken`, and `getApiErrorMessage`
- `src/shared/types/api.types.ts` exporting `ApiResponse<T>`
- `src/app/config/routes.ts` exporting `ROUTES`
- React, React Router, lucide-react, Tailwind CSS

## Suggested placement
Copy the contents of `src/features/typing-exams/` into your corresponding feature folder.
The imports in `ExamCard.tsx` and the pages assume the feature folder is located at:
`src/features/typing-exams/`

## Routes to register in your existing router
Use your existing route constants/guards and map these page components:
- `TypingExamsPage` -> `/typing-exams`
- `ExamDetailsPage` -> `/typing-exams/:examId`
- `PassageSelectionPage` -> `/typing-exams/:examId/passages`
- `TypingWorkspacePage` -> `/typing-exams/:examId/passages/:passageId/test` (match your ROUTES.typingTest helper)
- `TypingResultPage` -> `/typing-exams/:examId/results/:attemptId`

The exact route paths must match your existing `ROUTES` definitions.

## Backend API assumptions
The service uses the shared attempt routes:
- `POST /api/v1/typing/attempts/start` for both guest demo and authenticated attempts
- `POST /api/v1/typing/attempts/:attemptId/submit`
- `GET /api/v1/typing/attempts/:attemptId/result`
- `GET /api/v1/typing/attempts/:attemptId/analytics`
- `GET /api/v1/typing/attempts/:attemptId/stored-analytics`
- `GET /api/v1/typing/attempts/:attemptId/detail-result`
- `POST /api/v1/typing/attempts/result/:attemptId/complete`

The passage page expects `guestAccess` on each passage. Guests can start only passages with `guestAccess: true`; the backend must validate access again.

## Adding a new passage
This frontend retrieves passages using `GET /api/v1/typing/passages?examId=...`.
No passage-creation endpoint or request schema was provided, so this package does not invent a create-passage API. Add passages through your existing admin/backend workflow; they will appear in the passage selection page when returned by that endpoint.
