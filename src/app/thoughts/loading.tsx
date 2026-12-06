import { ThoughtsHeader, ThoughtsLoading } from "./ThoughtsHeader";

export default function Loading() {
  return (
    <div className="site-container mx-auto stitch-narrow pb-20">
      <ThoughtsHeader />
      <ThoughtsLoading />
    </div>
  );
}
