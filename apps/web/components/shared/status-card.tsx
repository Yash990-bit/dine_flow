import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface StatusCardProps {
  title: string;
  description: string;
  actionHref?: string;
  actionLabel?: string;
}

export function StatusCard({
  title,
  description,
  actionHref = "/",
  actionLabel = "Return home",
}: StatusCardProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>
          <Link href={actionHref}>
            <Button className="w-full">{actionLabel}</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
