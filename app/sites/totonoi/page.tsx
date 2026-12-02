import type { Metadata } from "next";
import Site from "@/sites/totonoi/Site";

export const metadata: Metadata = { title: "ととのい湯 TOTONOI — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
