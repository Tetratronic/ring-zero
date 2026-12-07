import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Ring Zero uses account information, community activity, and cookies, and how to manage your data.",
};

export default function PrivacyPage() {
  return (
    <>
      <header>
        <h1>Privacy Policy</h1>
        <p>Last updated <time dateTime="2026-12-02">December 2, 2026</time></p>
      </header>
      <section>
        <h2>Your account</h2>
        <p>
          When you register with an email address, Ring Zero stores your email,
          username, and a hash of your password. We use your email to verify
          your account and send password reset links through our email provider.
          If you sign in with GitHub, we use your GitHub account ID and username
          to create or recognize your Ring Zero account. If you enable
          two-factor authentication, we store an encrypted authenticator secret
          and hashes of your single-use recovery codes.
        </p>
      </section>
      <section>
        <h2>What you share with others</h2>
        <p>
          Your profile can show your photo, bio, country, skills, and links you
          choose to add. Other people can find your profile and see the posts,
          writeups, comments, and images you publish. We store team memberships,
          invitations, likes, friend requests, and blocks so those features work.
        </p>
        <p>
          When you send a direct message, we store its text, sender, and time
          so the conversation participants can read their history. We also
          record which messages participants have read.
        </p>
      </section>
      <section>
        <h2>Cookies and sign-in</h2>
        <p>
          Ring Zero uses cookies to recognize your session. The access cookie
          lasts 15 minutes, a refresh cookie can renew your session for up to
          30 days, and a session-hint cookie helps detect active sessions across
          reloads. Signing out clears them from your browser. When two-factor
          authentication is enabled, a 5-minute challenge cookie is used during
          sign-in verification. GitHub sign-in uses a temporary cookie to verify
          the sign-in request.
        </p>
      </section>
      <section>
        <h2>Managing and deleting your data</h2>
        <p>
          We keep your account and profile while your account is open. After
          signing in, you can review and update your details in{" "}
          <Link href="/profile/settings">Profile settings</Link>. To close your
          account, choose <strong>Delete Profile</strong> in the Danger zone.
          If you own a team, transfer ownership or delete the team first.
          Deleting your account also removes its posts and comments. Copies
          other people have saved or shared may remain with them.
        </p>
      </section>
    </>
  );
}
