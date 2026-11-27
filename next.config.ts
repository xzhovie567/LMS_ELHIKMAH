import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  env: {
    NEXT_PUBLIC_SUPABASE_URL: "https://fkufqwqamirixobzrinb.supabase.co",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_5NJZI5eOclFyZDkkjmF2zw_QKOGMUSU",
  },
};

export default nextConfig;
