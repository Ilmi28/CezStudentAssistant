import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import Modal from "../ui/Modal";
import { PrimaryButton, SecondaryButton } from "../ui/Button";
import DifficultyControlsGroup from "../ui/DifficultyControlsGroup";
import type { FlashcardDto } from "../../types/flashcardTypes";
import { countByDifficulty } from "../../utils/difficulty";

interface StartFlashcardStudyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStart: (easyCount: number, mediumCount: number, hardCount: number) => void;
  cards: FlashcardDto[];
}

export function StartFlashcardStudyModal({
  isOpen,
  onClose,
  onStart,
  cards,
}: StartFlashcardStudyModalProps) {
  const { t } = useTranslation();

  const {
    easy: easyInDeck,
    medium: mediumInDeck,
    hard: hardInDeck,
  } = countByDifficulty(cards, (card) => card.difficulty);

  const [easyCount, setEasyCount] = useState(easyInDeck);
  const [mediumCount, setMediumCount] = useState(mediumInDeck);
  const [hardCount, setHardCount] = useState(hardInDeck);

  useEffect(() => {
    if (isOpen) {
      setEasyCount(easyInDeck);
      setMediumCount(mediumInDeck);
      setHardCount(hardInDeck);
    }
  }, [isOpen, easyInDeck, mediumInDeck, hardInDeck]);

  const totalSelected = easyCount + mediumCount + hardCount;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (totalSelected === 0) return;
    onStart(easyCount, mediumCount, hardCount);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t("flashcardDetails.startModalTitle")} maxWidth="md">
      <form onSubmit={handleSubmit} className="space-y-5">
        <p className="text-xs text-muted-foreground">
          {t("flashcardDetails.startModalDesc")}
        </p>

        <DifficultyControlsGroup
          easyCount={easyCount}
          mediumCount={mediumCount}
          hardCount={hardCount}
          setEasyCount={setEasyCount}
          setMediumCount={setMediumCount}
          setHardCount={setHardCount}
          totalSelected={totalSelected}
          itemUnitLabel={t("flashcardDetails.cardsUnit")}
          maxPerCategory={Math.max(easyInDeck, mediumInDeck, hardInDeck, 100)}
        />

        <div className="flex justify-end gap-3 pt-4 border-t border-border">
          <SecondaryButton type="button" onClick={onClose}>
            {t("common.cancel")}
          </SecondaryButton>
          <PrimaryButton type="submit" disabled={totalSelected === 0}>
            {t("flashcardDetails.startModalSubmit", { count: totalSelected })}
          </PrimaryButton>
        </div>
      </form>
    </Modal>
  );
}

export default StartFlashcardStudyModal;
