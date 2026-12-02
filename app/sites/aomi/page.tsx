import type { Metadata } from "next";
import Site from "@/sites/aomi/Site";

export const metadata: Metadata = { title: "蒼海水族館 AOMI — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
