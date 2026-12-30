import { PageLoader } from "../../components/ui/page-loader";

export default function AdminLoading() {
  return <PageLoader label="Loading workspace..." fullScreen={false} delayMs={200} />;
}
