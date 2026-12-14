import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, Pencil, Trash2 } from "lucide-react";
import {
  AccordionSection,
  ChatThreadCard,
  ConfirmModal,
  CoursePreparationCard,
  EditCourseModal,
  FlashcardDeckCard,
  GenerateFlashcardsModal,
  GenerateQuizModal,
  LoadingScreen,
  QuizCard,
  SecondaryButton,
  UploadFileModal,
} from "../components";
import CourseFileRow from "../components/domain/course/CourseFileRow";
import { useCourseChat } from "../hooks/useCourseChat";
import { useCourseDetails } from "../hooks/useCourseDetails";
import { useNavigate } from "react-router-dom";

interface CourseDetailsPageProps {
  setError: (msg: string) => void;
}

interface DeletionTarget {
  id: string;
  name: string;
}

export default function CourseDetailsPage({ setError }: CourseDetailsPageProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const {
    courseId,
    course,
    files,
    quizzes,
    decks,
    loading,
    updateCourse,
    deleteCourse,
    uploadFile,
    downloadFile,
    deleteFile,
    toggleFileVisibility,
    generateQuiz,
    deleteQuiz,
    generateFlashcards,
    deleteDeck,
    createChatThread,
  } = useCourseDetails(setError);

  const { threads, deleteThread } = useCourseChat(courseId);

  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteCourseModalOpen, setIsDeleteCourseModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isGenerateQuizModalOpen, setIsGenerateQuizModalOpen] = useState(false);
  const [isGenerateFlashcardsModalOpen, setIsGenerateFlashcardsModalOpen] = useState(false);
  const [fileToDelete, setFileToDelete] = useState<DeletionTarget | null>(null);
  const [quizToDelete, setQuizToDelete] = useState<DeletionTarget | null>(null);
  const [deckToDelete, setDeckToDelete] = useState<DeletionTarget | null>(null);

  if (loading || !course) {
    return <LoadingScreen message={t("courseDetails.loadingDetails")} />;
  }

  const isExpanded = (section: string) => expandedSections[section] === true;
  const toggleSection = (section: string) =>
    setExpandedSections((current) => ({ ...current, [section]: !current[section] }));

  const hasVisibleFiles = files.some((file) => !file.isHidden);

  return (
    <div className="w-full space-y-6 pb-8 animate-in fade-in duration-300">
      <div className="sticky top-[57px] sm:top-[61px] md:top-[73px] z-30 bg-background/95 backdrop-blur-md -mx-4 px-4 sm:-mx-6 sm:px-6 py-2.5 sm:py-3 mb-2 sm:mb-4 border-b border-border/50 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
          <SecondaryButton
            type="button"
            onClick={() => navigate("/courses")}
            aria-label={t("courseDetails.backBtn")}
            icon={<ChevronLeft size={22} strokeWidth={2.25} />}
            className="w-10 h-10 p-0 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0"
          />
          <div className="flex flex-col justify-center min-w-0 flex-1">
            {course.isCez && (
              <span className="text-xs font-bold text-primary uppercase tracking-wider self-start mb-1">
                {t("courses.tagCez")}
              </span>
            )}
            <h1 className="text-lg sm:text-xl font-bold text-foreground break-words leading-tight">
              {course.name}
            </h1>
          </div>
        </div>

        {!course.isCez && (
          <div className="flex items-center gap-2.5 w-full sm:w-auto shrink-0">
            <SecondaryButton
              type="button"
              onClick={() => setIsEditModalOpen(true)}
              icon={<Pencil size={15} strokeWidth={2.25} />}
              className="py-2.5 px-3.5 text-xs font-semibold flex-1 sm:flex-initial justify-center"
            >
              {t("quizDetails.editBtn")}
            </SecondaryButton>
            <SecondaryButton
              type="button"
              onClick={() => setIsDeleteCourseModalOpen(true)}
              icon={<Trash2 size={15} strokeWidth={2.25} className="text-rose-400" />}
              className="py-2.5 px-3.5 text-xs font-semibold flex-1 sm:flex-initial justify-center"
            >
              {t("courses.deleteCourseBtn")}
            </SecondaryButton>
          </div>
        )}
      </div>

      <CoursePreparationCard course={course} />

      <AccordionSection
        title={t("courseDetails.filesTitle")}
        count={files.length}
        isExpanded={isExpanded("files")}
        onToggle={() => toggleSection("files")}
        onAddClick={() => setIsUploadModalOpen(true)}
        addTitle={t("courseDetails.uploadTitle")}
        emptyText={t("courseDetails.noFiles")}
      >
        <div className="space-y-2">
          {files.map((file) => (
            <CourseFileRow
              key={file.id}
              file={file}
              canDelete={!course.isCez}
              onToggleVisibility={() => toggleFileVisibility(file.id)}
              onDownload={() => downloadFile(file.id, file.displayName)}
              onDelete={() => setFileToDelete({ id: file.id, name: file.displayName })}
            />
          ))}
        </div>
      </AccordionSection>

      <AccordionSection
        title={t("courseDetails.quizzesTitle")}
        count={quizzes.length}
        isExpanded={isExpanded("quizzes")}
        onToggle={() => toggleSection("quizzes")}
        onAddClick={() => setIsGenerateQuizModalOpen(true)}
        addTitle={t("courseDetails.generateTitle")}
        emptyText={t("quizzes.noQuizzesShort", "Brak quizów")}
      >
        <div className="space-y-1.5 sm:space-y-2">
          {quizzes.map((quiz, index) => (
            <QuizCard
              key={quiz.id}
              quiz={quiz}
              index={index + 1}
              showCourseName={false}
              onDelete={() => setQuizToDelete({ id: quiz.id, name: quiz.name })}
            />
          ))}
        </div>
      </AccordionSection>

      <AccordionSection
        title={t("chat.title")}
        count={threads.length}
        isExpanded={isExpanded("chat")}
        onToggle={() => toggleSection("chat")}
        onAddClick={createChatThread}
        addTitle={t("chat.newThreadBtn", "Nowy wątek")}
        emptyText={t("chat.noThreadsShort", "Brak czatów")}
      >
        <div className="space-y-1.5 sm:space-y-2">
          {threads.map((thread, index) => (
            <ChatThreadCard
              key={thread.id}
              thread={thread}
              index={index + 1}
              showCourseName={false}
              onDelete={(e) => {
                e.stopPropagation();
                deleteThread(thread.id);
              }}
            />
          ))}
        </div>
      </AccordionSection>

      <AccordionSection
        title="Fiszki"
        count={decks.length}
        isExpanded={isExpanded("flashcards")}
        onToggle={() => toggleSection("flashcards")}
        onAddClick={() => setIsGenerateFlashcardsModalOpen(true)}
        addTitle="Wygeneruj fiszki"
        emptyText={t("flashcards.noCourseDecksShort", "Brak fiszek")}
      >
        <div className="space-y-1.5 sm:space-y-2">
          {decks.map((deck, index) => (
            <FlashcardDeckCard
              key={deck.id}
              deck={deck}
              index={index + 1}
              showCourseName={false}
              onDelete={() => setDeckToDelete({ id: deck.id, name: deck.name })}
            />
          ))}
        </div>
      </AccordionSection>

      <EditCourseModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        onSubmit={updateCourse}
        initialName={course.name}
        initialDescription={course.description}
      />

      <ConfirmModal
        isOpen={isDeleteCourseModalOpen}
        onClose={() => setIsDeleteCourseModalOpen(false)}
        onConfirm={deleteCourse}
        title={t("courses.deleteCourseModalTitle")}
        message={t("courses.deleteCourseConfirmMsg")}
        confirmBtnText={t("courses.deleteCourseBtn")}
        isDestructive
      />

      <ConfirmModal
        isOpen={!!fileToDelete}
        onClose={() => setFileToDelete(null)}
        onConfirm={async () => {
          if (fileToDelete) {
            await deleteFile(fileToDelete.id);
          }
          setFileToDelete(null);
        }}
        title={t("courseDetails.deleteFileModalTitle")}
        message={t("courseDetails.deleteFileConfirmMsg")}
        confirmBtnText={t("courseDetails.deleteFileBtn")}
        isDestructive
      />

      <ConfirmModal
        isOpen={!!quizToDelete}
        onClose={() => setQuizToDelete(null)}
        onConfirm={async () => {
          if (quizToDelete) {
            await deleteQuiz(quizToDelete.id);
          }
          setQuizToDelete(null);
        }}
        title="Usuń quiz"
        message={`Czy na pewno chcesz usunąć quiz "${quizToDelete?.name || ""}"?`}
        confirmBtnText="Usuń quiz"
        isDestructive
      />

      <ConfirmModal
        isOpen={!!deckToDelete}
        onClose={() => setDeckToDelete(null)}
        onConfirm={async () => {
          if (deckToDelete) {
            await deleteDeck(deckToDelete.id);
          }
          setDeckToDelete(null);
        }}
        title="Usuń talię fiszek"
        message={`Czy na pewno chcesz usunąć talię fiszek "${deckToDelete?.name || ""}"?`}
        confirmBtnText="Usuń talię"
        isDestructive
      />

      <UploadFileModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onSubmit={uploadFile}
      />

      <GenerateQuizModal
        isOpen={isGenerateQuizModalOpen}
        onClose={() => setIsGenerateQuizModalOpen(false)}
        onSubmit={generateQuiz}
        hasFiles={hasVisibleFiles}
        courseId={courseId}
      />

      <GenerateFlashcardsModal
        isOpen={isGenerateFlashcardsModalOpen}
        onClose={() => setIsGenerateFlashcardsModalOpen(false)}
        onSubmit={generateFlashcards}
        hasFiles={hasVisibleFiles}
        courseId={courseId}
      />
    </div>
  );
}
