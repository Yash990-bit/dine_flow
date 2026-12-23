import { StatusCard } from "@/components/shared/status-card";

export default function NotFoundPage() {
  return (
    <StatusCard
      title="Page not found"
      description="The page you requested does not exist or has been moved."
      actionHref="/"
      actionLabel="Back to DineFlow AI"
    />
  );
}
