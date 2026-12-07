"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch, extractApiMessage } from "@/lib/api-client";
import { withMutationToast } from "@/lib/mutation-notifications";
import { PROFILE_ENDPOINTS } from "../_lib/profile-config";

type DangerZoneProps = {
  profileName: string;
};

export default function DangerZone({ profileName }: DangerZoneProps) {
  const router = useRouter();
  const [confirmName, setConfirmName] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function deleteProfile() {
    setError(null);
    try {
      await withMutationToast(
        (async () => {
          const response = await apiFetch(PROFILE_ENDPOINTS.me, { method: "DELETE" });
          if (!response.ok) {
            const body = await response.json().catch(() => null);
            throw new Error(extractApiMessage(body, "Could not delete your account."));
          }
        })(),
        "Account deleted.",
      );
      router.push("/login");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete your account.");
    }
  }

  return (
    <Card className="border-destructive/50">
      <CardHeader>
        <CardTitle className="text-destructive">Danger zone</CardTitle>
        <CardDescription>Deleting the Profile cannot be undone.</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <AlertDialog onOpenChange={() => setConfirmName("")}>
          <AlertDialogTrigger render={<Button variant="destructive" />}>
          Delete Profile
         </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete {profileName}?</AlertDialogTitle>
              <AlertDialogDescription>
                Type <strong>{profileName}</strong> to confirm.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <Input value={confirmName} onChange={(e) => setConfirmName(e.target.value)} />
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction disabled={confirmName !== profileName} onClick={deleteProfile}>
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
