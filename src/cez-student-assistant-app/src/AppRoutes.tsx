import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth, useCourse, useUI } from "./hooks";
import { AppSplashLoader } from "./components";

import DashboardLayout from "./layouts/DashboardLayout";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import CezLoginPage from "./pages/CezLoginPage";
import HomePage from "./pages/HomePage";
import CoursesPage from "./pages/CoursesPage";
import QuizzesPage from "./pages/QuizzesPage";
import FlashcardsPage from "./pages/FlashcardsPage";
import ChatsPage from "./pages/ChatsPage";
import CourseDetailsPage from "./pages/CourseDetailsPage";
import QuizDetailsPage from "./pages/QuizDetailsPage";
import QuizSolverPage from "./pages/QuizSolverPage";
import PreferencesPage from "./pages/PreferencesPage";
import FlashcardDeckDetailsPage from "./pages/FlashcardDeckDetailsPage";
import FlashcardStudyPage from "./pages/FlashcardStudyPage";
import ChatThreadDetailsPage from "./pages/ChatThreadDetailsPage";

export default function AppRoutes() {
  const { isAuthenticated, isAuthChecking, isCezConnected, lastCezSync, handleLoginSuccess } = useAuth();
  const { courses, handleSyncCourses, createCourse } = useCourse();
  const { syncing, syncProgress, setError } = useUI();

  if (isAuthChecking) {
    return <AppSplashLoader />;
  }

  return (
    <Routes>
      <Route path="/login"     element={isAuthenticated ? <Navigate to="/home" replace /> : <LoginPage     onLoginSuccess={handleLoginSuccess} setError={setError} />} />
      <Route path="/register"  element={isAuthenticated ? <Navigate to="/home" replace /> : <RegisterPage  setError={setError} />} />
      <Route path="/login-cez" element={isAuthenticated ? <Navigate to="/home" replace /> : <CezLoginPage  onLoginSuccess={handleLoginSuccess} setError={setError} />} />

      <Route element={isAuthenticated ? <DashboardLayout /> : <Navigate to="/login" replace />}>
        <Route path="/home"       element={<HomePage />} />
        <Route path="/courses"    element={<CoursesPage courses={courses} syncing={syncing} onSyncCourses={handleSyncCourses} onCreateCourse={createCourse} isCezConnected={isCezConnected} lastCezSync={lastCezSync} syncProgress={syncProgress} />} />
        <Route path="/quizzes"    element={<QuizzesPage />} />
        <Route path="/flashcards" element={<FlashcardsPage />} />
        <Route path="/chats"      element={<ChatsPage />} />
        <Route path="/chats/:id"  element={<ChatThreadDetailsPage />} />
        <Route path="/course/:id" element={<CourseDetailsPage setError={setError} />} />
        <Route path="/quiz/:id"   element={<QuizDetailsPage setError={setError} />} />
        <Route path="/quiz/:id/solve" element={<QuizSolverPage setError={setError} />} />
        <Route path="/quiz/attempt/:attemptId" element={<QuizSolverPage setError={setError} />} />
        <Route path="/flashcards/:id" element={<FlashcardDeckDetailsPage />} />
        <Route path="/flashcards/:id/study" element={<FlashcardStudyPage />} />
        <Route path="/preferences" element={<PreferencesPage />} />
      </Route>

      <Route path="/" element={<Navigate to={isAuthenticated ? "/home" : "/login"} replace />} />
      <Route path="*" element={<Navigate to={isAuthenticated ? "/home" : "/login"} replace />} />
    </Routes>
  );
}
