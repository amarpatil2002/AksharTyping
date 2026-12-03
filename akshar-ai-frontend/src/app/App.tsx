import { AuthProvider } from "../features/auth/context/AuthContext";
import { RouteErrorBoundary } from "../components/errors/RouteErrorBoundary";
import { AppRoutes } from "./routes/AppRoutes";

export default function App() {
  return (
    <AuthProvider>
      <RouteErrorBoundary>
        <AppRoutes />
      </RouteErrorBoundary>
    </AuthProvider>
  );
}
