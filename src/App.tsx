import Home from "./Home";
import ErrorBoundary from "./components/ErrorBoundary";
import type { WritingSummary } from "./lib/writing";

interface AppProps {
  readonly latestWriting: readonly WritingSummary[];
  readonly hasMoreWriting?: boolean;
}

function App({ latestWriting, hasMoreWriting = false }: AppProps) {
  return (
    <ErrorBoundary>
      <Home latestWriting={latestWriting} hasMoreWriting={hasMoreWriting} />
    </ErrorBoundary>
  );
}

export default App;
