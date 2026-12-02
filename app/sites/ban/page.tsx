import type { Metadata } from "next";
import Site from "@/sites/ban/Site";

export const metadata: Metadata = { title: "BAN RECORDS — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
