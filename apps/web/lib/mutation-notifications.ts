import { toast } from "sonner";

export async function withMutationToast<T>(operation: Promise<T>, successMessage: string): Promise<T> {
  try {
    const result = await operation;
    toast.success(successMessage);
    return result;
  } catch (error) {
    toast.error(error instanceof Error && error.message ? error.message : "Could not complete this action. Please try again.");
    throw error;
  }
}
