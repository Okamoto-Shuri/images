import type { Metadata } from "next";
import Site from "@/sites/yuyake/Site";

export const metadata: Metadata = { title: "夕やけ坂 商店街 — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
