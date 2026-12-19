export type UserRole = 'student' | 'instructor' | 'admin';
export type UserStatus = 'pending' | 'active' | 'deactivated';

export interface User {
  id: number;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  avatarUrl: string;
  bio: string;
  createdAt?: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  icon: string;
  description: string;
  courseCount: number;
}

export interface CourseSummary {
  id: number;
  title: string;
  slug: string;
  description: string;
  categoryId: number | null;
  categoryName: string;
  categorySlug: string;
  instructorId: number;
  instructorName: string;
  level: 'beginner' | 'intermediate' | 'advanced' | 'all';
  durationWeeks: number;
  price: number;
  thumbnailUrl: string;
  published: boolean;
  status: 'draft' | 'published' | 'archived';
  lessonCount: number;
  studentCount: number;
  averageRating: number;
  reviewCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CourseReview {
  id: number;
  courseId: number;
  courseTitle?: string;
  studentId: number;
  studentName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface HomePayload {
  stats: {
    totalStudents: number;
    totalCourses: number;
    totalInstructors: number;
    satisfactionRate: number;
  };
  categories: Category[];
  featuredCourses: CourseSummary[];
  recentReviews: CourseReview[];
}

export interface PaginatedCourses {
  items: CourseSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CourseQueryParams {
  search?: string;
  category?: string;
  level?: string;
  price?: 'all' | 'free' | 'paid';
  minRating?: number;
  instructorId?: number;
  sort?: 'newest' | 'popular' | 'rating' | 'price_asc' | 'price_desc';
  page?: number;
  limit?: number;
}

export interface LoginPayload {
  identifier: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  username: string;
  email: string;
  password: string;
  role: 'student' | 'instructor';
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface RegisterResponse {
  message: string;
  user: User;
}

export interface ApiErrorResponse {
  error?: {
    code?: string;
    message?: string;
    details?: Array<{ path: string; message: string }>;
  };
}

export interface CourseInstructorProfile {
  id: number;
  name: string;
  bio: string;
  courseCount: number;
}

export interface CourseDetailCourse extends CourseSummary {
  instructor: CourseInstructorProfile;
}

export interface CourseLessonPreview {
  id: number;
  courseId: number;
  moduleId: number | null;
  title: string;
  materialType: 'video' | 'reading' | 'multimedia' | 'attachment' | string;
  durationMinutes: number;
  position: number;
  isPreview: boolean;
}

export interface CourseModule {
  id: number;
  courseId: number;
  title: string;
  description: string;
  position: number;
  lessons: CourseLessonPreview[];
}

export interface CourseEnrollmentSummary {
  progress: number;
  status: 'in_progress' | 'completed';
  enrolledAt: string;
  completedAt: string | null;
}

export interface CourseDetailPayload {
  course: CourseDetailCourse;
  curriculum: CourseModule[];
  ungroupedLessons: CourseLessonPreview[];
  reviews: CourseReview[];
  isEnrolled: boolean;
  enrollment: CourseEnrollmentSummary | null;
}

export interface CourseReviewsPayload {
  averageRating: number;
  totalReviews: number;
  breakdown: Record<number, number>;
  reviews: CourseReview[];
}

export interface CourseDiscussion {
  id: number;
  courseId: number;
  lessonId: number | null;
  userId: number;
  userName: string;
  userRole: UserRole;
  parentId: number | null;
  content: string;
  createdAt: string;
}

export interface StudentDashboardKpis {
  enrolledCount: number;
  inProgressCount: number;
  completedCount: number;
  averageGrade: number | null;
}

export interface EnrolledCourseItem {
  id: number;
  title: string;
  slug: string;
  thumbnailUrl: string;
  level: string;
  durationWeeks: number;
  categoryName: string;
  instructorName: string;
  progress: number;
  status: 'in_progress' | 'completed';
  enrolledAt: string;
  completedAt: string | null;
  averageGrade: number | null;
}

export interface UpcomingDeadlineItem {
  id: number;
  type: 'assignment' | 'assessment';
  title: string;
  dueDate: string | null;
  maxPoints: number;
  courseId: number;
  courseTitle: string;
}

export interface RecentGradeItem {
  id: number;
  type: 'assignment' | 'assessment';
  title: string;
  courseTitle: string;
  score: number;
  maxScore: number;
  feedback: string;
  gradedAt: string;
}

export interface StudentDashboardPayload {
  kpis: StudentDashboardKpis;
  enrolledCourses: EnrolledCourseItem[];
  upcomingDeadlines: UpcomingDeadlineItem[];
  recentGrades: RecentGradeItem[];
}

export interface StudentCourseGradeAssignment {
  assignmentId: number;
  title: string;
  maxPoints: number;
  status: string | null;
  score: number | null;
  feedback: string | null;
  gradedAt: string | null;
}

export interface StudentCourseGradeAssessment {
  assessmentId: number;
  title: string;
  status: string | null;
  score: number | null;
  maxScore: number | null;
  feedback: string | null;
  gradedAt: string | null;
}

export interface StudentCourseGrades {
  courseId: number;
  courseTitle: string;
  progress: number;
  status: string;
  courseAverage: number | null;
  assignments: StudentCourseGradeAssignment[];
  assessments: StudentCourseGradeAssessment[];
}

export interface StudentGradesPayload {
  overallAverage: number | null;
  courses: StudentCourseGrades[];
}

export interface LessonAttachment {
  id: number;
  lessonId: number;
  fileName: string;
  fileUrl: string;
  fileSizeBytes: number;
  mimeType: string;
}

export interface LearningLesson {
  id: number;
  courseId: number;
  moduleId: number | null;
  title: string;
  materialType: 'video' | 'reading' | 'multimedia' | 'attachment' | string;
  content: string;
  mediaUrl: string;
  durationMinutes: number;
  position: number;
  completed: boolean;
  attachments: LessonAttachment[];
}

export interface LearningModule {
  id: number;
  courseId: number;
  title: string;
  description: string;
  position: number;
  lessons: LearningLesson[];
}

export interface LearningAssignmentItem {
  id: number;
  moduleId: number | null;
  title: string;
  instructions: string;
  dueDate: string | null;
  maxPoints: number;
  allowedFileTypes: string;
  submissionId: number | null;
  submissionStatus: string | null;
  submissionScore: number | null;
}

export interface LearningAssessmentItem {
  id: number;
  moduleId: number | null;
  title: string;
  description: string;
  timeLimitMinutes: number;
  passingScore: number;
  dueDate: string | null;
  latestStatus: string | null;
  latestScore: number | null;
  latestMaxScore: number | null;
  attemptsCount?: number;
}

export interface CourseLearningPayload {
  course: {
    id: number;
    title: string;
    slug: string;
    description: string;
    level: string;
    durationWeeks: number;
    instructorName: string;
    categoryName: string | null;
  };
  enrollment: {
    progress: number;
    status: 'in_progress' | 'completed';
    completedLessons: number;
    totalLessons: number;
    enrolledAt: string;
    completedAt: string | null;
  };
  modules: LearningModule[];
  ungroupedLessons: LearningLesson[];
  assignments: LearningAssignmentItem[];
  assessments: LearningAssessmentItem[];
}

export interface LessonCompleteResponse {
  lessonId: number;
  courseId: number;
  completed: boolean;
  completedLessons: number;
  totalLessons: number;
  courseProgress: number;
  enrollmentStatus: 'in_progress' | 'completed';
}

export interface StudentAssignmentSummary {
  id: number;
  courseId: number;
  courseTitle: string;
  moduleId: number | null;
  title: string;
  instructions: string;
  dueDate: string | null;
  maxPoints: number;
  allowedFileTypes: string;
  submissionId: number | null;
  submissionStatus: string | null;
  score: number | null;
  feedback: string | null;
  fileName: string | null;
  fileUrl: string | null;
  submittedAt: string | null;
  gradedAt: string | null;
}

export interface AssignmentDetail {
  id: number;
  courseId: number;
  courseTitle: string;
  moduleId: number | null;
  title: string;
  instructions: string;
  dueDate: string | null;
  maxPoints: number;
  allowedFileTypes: string;
  createdAt: string;
}

export interface AssignmentSubmission {
  id: number;
  assignmentId: number;
  studentId: number;
  submissionText: string;
  fileName: string;
  fileUrl: string;
  status: 'submitted' | 'graded' | string;
  score: number | null;
  feedback: string;
  submittedAt: string;
  gradedAt: string | null;
}

export interface StudentAssignmentDetailPayload {
  assignment: AssignmentDetail;
  submission: AssignmentSubmission | null;
}

export interface StudentAssessmentSummary {
  id: number;
  courseId: number;
  courseTitle: string;
  moduleId: number | null;
  title: string;
  description: string;
  timeLimitMinutes: number;
  passingScore: number;
  dueDate: string | null;
  questionCount: number;
  totalPoints: number;
  latestStatus: string | null;
  latestScore: number | null;
  latestMaxScore: number | null;
  attemptsCount?: number;
}

export interface AssessmentQuestion {
  id: number;
  prompt: string;
  questionType: 'mcq' | 'true_false' | 'short_answer';
  options: string[];
  points: number;
  position: number;
}

export interface AssessmentAttempt {
  id: number;
  assessmentId?: number;
  studentId?: number;
  score: number | null;
  maxScore: number;
  status: 'submitted' | 'graded' | string;
  feedback: string;
  startedAt: string;
  submittedAt: string;
  gradedAt: string | null;
}

export interface StudentAssessmentDetailPayload {
  assessment: {
    id: number;
    courseId: number;
    courseTitle: string;
    moduleId: number | null;
    title: string;
    description: string;
    timeLimitMinutes: number;
    passingScore: number;
    dueDate: string | null;
    published: number | boolean;
  };
  questions: AssessmentQuestion[];
  attempts: AssessmentAttempt[];
}

export interface InstructorDashboardCourse {
  id: number;
  title: string;
  slug: string;
  status: string;
  published: boolean;
  level: string;
  price: number;
  createdAt: string;
  categoryName: string | null;
  studentCount: number;
  averageProgress: number;
  pendingAssignments: number;
  pendingAssessments: number;
  pendingCount: number;
}

export interface InstructorDashboardPayload {
  kpis: {
    activeCourses: number;
    draftCourses: number;
    totalStudents: number;
    pendingGrading: number;
    averageEngagement: number;
  };
  courses: InstructorDashboardCourse[];
}

export interface InstructorCourseLesson {
  id: number;
  courseId: number;
  moduleId: number | null;
  title: string;
  materialType: 'video' | 'reading' | 'multimedia' | 'attachment';
  content: string;
  mediaUrl: string;
  durationMinutes: number;
  position: number;
  isPreview: boolean;
  attachments: Array<{
    id: number;
    lessonId: number;
    fileName: string;
    fileUrl: string;
    fileSizeBytes: number;
    mimeType: string;
  }>;
}

export interface InstructorCourseModule {
  id: number;
  courseId: number;
  title: string;
  description: string;
  position: number;
  lessons: InstructorCourseLesson[];
}

export interface InstructorAssignment {
  id: number;
  courseId: number;
  moduleId: number | null;
  title: string;
  instructions: string;
  dueDate: string | null;
  maxPoints: number;
  allowedFileTypes: string;
}

export interface InstructorAssessment {
  id: number;
  courseId: number;
  moduleId: number | null;
  title: string;
  description: string;
  timeLimitMinutes: number;
  passingScore: number;
  dueDate: string | null;
  published: boolean;
  questions: Array<{
    id: number;
    prompt: string;
    questionType: 'mcq' | 'true_false' | 'short_answer';
    options: string[];
    correctAnswer: string;
    points: number;
    position: number;
  }>;
}

export interface InstructorAssessmentQuestionWrite {
  prompt: string;
  questionType: 'mcq' | 'true_false' | 'short_answer';
  options: string[];
  correctAnswer: string;
  points: number;
  position?: number;
}

export interface InstructorAssessmentWrite {
  moduleId: number | null;
  title: string;
  description: string;
  timeLimitMinutes: number;
  passingScore: number;
  dueDate: string | null;
  published: boolean;
  questions: InstructorAssessmentQuestionWrite[];
}

export interface InstructorCourseDetail {
  course: {
    id: number;
    title: string;
    slug: string;
    description: string;
    categoryId: number | null;
    instructorId: number;
    level: 'beginner' | 'intermediate' | 'advanced' | 'all';
    durationWeeks: number;
    price: number;
    thumbnailUrl: string;
    published: boolean;
    status: 'draft' | 'published' | 'archived';
    createdAt: string;
    updatedAt: string;
  };
  modules: InstructorCourseModule[];
  ungroupedLessons: InstructorCourseLesson[];
  assignments: InstructorAssignment[];
  assessments: InstructorAssessment[];
}

export interface InstructorCourseWrite {
  title: string;
  description: string;
  categoryId: number | null;
  instructorId?: number;
  level: 'beginner' | 'intermediate' | 'advanced' | 'all';
  durationWeeks: number;
  price: number;
  thumbnailUrl?: string;
  status: 'draft' | 'published';
}

export interface InstructorSubmission {
  id: number;
  submissionType: 'assignment' | 'assessment';
  itemId: number;
  itemTitle: string;
  courseId: number;
  courseTitle: string;
  studentId: number;
  studentName: string;
  studentEmail: string;
  studentProgress: number;
  submissionText?: string;
  answersJson?: string;
  fileName: string;
  fileUrl: string;
  status: string;
  score: number | null;
  maxScore: number;
  feedback: string;
  submittedAt: string | null;
  gradedAt: string | null;
}

export interface InstructorCourseProgress {
  courseId: number;
  courseTitle: string;
  totalStudents: number;
  totalLessons: number;
  averageProgress: number;
  completedStudents: number;
  students: Array<{
    studentId: number;
    name: string;
    email: string;
    progress: number;
    status: string;
    enrolledAt: string;
    completedAt: string | null;
    completedLessons: number;
    assignmentsSubmitted: number;
  }>;
}

export interface AssessmentBreakdownItem {
  questionId: number;
  prompt: string;
  submittedAnswer: string;
  isCorrect: boolean | null;
  pointsEarned: number | null;
  maxPoints: number;
}

export interface AssessmentSubmitResponse {
  attempt: AssessmentAttempt;
  percentage: number | null;
  passed: boolean | null;
  breakdown: AssessmentBreakdownItem[];
}
