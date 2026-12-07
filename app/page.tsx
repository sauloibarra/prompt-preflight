import { CheckForm } from "./check-form";
import { example } from "./example";

/**
 * The example verdict carries the freshness marker, which depends on the date
 * rather than on a deploy, so the page is rebuilt hourly (ADR D4).
 */
export const revalidate = 3600;

/**
 * The page is one input, one button and one output area (SPEC section 1).
 *
 * The example is built on the server from the real rules engine, so the first
 * paint shows the instrument with a reading on it and costs nothing.
 */
export default function Home() {
  return <CheckForm example={example} />;
}
