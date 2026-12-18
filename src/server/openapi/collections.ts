import { OPENAPI_SCHEMAS } from './schemas';

export type CollectionName = 'auth' | 'catalog' | 'students' | 'instructors' | 'admins';

export const COLLECTION_NAMES: CollectionName[] = ['auth', 'catalog', 'students', 'instructors', 'admins'];

type PathItemObject = Record<string, Record<string, unknown>>;

const idParam = (name: string, description: string) => ({
  name,
  in: 'path',
  required: true,
  schema: { type: 'integer', minimum: 1 },
  description,
});

const jsonContent = (schema: Record<string, unknown>) => ({
  'application/json': { schema },
});

const errorResponses = {
  400: { description: 'Validation or bad request error', content: jsonContent({ $ref: '#/components/schemas/ErrorResponse' }) },
  401: { description: 'Unauthorized', content: jsonContent({ $ref: '#/components/schemas/ErrorResponse' }) },
  403: { description: 'Forbidden', content: jsonContent({ $ref: '#/components/schemas/ErrorResponse' }) },
  404: { description: 'Not found', content: jsonContent({ $ref: '#/components/schemas/ErrorResponse' }) },
};

const bearerSec = [{ bearerAuth: [] }];

export const COLLECTION_DEFINITIONS: Record<
  CollectionName,
  {
    title: string;
    description: string;
    tags: Array<{ name: string; description: string }>;
    paths: Record<string, PathItemObject>;
  }
> = {
  auth: {
    title: 'LearnSphere LMS — Auth & Profile API',
    description: 'User registration (student/instructor), JWT login, logout, profile management, and health check.',
    tags: [
      { name: 'Health', description: 'Service health check' },
      { name: 'Auth', description: 'Authentication and user profile' },
    ],
    paths: {
      '/api/health': {
        get: {
          tags: ['Health'],
          summary: 'Health check',
          responses: {
            200: {
              description: 'API is healthy',
              content: jsonContent({
                type: 'object',
                properties: {
                  status: { type: 'string' },
                  service: { type: 'string' },
                  timestamp: { type: 'string' },
                },
              }),
            },
          },
        },
      },
      '/api/auth/register': {
        post: {
          tags: ['Auth'],
          summary: 'Register a student or instructor account (pending admin approval)',
          requestBody: { required: true, content: jsonContent({ $ref: '#/components/schemas/RegisterRequest' }) },
          responses: {
            201: {
              description: 'Registered (pending approval)',
              content: jsonContent({
                type: 'object',
                properties: {
                  message: { type: 'string' },
                  user: { $ref: '#/components/schemas/User' },
                },
              }),
            },
            400: errorResponses[400],
            409: { description: 'Email or username already exists', content: jsonContent({ $ref: '#/components/schemas/ErrorResponse' }) },
          },
        },
      },
      '/api/auth/login': {
        post: {
          tags: ['Auth'],
          summary: 'Authenticate user and return JWT bearer token',
          requestBody: { required: true, content: jsonContent({ $ref: '#/components/schemas/LoginRequest' }) },
          responses: {
            200: { description: 'Authenticated', content: jsonContent({ $ref: '#/components/schemas/AuthResponse' }) },
            401: errorResponses[401],
            403: errorResponses[403],
          },
        },
      },
      '/api/auth/logout': {
        post: {
          tags: ['Auth'],
          summary: 'Log out current session',
          responses: {
            200: { description: 'Logged out', content: jsonContent({ $ref: '#/components/schemas/MessageResponse' }) },
          },
        },
      },
      '/api/auth/me': {
        get: {
          tags: ['Auth'],
          summary: 'Get authenticated user profile',
          security: bearerSec,
          responses: {
            200: { description: 'User profile', content: jsonContent({ type: 'object', properties: { user: { $ref: '#/components/schemas/User' } } }) },
            401: errorResponses[401],
          },
        },
        patch: {
          tags: ['Auth'],
          summary: 'Update authenticated user profile',
          security: bearerSec,
          requestBody: { required: true, content: jsonContent({ $ref: '#/components/schemas/UpdateProfileRequest' }) },
          responses: {
            200: { description: 'Updated profile', content: jsonContent({ type: 'object', properties: { user: { $ref: '#/components/schemas/User' } } }) },
            400: errorResponses[400],
            401: errorResponses[401],
          },
        },
      },
      '/api/auth/change-password': {
        post: {
          tags: ['Auth'],
          summary: 'Change current user password',
          security: bearerSec,
          requestBody: { required: true, content: jsonContent({ $ref: '#/components/schemas/ChangePasswordRequest' }) },
          responses: {
            200: { description: 'Password updated', content: jsonContent({ $ref: '#/components/schemas/MessageResponse' }) },
            400: errorResponses[400],
            401: errorResponses[401],
          },
        },
      },
    },
  },

  catalog: {
    title: 'LearnSphere LMS — Public Catalog, Reviews & Q&A API',
    description: 'Home aggregates, categories, published course listing, course details/curriculum, reviews, and Q&A discussions.',
    tags: [
      { name: 'Catalog', description: 'Public course catalog and categories' },
      { name: 'Reviews & Discussions', description: 'Course ratings and Q&A threads' },
    ],
    paths: {
      '/api/home': {
        get: {
          tags: ['Catalog'],
          summary: 'Get home page stats, categories, featured courses, and recent reviews',
          responses: {
            200: {
              description: 'Home payload',
              content: jsonContent({
                type: 'object',
                properties: {
                  stats: { type: 'object' },
                  categories: { type: 'array', items: { $ref: '#/components/schemas/Category' } },
                  featuredCourses: { type: 'array', items: { $ref: '#/components/schemas/CourseSummary' } },
                  recentReviews: { type: 'array', items: { $ref: '#/components/schemas/CourseReview' } },
                },
              }),
            },
          },
        },
      },
      '/api/categories': {
        get: {
          tags: ['Catalog'],
          summary: 'List all course categories',
          responses: {
            200: {
              description: 'Categories list',
              content: jsonContent({
                type: 'object',
                properties: { categories: { type: 'array', items: { $ref: '#/components/schemas/Category' } } },
              }),
            },
          },
        },
      },
      '/api/courses': {
        get: {
          tags: ['Catalog'],
          summary: 'Search, filter, and paginate published courses',
          parameters: [
            { name: 'search', in: 'query', schema: { type: 'string' } },
            { name: 'category', in: 'query', schema: { type: 'string' } },
            { name: 'level', in: 'query', schema: { type: 'string', enum: ['beginner', 'intermediate', 'advanced', 'all'] } },
            { name: 'price', in: 'query', schema: { type: 'string', enum: ['all', 'free', 'paid'] } },
            { name: 'minRating', in: 'query', schema: { type: 'number', minimum: 0, maximum: 5 } },
            { name: 'instructorId', in: 'query', schema: { type: 'integer' } },
            { name: 'sort', in: 'query', schema: { type: 'string', enum: ['newest', 'popular', 'rating', 'price_asc', 'price_desc'] } },
            { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 12 } },
          ],
          responses: {
            200: {
              description: 'Paginated published courses',
              content: jsonContent({
                type: 'object',
                properties: {
                  items: { type: 'array', items: { $ref: '#/components/schemas/CourseSummary' } },
                  pagination: { type: 'object' },
                },
              }),
            },
          },
        },
      },
      '/api/courses/{courseId}': {
        get: {
          tags: ['Catalog'],
          summary: 'Get published course details, curriculum, reviews, and optional enrollment state',
          parameters: [idParam('courseId', 'Course ID')],
          responses: {
            200: {
              description: 'Course single view',
              content: jsonContent({
                type: 'object',
                properties: {
                  course: { $ref: '#/components/schemas/CourseSummary' },
                  curriculum: { type: 'array', items: { $ref: '#/components/schemas/Module' } },
                  reviews: { type: 'array', items: { $ref: '#/components/schemas/CourseReview' } },
                  isEnrolled: { type: 'boolean' },
                },
              }),
            },
            404: errorResponses[404],
          },
        },
      },
      '/api/courses/{courseId}/reviews': {
        get: {
          tags: ['Reviews & Discussions'],
          summary: 'List reviews and rating breakdown for a course',
          parameters: [idParam('courseId', 'Course ID')],
          responses: {
            200: {
              description: 'Course reviews',
              content: jsonContent({
                type: 'object',
                properties: {
                  averageRating: { type: 'number' },
                  totalReviews: { type: 'integer' },
                  reviews: { type: 'array', items: { $ref: '#/components/schemas/CourseReview' } },
                },
              }),
            },
            404: errorResponses[404],
          },
        },
        post: {
          tags: ['Reviews & Discussions'],
          summary: 'Submit or update a course review (enrolled student)',
          security: bearerSec,
          parameters: [idParam('courseId', 'Course ID')],
          requestBody: {
            required: true,
            content: jsonContent({
              type: 'object',
              required: ['rating'],
              properties: {
                rating: { type: 'integer', minimum: 1, maximum: 5 },
                comment: { type: 'string' },
              },
            }),
          },
          responses: {
            201: { description: 'Review saved', content: jsonContent({ type: 'object', properties: { review: { $ref: '#/components/schemas/CourseReview' } } }) },
            403: errorResponses[403],
          },
        },
      },
      '/api/courses/{courseId}/discussions': {
        get: {
          tags: ['Reviews & Discussions'],
          summary: 'List Q&A discussions for a course or lesson',
          parameters: [
            idParam('courseId', 'Course ID'),
            { name: 'lessonId', in: 'query', schema: { type: 'integer' } },
          ],
          responses: {
            200: {
              description: 'Discussion threads',
              content: jsonContent({
                type: 'object',
                properties: { discussions: { type: 'array', items: { $ref: '#/components/schemas/Discussion' } } },
              }),
            },
          },
        },
        post: {
          tags: ['Reviews & Discussions'],
          summary: 'Post a Q&A question or reply',
          security: bearerSec,
          parameters: [idParam('courseId', 'Course ID')],
          requestBody: {
            required: true,
            content: jsonContent({
              type: 'object',
              required: ['content'],
              properties: {
                lessonId: { type: ['integer', 'null'] },
                parentId: { type: ['integer', 'null'] },
                content: { type: 'string' },
              },
            }),
          },
          responses: {
            201: { description: 'Discussion created', content: jsonContent({ type: 'object', properties: { discussion: { $ref: '#/components/schemas/Discussion' } } }) },
            401: errorResponses[401],
          },
        },
      },
    },
  },

  students: {
    title: 'LearnSphere LMS — Student Space API',
    description: 'Student dashboard, enrolled courses, learning workspace, lesson completion, assignment submission, online assessments, and grades.',
    tags: [
      { name: 'Student Dashboard', description: 'KPIs, enrolled courses, and grades' },
      { name: 'Student Learning', description: 'Course materials and lesson completion' },
      { name: 'Student Assessments', description: 'Assignments and quizzes' },
    ],
    paths: {
      '/api/students/dashboard': {
        get: {
          tags: ['Student Dashboard'],
          summary: 'Get student dashboard KPIs, enrolled courses, deadlines, and recent grades',
          security: bearerSec,
          responses: {
            200: {
              description: 'Student dashboard payload',
              content: jsonContent({
                type: 'object',
                properties: {
                  kpis: { type: 'object' },
                  enrolledCourses: { type: 'array', items: { $ref: '#/components/schemas/Enrollment' } },
                  upcomingDeadlines: { type: 'array', items: { type: 'object' } },
                  recentGrades: { type: 'array', items: { type: 'object' } },
                },
              }),
            },
            401: errorResponses[401],
            403: errorResponses[403],
          },
        },
      },
      '/api/students/courses': {
        get: {
          tags: ['Student Dashboard'],
          summary: 'List enrolled courses filtered by completion status',
          security: bearerSec,
          parameters: [{ name: 'status', in: 'query', schema: { type: 'string', enum: ['all', 'in_progress', 'completed'] } }],
          responses: {
            200: { description: 'Enrolled courses', content: jsonContent({ type: 'object', properties: { courses: { type: 'array', items: { type: 'object' } } } }) },
          },
        },
      },
      '/api/students/courses/{courseId}/enroll': {
        post: {
          tags: ['Student Learning'],
          summary: 'Self-enroll in a published course',
          security: bearerSec,
          parameters: [idParam('courseId', 'Course ID')],
          responses: {
            201: { description: 'Enrolled', content: jsonContent({ type: 'object', properties: { enrollment: { $ref: '#/components/schemas/Enrollment' } } }) },
            404: errorResponses[404],
            409: { description: 'Already enrolled', content: jsonContent({ $ref: '#/components/schemas/ErrorResponse' }) },
          },
        },
      },
      '/api/students/courses/{courseId}/learning': {
        get: {
          tags: ['Student Learning'],
          summary: 'Get course learning workspace (modules, lessons, attachments, assignments, assessments)',
          security: bearerSec,
          parameters: [idParam('courseId', 'Course ID')],
          responses: {
            200: {
              description: 'Course learning workspace',
              content: jsonContent({
                type: 'object',
                properties: {
                  course: { type: 'object' },
                  enrollment: { type: 'object' },
                  modules: { type: 'array', items: { $ref: '#/components/schemas/Module' } },
                  assignments: { type: 'array', items: { $ref: '#/components/schemas/Assignment' } },
                  assessments: { type: 'array', items: { $ref: '#/components/schemas/Assessment' } },
                },
              }),
            },
            403: errorResponses[403],
          },
        },
      },
      '/api/students/lessons/{lessonId}/complete': {
        post: {
          tags: ['Student Learning'],
          summary: 'Mark lesson completed/incomplete and recalculate course progress',
          security: bearerSec,
          parameters: [idParam('lessonId', 'Lesson ID')],
          requestBody: {
            content: jsonContent({ type: 'object', properties: { completed: { type: 'boolean', default: true } } }),
          },
          responses: {
            200: { description: 'Updated progress', content: jsonContent({ type: 'object' }) },
            403: errorResponses[403],
            404: errorResponses[404],
          },
        },
      },
      '/api/students/assignments': {
        get: {
          tags: ['Student Assessments'],
          summary: 'List all assignments across enrolled courses',
          security: bearerSec,
          responses: {
            200: { description: 'Assignments list', content: jsonContent({ type: 'object', properties: { assignments: { type: 'array', items: { $ref: '#/components/schemas/Assignment' } } } }) },
          },
        },
      },
      '/api/students/assignments/{assignmentId}': {
        get: {
          tags: ['Student Assessments'],
          summary: 'Get assignment instructions and current submission',
          security: bearerSec,
          parameters: [idParam('assignmentId', 'Assignment ID')],
          responses: {
            200: {
              description: 'Assignment details',
              content: jsonContent({
                type: 'object',
                properties: {
                  assignment: { $ref: '#/components/schemas/Assignment' },
                  submission: { oneOf: [{ $ref: '#/components/schemas/AssignmentSubmission' }, { type: 'null' }] },
                },
              }),
            },
            403: errorResponses[403],
            404: errorResponses[404],
          },
        },
      },
      '/api/students/assignments/{assignmentId}/submit': {
        post: {
          tags: ['Student Assessments'],
          summary: 'Submit assignment (JSON or multipart file upload)',
          security: bearerSec,
          parameters: [idParam('assignmentId', 'Assignment ID')],
          requestBody: {
            required: true,
            content: {
              'multipart/form-data': {
                schema: {
                  type: 'object',
                  properties: {
                    submissionText: { type: 'string' },
                    file: { type: 'string', format: 'binary' },
                  },
                },
              },
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    submissionText: { type: 'string' },
                    fileName: { type: 'string' },
                    fileUrl: { type: 'string' },
                  },
                },
              },
            },
          },
          responses: {
            201: { description: 'Submission recorded', content: jsonContent({ type: 'object', properties: { submission: { $ref: '#/components/schemas/AssignmentSubmission' } } }) },
            400: errorResponses[400],
            403: errorResponses[403],
          },
        },
      },
      '/api/students/assessments': {
        get: {
          tags: ['Student Assessments'],
          summary: 'List all published assessments across enrolled courses',
          security: bearerSec,
          responses: {
            200: { description: 'Assessments list', content: jsonContent({ type: 'object', properties: { assessments: { type: 'array', items: { $ref: '#/components/schemas/Assessment' } } } }) },
          },
        },
      },
      '/api/students/assessments/{assessmentId}': {
        get: {
          tags: ['Student Assessments'],
          summary: 'Get assessment questions (without answer key) and previous attempts',
          security: bearerSec,
          parameters: [idParam('assessmentId', 'Assessment ID')],
          responses: {
            200: {
              description: 'Assessment quiz payload',
              content: jsonContent({
                type: 'object',
                properties: {
                  assessment: { $ref: '#/components/schemas/Assessment' },
                  questions: { type: 'array', items: { $ref: '#/components/schemas/AssessmentQuestion' } },
                  attempts: { type: 'array', items: { $ref: '#/components/schemas/AssessmentAttempt' } },
                },
              }),
            },
            403: errorResponses[403],
            404: errorResponses[404],
          },
        },
      },
      '/api/students/assessments/{assessmentId}/submit': {
        post: {
          tags: ['Student Assessments'],
          summary: 'Submit assessment answers and auto-grade objective questions',
          security: bearerSec,
          parameters: [idParam('assessmentId', 'Assessment ID')],
          requestBody: {
            required: true,
            content: jsonContent({
              type: 'object',
              required: ['answers'],
              properties: {
                answers: { type: 'object', additionalProperties: { type: 'string' } },
              },
            }),
          },
          responses: {
            201: {
              description: 'Assessment attempt graded/recorded',
              content: jsonContent({
                type: 'object',
                properties: {
                  attempt: { $ref: '#/components/schemas/AssessmentAttempt' },
                  percentage: { type: ['number', 'null'] },
                  passed: { type: ['boolean', 'null'] },
                  breakdown: { type: 'array', items: { type: 'object' } },
                },
              }),
            },
            403: errorResponses[403],
          },
        },
      },
      '/api/students/grades': {
        get: {
          tags: ['Student Dashboard'],
          summary: 'Get full gradebook summary across all enrolled courses',
          security: bearerSec,
          responses: {
            200: {
              description: 'Student grades',
              content: jsonContent({
                type: 'object',
                properties: {
                  overallAverage: { type: ['number', 'null'] },
                  courses: { type: 'array', items: { type: 'object' } },
                },
              }),
            },
          },
        },
      },
    },
  },

  instructors: {
    title: 'LearnSphere LMS — Instructor Space API',
    description: 'Instructor dashboard, course builder, modules/lessons/attachments CRUD, assignments & assessments authoring, grading, and student progress monitoring.',
    tags: [
      { name: 'Instructor Dashboard', description: 'KPIs and managed courses' },
      { name: 'Course Builder', description: 'Courses, modules, lessons, and attachments' },
      { name: 'Grading & Progress', description: 'Assignments/assessments grading and student progress monitoring' },
    ],
    paths: {
      '/api/instructors/dashboard': {
        get: {
          tags: ['Instructor Dashboard'],
          summary: 'Get instructor KPIs and managed course summaries',
          security: bearerSec,
          responses: { 200: { description: 'Instructor dashboard', content: jsonContent({ type: 'object' }) } },
        },
      },
      '/api/instructors/courses': {
        get: {
          tags: ['Course Builder'],
          summary: 'List courses owned by the instructor',
          security: bearerSec,
          parameters: [{ name: 'status', in: 'query', schema: { type: 'string', enum: ['draft', 'published', 'archived'] } }],
          responses: {
            200: { description: 'Managed courses', content: jsonContent({ type: 'object', properties: { courses: { type: 'array', items: { $ref: '#/components/schemas/CourseSummary' } } } }) },
          },
        },
        post: {
          tags: ['Course Builder'],
          summary: 'Create a new course',
          security: bearerSec,
          requestBody: { required: true, content: jsonContent({ $ref: '#/components/schemas/CourseUpsertRequest' }) },
          responses: {
            201: { description: 'Course created', content: jsonContent({ type: 'object', properties: { course: { $ref: '#/components/schemas/CourseSummary' } } }) },
            400: errorResponses[400],
          },
        },
      },
      '/api/instructors/courses/{courseId}': {
        get: {
          tags: ['Course Builder'],
          summary: 'Get full course builder payload (modules, lessons, attachments, assignments, assessments)',
          security: bearerSec,
          parameters: [idParam('courseId', 'Course ID')],
          responses: {
            200: { description: 'Course builder data', content: jsonContent({ type: 'object' }) },
            403: errorResponses[403],
            404: errorResponses[404],
          },
        },
        put: {
          tags: ['Course Builder'],
          summary: 'Update course details or publication status',
          security: bearerSec,
          parameters: [idParam('courseId', 'Course ID')],
          requestBody: { required: true, content: jsonContent({ $ref: '#/components/schemas/CourseUpsertRequest' }) },
          responses: { 200: { description: 'Course updated', content: jsonContent({ type: 'object' }) } },
        },
        delete: {
          tags: ['Course Builder'],
          summary: 'Delete an owned course',
          security: bearerSec,
          parameters: [idParam('courseId', 'Course ID')],
          responses: { 200: { description: 'Course deleted', content: jsonContent({ $ref: '#/components/schemas/MessageResponse' }) } },
        },
      },
      '/api/instructors/courses/{courseId}/modules': {
        post: {
          tags: ['Course Builder'],
          summary: 'Add a module to a course',
          security: bearerSec,
          parameters: [idParam('courseId', 'Course ID')],
          requestBody: {
            required: true,
            content: jsonContent({
              type: 'object',
              required: ['title'],
              properties: { title: { type: 'string' }, description: { type: 'string' }, position: { type: 'integer' } },
            }),
          },
          responses: { 201: { description: 'Module created', content: jsonContent({ type: 'object', properties: { module: { $ref: '#/components/schemas/Module' } } }) } },
        },
      },
      '/api/instructors/modules/{moduleId}': {
        put: {
          tags: ['Course Builder'],
          summary: 'Update a module',
          security: bearerSec,
          parameters: [idParam('moduleId', 'Module ID')],
          requestBody: { required: true, content: jsonContent({ type: 'object' }) },
          responses: { 200: { description: 'Module updated', content: jsonContent({ type: 'object' }) } },
        },
        delete: {
          tags: ['Course Builder'],
          summary: 'Delete a module',
          security: bearerSec,
          parameters: [idParam('moduleId', 'Module ID')],
          responses: { 200: { description: 'Module deleted', content: jsonContent({ $ref: '#/components/schemas/MessageResponse' }) } },
        },
      },
      '/api/instructors/courses/{courseId}/lessons': {
        post: {
          tags: ['Course Builder'],
          summary: 'Add a lecture, reading, or multimedia lesson to a course',
          security: bearerSec,
          parameters: [idParam('courseId', 'Course ID')],
          requestBody: {
            required: true,
            content: jsonContent({
              type: 'object',
              required: ['title'],
              properties: {
                moduleId: { type: ['integer', 'null'] },
                title: { type: 'string' },
                materialType: { type: 'string', enum: ['video', 'reading', 'multimedia', 'attachment'] },
                content: { type: 'string' },
                mediaUrl: { type: 'string' },
                durationMinutes: { type: 'integer' },
                position: { type: 'integer' },
                isPreview: { type: 'boolean' },
              },
            }),
          },
          responses: { 201: { description: 'Lesson created', content: jsonContent({ type: 'object', properties: { lesson: { $ref: '#/components/schemas/Lesson' } } }) } },
        },
      },
      '/api/instructors/lessons/{lessonId}': {
        put: {
          tags: ['Course Builder'],
          summary: 'Update a lesson',
          security: bearerSec,
          parameters: [idParam('lessonId', 'Lesson ID')],
          requestBody: { required: true, content: jsonContent({ type: 'object' }) },
          responses: { 200: { description: 'Lesson updated', content: jsonContent({ type: 'object' }) } },
        },
        delete: {
          tags: ['Course Builder'],
          summary: 'Delete a lesson',
          security: bearerSec,
          parameters: [idParam('lessonId', 'Lesson ID')],
          responses: { 200: { description: 'Lesson deleted', content: jsonContent({ $ref: '#/components/schemas/MessageResponse' }) } },
        },
      },
      '/api/instructors/lessons/{lessonId}/attachments': {
        post: {
          tags: ['Course Builder'],
          summary: 'Attach a downloadable material file to a lesson',
          security: bearerSec,
          parameters: [idParam('lessonId', 'Lesson ID')],
          requestBody: {
            required: true,
            content: {
              'multipart/form-data': {
                schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } },
              },
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['fileName', 'fileUrl'],
                  properties: {
                    fileName: { type: 'string' },
                    fileUrl: { type: 'string' },
                    fileSizeBytes: { type: 'integer' },
                    mimeType: { type: 'string' },
                  },
                },
              },
            },
          },
          responses: { 201: { description: 'Attachment added', content: jsonContent({ type: 'object', properties: { attachment: { $ref: '#/components/schemas/LessonAttachment' } } }) } },
        },
      },
      '/api/instructors/attachments/{attachmentId}': {
        delete: {
          tags: ['Course Builder'],
          summary: 'Delete a lesson attachment',
          security: bearerSec,
          parameters: [idParam('attachmentId', 'Attachment ID')],
          responses: { 200: { description: 'Attachment deleted', content: jsonContent({ $ref: '#/components/schemas/MessageResponse' }) } },
        },
      },
      '/api/instructors/courses/{courseId}/assignments': {
        post: {
          tags: ['Course Builder'],
          summary: 'Create an assignment for a course',
          security: bearerSec,
          parameters: [idParam('courseId', 'Course ID')],
          requestBody: {
            required: true,
            content: jsonContent({
              type: 'object',
              required: ['title'],
              properties: {
                moduleId: { type: ['integer', 'null'] },
                title: { type: 'string' },
                instructions: { type: 'string' },
                dueDate: { type: ['string', 'null'] },
                maxPoints: { type: 'integer' },
                allowedFileTypes: { type: 'string' },
              },
            }),
          },
          responses: { 201: { description: 'Assignment created', content: jsonContent({ type: 'object', properties: { assignment: { $ref: '#/components/schemas/Assignment' } } }) } },
        },
      },
      '/api/instructors/assignments/{assignmentId}': {
        put: {
          tags: ['Course Builder'],
          summary: 'Update an assignment',
          security: bearerSec,
          parameters: [idParam('assignmentId', 'Assignment ID')],
          requestBody: { required: true, content: jsonContent({ type: 'object' }) },
          responses: { 200: { description: 'Assignment updated', content: jsonContent({ type: 'object' }) } },
        },
        delete: {
          tags: ['Course Builder'],
          summary: 'Delete an assignment',
          security: bearerSec,
          parameters: [idParam('assignmentId', 'Assignment ID')],
          responses: { 200: { description: 'Assignment deleted', content: jsonContent({ $ref: '#/components/schemas/MessageResponse' }) } },
        },
      },
      '/api/instructors/courses/{courseId}/assessments': {
        post: {
          tags: ['Course Builder'],
          summary: 'Create an assessment with questions',
          security: bearerSec,
          parameters: [idParam('courseId', 'Course ID')],
          requestBody: {
            required: true,
            content: jsonContent({
              type: 'object',
              required: ['title'],
              properties: {
                moduleId: { type: ['integer', 'null'] },
                title: { type: 'string' },
                description: { type: 'string' },
                timeLimitMinutes: { type: 'integer' },
                passingScore: { type: 'integer' },
                dueDate: { type: ['string', 'null'] },
                published: { type: 'boolean' },
                questions: { type: 'array', items: { $ref: '#/components/schemas/AssessmentQuestion' } },
              },
            }),
          },
          responses: { 201: { description: 'Assessment created', content: jsonContent({ type: 'object', properties: { assessment: { $ref: '#/components/schemas/Assessment' } } }) } },
        },
      },
      '/api/instructors/assessments/{assessmentId}': {
        put: {
          tags: ['Course Builder'],
          summary: 'Update an assessment and optionally replace questions',
          security: bearerSec,
          parameters: [idParam('assessmentId', 'Assessment ID')],
          requestBody: { required: true, content: jsonContent({ type: 'object' }) },
          responses: { 200: { description: 'Assessment updated', content: jsonContent({ type: 'object' }) } },
        },
        delete: {
          tags: ['Course Builder'],
          summary: 'Delete an assessment',
          security: bearerSec,
          parameters: [idParam('assessmentId', 'Assessment ID')],
          responses: { 200: { description: 'Assessment deleted', content: jsonContent({ $ref: '#/components/schemas/MessageResponse' }) } },
        },
      },
      '/api/instructors/submissions': {
        get: {
          tags: ['Grading & Progress'],
          summary: 'List student assignment submissions and assessment attempts for grading',
          security: bearerSec,
          parameters: [
            { name: 'courseId', in: 'query', schema: { type: 'integer' } },
            { name: 'status', in: 'query', schema: { type: 'string', enum: ['all', 'pending', 'graded'] } },
            { name: 'type', in: 'query', schema: { type: 'string', enum: ['all', 'assignment', 'assessment'] } },
            { name: 'search', in: 'query', schema: { type: 'string' } },
          ],
          responses: { 200: { description: 'Submissions queue', content: jsonContent({ type: 'object', properties: { submissions: { type: 'array', items: { type: 'object' } } } }) } },
        },
      },
      '/api/instructors/submissions/assignments/{submissionId}/grade': {
        patch: {
          tags: ['Grading & Progress'],
          summary: 'Grade a student assignment submission',
          security: bearerSec,
          parameters: [idParam('submissionId', 'Submission ID')],
          requestBody: { required: true, content: jsonContent({ $ref: '#/components/schemas/GradeRequest' }) },
          responses: {
            200: { description: 'Submission graded', content: jsonContent({ type: 'object', properties: { submission: { $ref: '#/components/schemas/AssignmentSubmission' } } }) },
            400: errorResponses[400],
          },
        },
      },
      '/api/instructors/submissions/assessments/{attemptId}/grade': {
        patch: {
          tags: ['Grading & Progress'],
          summary: 'Grade or override an assessment attempt',
          security: bearerSec,
          parameters: [idParam('attemptId', 'Attempt ID')],
          requestBody: { required: true, content: jsonContent({ $ref: '#/components/schemas/GradeRequest' }) },
          responses: {
            200: { description: 'Attempt graded', content: jsonContent({ type: 'object', properties: { attempt: { $ref: '#/components/schemas/AssessmentAttempt' } } }) },
            400: errorResponses[400],
          },
        },
      },
      '/api/instructors/courses/{courseId}/progress': {
        get: {
          tags: ['Grading & Progress'],
          summary: 'Monitor student progress and engagement in a course',
          security: bearerSec,
          parameters: [idParam('courseId', 'Course ID')],
          responses: {
            200: { description: 'Course student progress', content: jsonContent({ type: 'object' }) },
            403: errorResponses[403],
          },
        },
      },
    },
  },

  admins: {
    title: 'LearnSphere LMS — Admin Space API',
    description: 'System administration: user approvals & lifecycle, course management & archiving, and assigning students to courses.',
    tags: [
      { name: 'Admin Dashboard', description: 'System KPIs' },
      { name: 'Admin Users', description: 'Approve, activate/deactivate, create, edit, and delete user accounts' },
      { name: 'Admin Courses', description: 'Add, edit, archive, and restore courses' },
      { name: 'Admin Enrollments', description: 'Assign or remove students from courses' },
    ],
    paths: {
      '/api/admins/dashboard': {
        get: {
          tags: ['Admin Dashboard'],
          summary: 'Get system-wide user, course, and enrollment KPIs',
          security: bearerSec,
          responses: { 200: { description: 'Admin dashboard KPIs', content: jsonContent({ type: 'object' }) } },
        },
      },
      '/api/admins/users': {
        get: {
          tags: ['Admin Users'],
          summary: 'List and filter user accounts',
          security: bearerSec,
          parameters: [
            { name: 'role', in: 'query', schema: { type: 'string', enum: ['student', 'instructor', 'admin'] } },
            { name: 'status', in: 'query', schema: { type: 'string', enum: ['pending', 'active', 'deactivated'] } },
            { name: 'search', in: 'query', schema: { type: 'string' } },
          ],
          responses: {
            200: { description: 'Users list', content: jsonContent({ type: 'object', properties: { users: { type: 'array', items: { $ref: '#/components/schemas/User' } } } }) },
          },
        },
        post: {
          tags: ['Admin Users'],
          summary: 'Create a new user account directly',
          security: bearerSec,
          requestBody: {
            required: true,
            content: jsonContent({
              type: 'object',
              required: ['name', 'username', 'email', 'password', 'role'],
              properties: {
                name: { type: 'string' },
                username: { type: 'string' },
                email: { type: 'string', format: 'email' },
                password: { type: 'string' },
                role: { type: 'string', enum: ['student', 'instructor', 'admin'] },
                status: { type: 'string', enum: ['pending', 'active', 'deactivated'] },
                bio: { type: 'string' },
              },
            }),
          },
          responses: { 201: { description: 'User created', content: jsonContent({ type: 'object', properties: { user: { $ref: '#/components/schemas/User' } } }) } },
        },
      },
      '/api/admins/users/{userId}/approve': {
        patch: {
          tags: ['Admin Users'],
          summary: 'Approve a pending user account',
          security: bearerSec,
          parameters: [idParam('userId', 'User ID')],
          responses: { 200: { description: 'User approved', content: jsonContent({ type: 'object', properties: { user: { $ref: '#/components/schemas/User' } } }) } },
        },
      },
      '/api/admins/users/{userId}/status': {
        patch: {
          tags: ['Admin Users'],
          summary: 'Activate or deactivate an existing user account',
          security: bearerSec,
          parameters: [idParam('userId', 'User ID')],
          requestBody: {
            required: true,
            content: jsonContent({
              type: 'object',
              required: ['status'],
              properties: { status: { type: 'string', enum: ['active', 'deactivated'] } },
            }),
          },
          responses: { 200: { description: 'User status updated', content: jsonContent({ type: 'object', properties: { user: { $ref: '#/components/schemas/User' } } }) } },
        },
      },
      '/api/admins/users/{userId}': {
        put: {
          tags: ['Admin Users'],
          summary: 'Edit user details and role',
          security: bearerSec,
          parameters: [idParam('userId', 'User ID')],
          requestBody: { required: true, content: jsonContent({ type: 'object' }) },
          responses: { 200: { description: 'User updated', content: jsonContent({ type: 'object', properties: { user: { $ref: '#/components/schemas/User' } } }) } },
        },
        delete: {
          tags: ['Admin Users'],
          summary: 'Delete a user account',
          security: bearerSec,
          parameters: [idParam('userId', 'User ID')],
          responses: { 200: { description: 'User deleted', content: jsonContent({ $ref: '#/components/schemas/MessageResponse' }) } },
        },
      },
      '/api/admins/courses': {
        get: {
          tags: ['Admin Courses'],
          summary: 'List all courses across all statuses and instructors',
          security: bearerSec,
          parameters: [
            { name: 'status', in: 'query', schema: { type: 'string', enum: ['draft', 'published', 'archived'] } },
            { name: 'categoryId', in: 'query', schema: { type: 'integer' } },
            { name: 'instructorId', in: 'query', schema: { type: 'integer' } },
            { name: 'search', in: 'query', schema: { type: 'string' } },
          ],
          responses: {
            200: { description: 'All courses', content: jsonContent({ type: 'object', properties: { courses: { type: 'array', items: { $ref: '#/components/schemas/CourseSummary' } } } }) },
          },
        },
        post: {
          tags: ['Admin Courses'],
          summary: 'Create a course and assign an instructor',
          security: bearerSec,
          requestBody: { required: true, content: jsonContent({ $ref: '#/components/schemas/CourseUpsertRequest' }) },
          responses: { 201: { description: 'Course created', content: jsonContent({ type: 'object', properties: { course: { $ref: '#/components/schemas/CourseSummary' } } }) } },
        },
      },
      '/api/admins/courses/{courseId}': {
        put: {
          tags: ['Admin Courses'],
          summary: 'Edit course details',
          security: bearerSec,
          parameters: [idParam('courseId', 'Course ID')],
          requestBody: { required: true, content: jsonContent({ $ref: '#/components/schemas/CourseUpsertRequest' }) },
          responses: { 200: { description: 'Course updated', content: jsonContent({ type: 'object', properties: { course: { $ref: '#/components/schemas/CourseSummary' } } }) } },
        },
        delete: {
          tags: ['Admin Courses'],
          summary: 'Delete a course',
          security: bearerSec,
          parameters: [idParam('courseId', 'Course ID')],
          responses: { 200: { description: 'Course deleted', content: jsonContent({ $ref: '#/components/schemas/MessageResponse' }) } },
        },
      },
      '/api/admins/courses/{courseId}/archive': {
        patch: {
          tags: ['Admin Courses'],
          summary: 'Archive a course',
          security: bearerSec,
          parameters: [idParam('courseId', 'Course ID')],
          responses: { 200: { description: 'Course archived', content: jsonContent({ type: 'object' }) } },
        },
      },
      '/api/admins/courses/{courseId}/restore': {
        patch: {
          tags: ['Admin Courses'],
          summary: 'Restore an archived course',
          security: bearerSec,
          parameters: [idParam('courseId', 'Course ID')],
          responses: { 200: { description: 'Course restored', content: jsonContent({ type: 'object' }) } },
        },
      },
      '/api/admins/enrollments': {
        get: {
          tags: ['Admin Enrollments'],
          summary: 'List student course enrollments',
          security: bearerSec,
          parameters: [
            { name: 'courseId', in: 'query', schema: { type: 'integer' } },
            { name: 'studentId', in: 'query', schema: { type: 'integer' } },
          ],
          responses: {
            200: { description: 'Enrollments list', content: jsonContent({ type: 'object', properties: { enrollments: { type: 'array', items: { $ref: '#/components/schemas/Enrollment' } } } }) },
          },
        },
        post: {
          tags: ['Admin Enrollments'],
          summary: 'Assign one or more students to a course',
          security: bearerSec,
          requestBody: {
            required: true,
            content: jsonContent({
              type: 'object',
              required: ['courseId'],
              properties: {
                courseId: { type: 'integer' },
                studentId: { type: 'integer' },
                studentIds: { type: 'array', items: { type: 'integer' } },
              },
            }),
          },
          responses: {
            201: { description: 'Students assigned', content: jsonContent({ type: 'object', properties: { enrollments: { type: 'array', items: { $ref: '#/components/schemas/Enrollment' } } } }) },
          },
        },
      },
      '/api/admins/enrollments/{courseId}/{studentId}': {
        delete: {
          tags: ['Admin Enrollments'],
          summary: 'Remove a student from a course',
          security: bearerSec,
          parameters: [idParam('courseId', 'Course ID'), idParam('studentId', 'Student ID')],
          responses: { 200: { description: 'Enrollment removed', content: jsonContent({ type: 'object' }) } },
        },
      },
    },
  },
};

function collectSchemaRefs(node: unknown, refs: Set<string>): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) collectSchemaRefs(item, refs);
    return;
  }
  const obj = node as Record<string, unknown>;
  if (typeof obj['$ref'] === 'string' && obj['$ref'].startsWith('#/components/schemas/')) {
    refs.add(obj['$ref'].replace('#/components/schemas/', ''));
  }
  for (const val of Object.values(obj)) {
    collectSchemaRefs(val, refs);
  }
}

function pickReferencedSchemas(paths: Record<string, PathItemObject>): Record<string, Record<string, unknown>> {
  const refs = new Set<string>();
  collectSchemaRefs(paths, refs);

  // Transitively resolve nested $refs inside schemas
  const queue = [...refs];
  while (queue.length > 0) {
    const name = queue.pop()!;
    const schema = OPENAPI_SCHEMAS[name];
    if (!schema) continue;
    const nested = new Set<string>();
    collectSchemaRefs(schema, nested);
    for (const n of nested) {
      if (!refs.has(n)) {
        refs.add(n);
        queue.push(n);
      }
    }
  }

  const picked: Record<string, Record<string, unknown>> = {};
  for (const name of [...refs].sort()) {
    if (OPENAPI_SCHEMAS[name]) {
      picked[name] = OPENAPI_SCHEMAS[name];
    }
  }
  return picked;
}

const DEFAULT_SERVERS = [
  { url: 'http://localhost:3000', description: 'Direct API server' },
  { url: 'http://localhost:5173', description: 'Vite dev proxy' },
];

const SECURITY_SCHEMES = {
  bearerAuth: {
    type: 'http',
    scheme: 'bearer',
    bearerFormat: 'JWT',
  },
};

export function buildCollectionSpec(name: CollectionName) {
  const def = COLLECTION_DEFINITIONS[name];
  return {
    openapi: '3.1.0',
    info: {
      title: def.title,
      version: '1.0.0',
      description: def.description,
    },
    servers: DEFAULT_SERVERS,
    tags: def.tags,
    paths: def.paths,
    components: {
      securitySchemes: SECURITY_SCHEMES,
      schemas: pickReferencedSchemas(def.paths),
    },
  };
}

export function buildMasterSpec() {
  const tags: Array<{ name: string; description: string }> = [];
  const paths: Record<string, PathItemObject> = {};

  for (const name of COLLECTION_NAMES) {
    const def = COLLECTION_DEFINITIONS[name];
    tags.push(...def.tags);
    for (const [pathKey, methods] of Object.entries(def.paths)) {
      paths[pathKey] = methods;
    }
  }

  return {
    openapi: '3.1.0',
    info: {
      title: 'LearnSphere LMS — Complete API (Master)',
      version: '1.0.0',
      description:
        'Combined OpenAPI 3.1.0 specification for the LearnSphere E-Learning Management System. Also available as split per-space collections under /api/openapi/{collection}.json and openapi/collections/*.openapi.yaml.',
    },
    servers: DEFAULT_SERVERS,
    tags,
    paths,
    components: {
      securitySchemes: SECURITY_SCHEMES,
      schemas: OPENAPI_SCHEMAS,
    },
  };
}
