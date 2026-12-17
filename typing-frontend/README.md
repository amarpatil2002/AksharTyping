# Akshar AI Frontend

React + TypeScript + Vite + Tailwind CSS frontend foundation for Akshar AI.

## Current modules

```text
src/
├── app/
├── components/
│   ├── layout/
│   ├── routing/
│   └── ui/
├── features/
│   ├── auth/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── services/
│   │   └── types/
│   ├── dashboard/
│   └── typing-exam/
├── shared/
│   ├── api/
│   └── types/
├── pages/
└── main.tsx
```

## Auth endpoints

- POST `/api/v1/auth/request-otp`
- POST `/api/v1/auth/verify-otp`
- POST `/api/v1/auth/register`
- POST `/api/v1/auth/login`
- POST `/api/v1/auth/reset-password`
- POST `/api/v1/auth/refresh`
- GET `/api/v1/auth/me`
- POST `/api/v1/auth/logout`

## Environment

Copy `.env.example` to `.env`.

```env
VITE_API_BASE_URL=http://localhost:5000
VITE_APP_NAME=Akshar AI
```

## Run

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
```

The typing-exam module is isolated and ready for the next implementation stage.
