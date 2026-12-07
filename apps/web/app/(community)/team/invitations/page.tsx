import InviteList from "@/components/invite_lists";

export default function InvitationsPage() {
  return (
    <main className="space-y-4 px-4 py-7 sm:px-6">
      <h2 className="text-xl font-semibold">Team invitations</h2>
      <InviteList />
    </main>
  );
}
