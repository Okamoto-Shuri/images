import type { Metadata } from "next";
import Site from "@/sites/katachi/Site";

export const metadata: Metadata = { title: "かたち造形学校 KATACHI — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
