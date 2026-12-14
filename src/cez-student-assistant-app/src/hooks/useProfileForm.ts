import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { userService } from "../services";
import type { UserProfileDto } from "../types";

interface ProfileValues {
  userName: string;
  fullName: string;
  email: string;
}

function toValues(profile: UserProfileDto | null, username: string | null): ProfileValues {
  if (profile) {
    return {
      userName: profile.userName || "",
      fullName: profile.fullName || "",
      email: profile.email || "",
    };
  }

  return { userName: username || "", fullName: "", email: "" };
}

export function useProfileForm(
  profile: UserProfileDto | null,
  username: string | null,
  onProfileSaved: (updated: UserProfileDto) => void,
  onUsernameChanged: () => Promise<void>,
  onSuccess: (message: string) => void
) {
  const { t } = useTranslation();

  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<ProfileValues>({ userName: "", fullName: "", email: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const values = isEditing ? draft : toValues(profile, username);

  const startEditing = useCallback(() => {
    setDraft(toValues(profile, username));
    setError(null);
    setIsEditing(true);
  }, [profile, username]);

  const cancelEditing = useCallback(() => {
    setIsEditing(false);
    setError(null);
  }, []);

  const setField = useCallback((field: keyof ProfileValues, value: string) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setError(null);
  }, []);

  const save = useCallback(async () => {
    if (!draft.userName.trim()) {
      setError(t("editProfileModal.emptyUsernameError", "Nazwa użytkownika jest wymagana."));
      return;
    }

    setError(null);
    setSaving(true);

    try {
      const updated = await userService.updateUserProfile({
        userName: draft.userName.trim(),
        fullName: draft.fullName.trim(),
        email: draft.email.trim(),
      });

      onProfileSaved(updated);

      if (draft.userName.trim() !== username) {
        localStorage.setItem("username", draft.userName.trim());
        await onUsernameChanged();
      }

      onSuccess(t("editProfileModal.successMessage", "Profil został pomyślnie zaktualizowany."));
      setIsEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.genericError"));
    } finally {
      setSaving(false);
    }
  }, [draft, onProfileSaved, onSuccess, onUsernameChanged, t, username]);

  return { values, isEditing, saving, error, startEditing, cancelEditing, setField, save };
}
