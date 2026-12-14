import { Link } from "react-router-dom";
import usePageTitle from "../hooks/usePageTitle.js";

/**
 * Catch-all 404 page for unknown client routes.
 */
export default function NotFound() {
  usePageTitle("Not found");

  return (
    <div className="page">
      <div className="pd-not-found">
        <span className="pd-not-found-icon" aria-hidden="true">
          🧭
        </span>
        <h1 className="pd-not-found-heading">Page not found</h1>
        <p className="pd-not-found-sub">
          The page you&apos;re looking for doesn&apos;t exist or may have been moved.
        </p>
        <Link to="/" className="btn btn-primary" id="not-found-home-btn">
          ← Back to collection
        </Link>
      </div>
    </div>
  );
}
