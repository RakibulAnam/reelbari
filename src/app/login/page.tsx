import { Suspense } from "react";
import { isDemo } from "@/lib/demo";
import { LoginTicket } from "./login-ticket";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <div className="flex justify-center px-4 pb-16 pt-10 sm:px-5 sm:pt-14">
      <Suspense>
        <LoginTicket demo={isDemo()} />
      </Suspense>
    </div>
  );
}
