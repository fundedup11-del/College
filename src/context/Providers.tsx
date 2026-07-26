"use client";

import React, { ReactNode } from "react";
import { CourseProvider } from "./CourseContext";

export function Providers({ children }: { children: ReactNode }) {
  return <CourseProvider>{children}</CourseProvider>;
}
