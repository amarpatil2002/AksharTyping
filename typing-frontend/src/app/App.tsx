import { RouteErrorBoundary } from "../components/errors/RouteErrorBoundary";
import { AppToaster } from "../components/ui/AppToaster";
import { AppRoutes } from "./routes/AppRoutes";

export default function App() {
  return (
    <RouteErrorBoundary>
      <AppToaster />
      <AppRoutes />
    </RouteErrorBoundary>
  );
}
