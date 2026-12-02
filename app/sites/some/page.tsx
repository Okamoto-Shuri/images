import type { Metadata } from "next";
import Site from "@/sites/some/Site";

export const metadata: Metadata = { title: "染 SOME — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
