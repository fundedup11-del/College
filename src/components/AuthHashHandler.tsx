"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export function AuthHashHandler() {
  const router = useRouter();

  useEffect(() => {
    if (typeof window === "undefined") return;

    const hash = window.location.hash;
    
    // Handle specific hash routes from Supabase email links
    if (hash) {
      if (hash.includes("type=recovery")) {
        router.push("/reset-password" + hash);
      } else if (hash.includes("type=signup") || hash.includes("type=invite")) {
        router.push("/verify-success" + hash);
      }
    }

    // Global listener for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event: any) => {
      if (event === "PASSWORD_RECOVERY") {
        router.push("/reset-password");
      }
    });

    return () => subscription.unsubscribe();
  }, [router]);

  return null;
}
