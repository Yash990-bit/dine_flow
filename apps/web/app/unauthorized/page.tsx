import { StatusCard } from "@/components/shared/status-card";

export default function UnauthorizedPage() {
  return (
    <StatusCard
      title="Access denied"
      description="You do not have permission to view this restaurant resource."
      actionHref="/dashboard"
      actionLabel="Return to dashboard"
    />
  );
}
