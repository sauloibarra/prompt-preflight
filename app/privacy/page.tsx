import type { Metadata } from "next";
import { maxPromptChars, productName } from "@/lib/config";

export const metadata: Metadata = {
  title: `What happens to your prompt | ${productName}`,
  description: "What this site does with the prompt you paste, and what it keeps.",
};

export default function Privacy() {
  return (
    <main className="prose">
      <h1>What happens to your prompt</h1>

      <p>
        The prompt you paste is sent to Anthropic&rsquo;s API so that it can be read and rewritten.
        That is the whole reason it leaves your browser. Anthropic&rsquo;s own terms cover what
        happens at their end.
      </p>

      <p>
        This site stores none of it. Your prompt and the rewrite are never written to a database, a
        log line, an analytics event or an error report. There is no account to make, and nothing
        here can be used to work out who you are.
      </p>

      <p>
        Nothing about you is saved between visits except one thing: if you use the light and dark
        switch at the top of the page, your choice is kept in your browser so the page looks the
        same next time. It is the single word &ldquo;light&rdquo; or &ldquo;dark&rdquo;, it stays
        on your device, and it is never sent anywhere.
      </p>

      <h2>What is counted</h2>

      <p>
        Numbers only, with nothing attached to them: how many checks happened today, how often a
        limit was reached, how many errors occurred. They exist so the site can stop itself before
        it runs up a bill, and so that something broken can be noticed.
      </p>

      <h2>What to keep out of the box</h2>

      <p>
        Do not paste passwords, API keys, access tokens, or anything private about someone else.
        Not because this site would keep them, but because a prompt with a secret in it is a prompt
        you should not be sending to anything. Replace the secret with a placeholder before you
        paste. The limit is {maxPromptChars.toLocaleString()} characters, which is long enough for
        a real prompt and short enough to discourage pasting a whole document.
      </p>

      <h2>Who runs this</h2>

      <p>
        {productName} is unofficial. It is not affiliated with, endorsed by, or connected to
        Anthropic. It reads Anthropic&rsquo;s public documentation and gives advice based on it,
        with a link to the source for every recommendation so you can check the advice rather than
        trust it.
      </p>

      <p>
        <a href="/">Back to the check</a>
      </p>
    </main>
  );
}
