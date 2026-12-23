"use client";
import { MotionConfig } from "motion/react";
export const Providers = ({ children }: { children: React.ReactNode }) => <MotionConfig reducedMotion="user">{children}</MotionConfig>;
