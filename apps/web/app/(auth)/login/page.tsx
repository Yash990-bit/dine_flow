"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LoginForm } from "@/components/auth/auth-forms";
import { AuthCardWatercolor } from "@/components/auth/auth-card-watercolor";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="relative w-full max-w-md overflow-hidden bg-[#FFFEFC] shadow-[0_20px_55px_rgba(31,27,22,0.10)]">
        <AuthCardWatercolor />
        <CardHeader className="relative z-10 space-y-1">
          <CardTitle className="font-serif text-2xl font-medium tracking-tight">
            Sign in to DineFlow AI
          </CardTitle>
          <CardDescription>
            Enter your credentials to access your restaurant workspace.
          </CardDescription>
        </CardHeader>
        <CardContent className="relative z-10">
          <LoginForm />
        </CardContent>
      </Card>
    </div>
  );
}
