import type { Metadata } from "next";
import Site from "@/sites/sumikawa/Site";

export const metadata: Metadata = { title: "澄川酒造 SUMIKAWA — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
