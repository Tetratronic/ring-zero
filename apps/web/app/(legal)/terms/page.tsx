import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The rules for accounts, CTF writeups, teams, and conversations on Ring Zero.",
};

export default function TermsPage() {
  return (
    <>
      <header>
        <h1>Terms of Service</h1>
        <p>Last updated <time dateTime="2026-11-20">November 20, 2026</time></p>
      </header>
      <section>
        <h2>Using Ring Zero</h2>
        <p>
          By using Ring Zero, you agree to these terms. They apply to your
          public profile, posts, team activity, and direct messages. Keep your
          sign-in credentials private and use an account you control.
        </p>
      </section>
      <section>
        <h2>CTFs and security research</h2>
        <p>
          Only test systems you own or have explicit permission to test. A
          challenge listing or a link in a writeup does not give you permission
          to test the linked service. Follow each organizer’s rules on scope,
          team participation, and when you may publish flags or solutions.
        </p>
      </section>
      <section>
        <h2>Your content</h2>
        <p>
          You keep ownership of your original writeups, images, and messages.
          By submitting them, you give Ring Zero permission to store and display
          them to the people you share them with. Share material you have the
          right to use, credit other authors, and remove passwords, access
          tokens, and other people’s personal details before posting.
        </p>
      </section>
      <section>
        <h2>Community conduct and moderation</h2>
        <p>
          Treat other members with respect. Harassment, impersonation, spam,
          attempts to steal credentials, and disruption of the service violate
          these terms. Moderators may remove content or restrict accounts for
          violations. These rules also apply to team invitations and chat.
        </p>
      </section>
      <section>
        <h2>Closing your account</h2>
        <p>
          You can stop using Ring Zero at any time. The{" "}
          <Link href="/privacy">Privacy Policy</Link> explains how to close
          your account and what happens to the information you shared.
        </p>
      </section>
    </>
  );
}
