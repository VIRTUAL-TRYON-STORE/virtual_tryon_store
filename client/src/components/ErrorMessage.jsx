import { Link } from "react-router-dom";

/**
 * Shared error state matching the Drape design system, with an optional
 * Retry button and optional link back to the collection.
 */
export default function ErrorMessage({
  title = "Something went wrong",
  message,
  onRetry,
  showHomeLink = false,
  homeLabel = "← Back to collection",
  icon = "⚠️",
}) {
  return (
    <div className="error-state" role="alert">
      <span className="error-state-icon" aria-hidden="true">
        {icon}
      </span>
      <h2 className="error-state-heading">{title}</h2>
      {message && <p className="error-state-message">{message}</p>}
      {(onRetry || showHomeLink) && (
        <div className="error-state-actions">
          {onRetry && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={onRetry}
            >
              Retry
            </button>
          )}
          {showHomeLink && (
            <Link to="/" className="btn btn-ghost">
              {homeLabel}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
