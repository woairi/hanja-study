import type { NextConfig } from "next";
import { withSerwist } from "@serwist/turbopack";

const nextConfig: NextConfig = {
  // next dev가 AGENTS.md를 자동으로 만들지 않게 한다
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default withSerwist(nextConfig);
