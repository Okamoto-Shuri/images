import type { Metadata } from "next";
import Site from "@/sites/neon/Site";

export const metadata: Metadata = { title: "NEON RIDER — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
