import { isDemo } from "@/lib/demo";
import { DemoNote } from "./demo-note";

/** Says that everything is simulated, on a demo server only. */
export function DemoBadge() {
  return isDemo() ? <DemoNote /> : null;
}
