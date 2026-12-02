import type { Metadata } from "next";
import Site from "@/sites/zatsu/Site";

export const metadata: Metadata = { title: "雑 ZATSU — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
