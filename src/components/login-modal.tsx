"use client";

import { ReactNode, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { LoginForm } from "./login-form";
import Logo from "./logo";

interface LoginModalProps {
  children: ReactNode;
}

export function LoginModal({ children }: LoginModalProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen && typeof window !== "undefined" && window.innerWidth >= 768) {
      setOpen(false);
      router.push("/login");
      return;
    }
    setOpen(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent className="sm:max-w-[425px] p-0 border-0 max-h-[90vh] overflow-y-auto flex flex-col hide-scrollbar">
        <div className="p-8 bg-background flex-1">
          <DialogHeader className="text-center flex flex-col items-center mb-6 shrink-0">
            <Logo />
            <DialogTitle className="text-2xl font-bold">Welcome back</DialogTitle>
            <DialogDescription className="text-sm">
              Login with your Apple or Google account
            </DialogDescription>
          </DialogHeader>

          <LoginForm isModal={true} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
