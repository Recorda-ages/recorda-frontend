import { useMutation, useQueryClient } from "@tanstack/react-query";

import { getSessionGeneration } from "@/services/api/sessionLifecycle";

import { profileQueryKey } from "../queryKeys";
import { profileService } from "../services/profileService";
import type { ProfileRead } from "../types";

/** What the cover editor saves: AUTO, up to 4 music images, or a local photo to upload. */
export type CoverChoice =
  { mode: "AUTO" } | { imageUrls: string[]; mode: "MUSIC" } | { mode: "PHOTO"; photoUri: string };

/** Saves the profile cover and writes the result into the profile cache. */
export function useProfileCoverMutation(userId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (choice: CoverChoice) => {
      if (choice.mode === "PHOTO") return profileService.uploadCoverPhoto(choice.photoUri);
      if (choice.mode === "MUSIC") {
        return profileService.updateCover({ image_urls: choice.imageUrls, mode: "MUSIC" });
      }
      return profileService.updateCover({ mode: "AUTO" });
    },
    onMutate: () => ({ generation: getSessionGeneration() }),
    onSuccess: (cover, _choice, context) => {
      // A reply after sign-out must not land in the next account's cache.
      if (context?.generation !== getSessionGeneration()) return;
      queryClient.setQueryData<ProfileRead>(profileQueryKey(userId), (data) =>
        data ? { ...data, cover } : data
      );
    }
  });
}
