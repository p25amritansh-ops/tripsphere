"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) { return <div className="wrap py-20 text-center"><h1 className="text-4xl">This page didn&apos;t load</h1><p className="mt-3 text-lg text-soft">The problem is on our side. Your saved trips are safe.</p><button className="btn btn-go mt-6" onClick={reset}>Try again</button></div>; }
