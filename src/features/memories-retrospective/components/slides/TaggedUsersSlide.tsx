import { useTranslation } from "react-i18next";

import type { RetrospectiveStory } from "../../storyData";
import { SlideFrame } from "./SlideFrame";
import { TrackList } from "./TrackList";

/** Slide 4: os amigos mais marcados nas Recordas do período. */
export function TaggedUsersSlide({
  users
}: Readonly<{ users: RetrospectiveStory["tagged_users"] }>) {
  const { t } = useTranslation();

  return (
    <SlideFrame
      eyebrow={t("retrospective.tagged.eyebrow")}
      subtitle={users.length === 0 ? t("retrospective.tagged.empty") : undefined}
      title={t("retrospective.tagged.title")}
    >
      {users.length > 0 ? (
        <TrackList
          rows={users.map((user) => ({
            detail: t("retrospective.tagged.count", { count: user.tags_count }),
            key: user.user_id,
            name: `@${user.username}`
          }))}
        />
      ) : null}
    </SlideFrame>
  );
}
