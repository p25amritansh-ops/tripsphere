import Link from "next/link";
import { Board } from "@/components/ui";
export default function NotFound() { return <div className="wrap py-20 text-center"><Board as="h1" name="Wrong platform" /><p className="mt-7 text-xl">There&apos;s no page or destination here. Check the spelling, or start from the list.</p><Link href="/explore" className="btn btn-go mt-5">Explore destinations</Link></div>; }
