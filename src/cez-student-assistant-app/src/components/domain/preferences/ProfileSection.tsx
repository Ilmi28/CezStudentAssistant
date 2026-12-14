import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Pencil } from "lucide-react";
import { Alert } from "../../ui/Alert";
import { PrimaryButton, SecondaryButton } from "../../ui/Button";
import Input from "../../ui/Input";
import { Flex } from "../../ui/LayoutPrimitives";
import PreferencesSection from "./PreferencesSection";
import type { useProfileForm } from "../../../hooks/useProfileForm";

interface ProfileSectionProps {
  form: ReturnType<typeof useProfileForm>;
}

export default function ProfileSection({ form }: ProfileSectionProps) {
  const { t } = useTranslation();
  const { values, isEditing, saving, error, startEditing, cancelEditing, setField, save } = form;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    save();
  };

  return (
    <PreferencesSection
      title={t("preferences.profileSection")}
      action={
        !isEditing && (
          <SecondaryButton type="button" size="sm" icon={<Pencil size={14} />} onClick={startEditing}>
            {t("common.edit", "Edytuj")}
          </SecondaryButton>
        )
      }
    >
      <form onSubmit={onSubmit} className="space-y-4 py-1">
        <Alert message={error} />

        <Input
          label={t("editProfileModal.username", "Nazwa użytkownika")}
          value={values.userName}
          readOnly={!isEditing}
          onChange={(e) => setField("userName", e.target.value)}
        />

        <Input
          label={t("editProfileModal.fullName", "Imię i nazwisko")}
          value={values.fullName}
          readOnly={!isEditing}
          onChange={(e) => setField("fullName", e.target.value)}
        />

        <Input
          type="email"
          label={t("editProfileModal.email", "Adres e-mail")}
          value={values.email}
          readOnly={!isEditing}
          onChange={(e) => setField("email", e.target.value)}
        />

        {isEditing && (
          <Flex justify="end" gap={3} className="pt-2 animate-in fade-in duration-150">
            <SecondaryButton type="button" onClick={cancelEditing}>
              {t("common.cancel", "Anuluj")}
            </SecondaryButton>
            <PrimaryButton type="submit" loading={saving}>
              {t("common.save", "Zapisz")}
            </PrimaryButton>
          </Flex>
        )}
      </form>
    </PreferencesSection>
  );
}
