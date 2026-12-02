import type { Metadata } from "next";
import Site from "@/sites/kernel/Site";

export const metadata: Metadata = { title: "KERNEL SECURITY — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
