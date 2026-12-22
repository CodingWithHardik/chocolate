import { App } from "@/components/App";

export default function Page() {
  return <App login={Boolean(process.env.HACKCLUB_CLIENT_ID)} />;
}
