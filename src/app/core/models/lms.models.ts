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
