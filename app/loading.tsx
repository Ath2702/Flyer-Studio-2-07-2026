"use client"

import { motion } from "motion/react"
import { FlyerStudioLogo } from "@/components/brand/FlyerStudioLogo"

export default function Loading() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center p-8 text-center">
      <motion.div
        className="relative mb-8"
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 20 }}
      >
        <motion.div
          className="absolute -inset-4 rounded-full bg-primary/20 blur-2xl"
          animate={{ scale: [1, 1.2, 1], opacity: [0.5, 0.8, 0.5] }}
          transition={{ duration: 2, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
        />
        <div className="relative flex size-24 items-center justify-center rounded-[16px] border border-border/50 bg-background shadow-2xl backdrop-blur-xl">
          <FlyerStudioLogo markOnly className="size-14" />
        </div>
      </motion.div>
      <motion.h2
        className="text-xl font-bold tracking-tight text-foreground"
        initial={{ y: 10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.1, duration: 0.4 }}
      >
        Loading Flyer Studio...
      </motion.h2>
      <motion.p
        className="mt-2 text-sm text-muted-foreground"
        initial={{ y: 10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.2, duration: 0.4 }}
      >
        Preparing your creative space.
      </motion.p>
      
      <motion.div
        className="mt-6 w-48 overflow-hidden rounded-full bg-muted/50 p-0.5"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3, duration: 0.4 }}
      >
        <motion.div
          className="h-1.5 rounded-full bg-primary"
          initial={{ width: "0%" }}
          animate={{ width: "100%" }}
          transition={{ duration: 1.5, ease: "easeInOut", repeat: Number.POSITIVE_INFINITY }}
        />
      </motion.div>
    </div>
  )
}
