import { productName } from "@/lib/config";

/**
 * Placeholder. The page is built in M3 (SPEC section 1).
 * M1 ships the rules engine only, so this exists to prove the build deploys.
 */
export default function Home() {
  return (
    <main>
      <h1>{productName}</h1>
      <p>The rules engine is built. The page arrives in a later milestone.</p>
    </main>
  );
}
