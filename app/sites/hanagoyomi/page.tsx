import type { Metadata } from "next";
import Site from "@/sites/hanagoyomi/Site";

export const metadata: Metadata = { title: "花暦 HANAGOYOMI — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
