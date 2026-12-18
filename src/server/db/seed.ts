import type Database from 'better-sqlite3';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { hashPassword } from '../auth/password';
import { getUploadDir } from '../middleware/upload';
import { createDatabase, initializeSchema } from './database';

export function seedDatabase(database: Database.Database): void {
  const existing = database.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (existing.count > 0) return;

  const insertAll = database.transaction(() => {
    const insertUser = database.prepare(`
      INSERT INTO users (name, username, email, password_hash, role, status, avatar_url, bio)
      VALUES (@name, @username, @email, @password_hash, @role, @status, @avatar_url, @bio)
    `);

    const adminHash = hashPassword('Admin123!');
    const instructorHash = hashPassword('Instructor123!');
    const studentHash = hashPassword('Student123!');

    const adminId = Number(insertUser.run({
      name: 'System Admin',
      username: 'admin',
      email: 'admin@learnsphere.edu',
      password_hash: adminHash,
      role: 'admin',
      status: 'active',
      avatar_url: '',
      bio: 'LearnSphere platform administrator'
    }).lastInsertRowid);

    const monaId = Number(insertUser.run({
      name: 'Dr. Mona Hassan',
      username: 'mona.hassan',
      email: 'mona.hassan@learnsphere.edu',
      password_hash: instructorHash,
      role: 'instructor',
      status: 'active',
      avatar_url: '',
      bio: 'HCI & UX Prototyping Professor with 12 years of research and teaching experience.'
    }).lastInsertRowid);

    const poitrasId = Number(insertUser.run({
      name: 'Determined-Poitras',
      username: 'poitras',
      email: 'poitras@learnsphere.edu',
      password_hash: instructorHash,
      role: 'instructor',
      status: 'active',
      avatar_url: '',
      bio: 'Fullstack LMS architect and LearnPress educator.'
    }).lastInsertRowid);

    insertUser.run({
      name: 'Dr. Tarek Zaki',
      username: 'tarek.zaki',
      email: 'tarek.zaki@learnsphere.edu',
      password_hash: instructorHash,
      role: 'instructor',
      status: 'pending',
      avatar_url: '',
      bio: 'Pending instructor applicant for Cloud Architecture.'
    });

    const sarahId = Number(insertUser.run({
      name: 'Sarah Ahmed',
      username: 'sarah.ahmed',
      email: 'sarah.ahmed@student.edu',
      password_hash: studentHash,
      role: 'student',
      status: 'active',
      avatar_url: '',
      bio: 'Senior Computer Science student focused on HCI and frontend engineering.'
    }).lastInsertRowid);

    const omarId = Number(insertUser.run({
      name: 'Omar Khaled',
      username: 'omar.khaled',
      email: 'omar.khaled@student.edu',
      password_hash: studentHash,
      role: 'student',
      status: 'active',
      avatar_url: '',
      bio: 'Software Engineering undergraduate.'
    }).lastInsertRowid);

    const lailaId = Number(insertUser.run({
      name: 'Laila Mansour',
      username: 'laila.mansour',
      email: 'laila.mansour@student.edu',
      password_hash: studentHash,
      role: 'student',
      status: 'active',
      avatar_url: '',
      bio: 'UX & Interaction Design learner.'
    }).lastInsertRowid);

    insertUser.run({
      name: 'Mariam Adel',
      username: 'mariam.adel',
      email: 'mariam.adel@student.edu',
      password_hash: studentHash,
      role: 'student',
      status: 'pending',
      avatar_url: '',
      bio: 'Newly registered student awaiting approval.'
    });

    // Categories
    const insertCat = database.prepare(`
      INSERT INTO categories (name, slug, icon, description) VALUES (@name, @slug, @icon, @description)
    `);
    const catDesignId = Number(insertCat.run({
      name: 'Art & Design',
      slug: 'art-design',
      icon: 'palette',
      description: 'UI/UX design, HCI, prototyping, and visual communication.'
    }).lastInsertRowid);
    const catDevId = Number(insertCat.run({
      name: 'Development',
      slug: 'development',
      icon: 'web-development',
      description: 'Web engineering, TypeScript, Angular, and LMS platforms.'
    }).lastInsertRowid);
    const catCommId = Number(insertCat.run({
      name: 'Communication',
      slug: 'communication',
      icon: 'community',
      description: 'Technical writing and presentation skills.'
    }).lastInsertRowid);
    const catFinanceId = Number(insertCat.run({
      name: 'Finance',
      slug: 'finance',
      icon: 'finance',
      description: 'Business analytics and financial modeling.'
    }).lastInsertRowid);

    // Courses
    const insertCourse = database.prepare(`
      INSERT INTO courses (title, slug, description, category_id, instructor_id, level, duration_weeks, price, thumbnail_url, published, status)
      VALUES (@title, @slug, @description, @category_id, @instructor_id, @level, @duration_weeks, @price, @thumbnail_url, @published, @status)
    `);

    const lmsCourseId = Number(insertCourse.run({
      title: 'Create An LMS Website With LearnPress',
      slug: 'create-an-lms-website-with-learnpress',
      description: 'Build a complete online learning management system with structured modules, quizzes, and grading workflows.',
      category_id: catDevId,
      instructor_id: poitrasId,
      level: 'all',
      duration_weeks: 2,
      price: 0,
      thumbnail_url: '',
      published: 1,
      status: 'published'
    }).lastInsertRowid);

    const hciCourseId = Number(insertCourse.run({
      title: 'Human-Computer Interaction & Prototyping',
      slug: 'human-computer-interaction-prototyping',
      description: 'Master usability heuristics, wireframing, Figma component systems, and empirical UX evaluation.',
      category_id: catDesignId,
      instructor_id: monaId,
      level: 'intermediate',
      duration_weeks: 4,
      price: 49,
      thumbnail_url: '',
      published: 1,
      status: 'published'
    }).lastInsertRowid);

    const angularCourseId = Number(insertCourse.run({
      title: 'Angular & TypeScript Fullstack Mastery',
      slug: 'angular-typescript-fullstack-mastery',
      description: 'Build reactive forms, dependency-injected services, and RESTful SQLite backends in TypeScript.',
      category_id: catDevId,
      instructor_id: monaId,
      level: 'advanced',
      duration_weeks: 6,
      price: 79,
      thumbnail_url: '',
      published: 1,
      status: 'published'
    }).lastInsertRowid);

    const businessCourseId = Number(insertCourse.run({
      title: 'Product Communication & Pitching',
      slug: 'product-communication-pitching',
      description: 'Present research findings and product designs clearly to stakeholders.',
      category_id: catCommId,
      instructor_id: poitrasId,
      level: 'beginner',
      duration_weeks: 3,
      price: 29,
      thumbnail_url: '',
      published: 1,
      status: 'published'
    }).lastInsertRowid);

    insertCourse.run({
      title: 'Financial Modeling for EdTech Startups',
      slug: 'financial-modeling-edtech-startups',
      description: 'Draft course covering EdTech unit economics.',
      category_id: catFinanceId,
      instructor_id: monaId,
      level: 'intermediate',
      duration_weeks: 3,
      price: 39,
      thumbnail_url: '',
      published: 0,
      status: 'draft'
    });

    insertCourse.run({
      title: 'Legacy Web Design 101',
      slug: 'legacy-web-design-101',
      description: 'Archived introductory HTML/CSS course.',
      category_id: catDesignId,
      instructor_id: poitrasId,
      level: 'beginner',
      duration_weeks: 2,
      price: 0,
      thumbnail_url: '',
      published: 0,
      status: 'archived'
    });

    // Modules & Lessons
    const insertModule = database.prepare(`
      INSERT INTO modules (course_id, title, description, position) VALUES (@course_id, @title, @description, @position)
    `);
    const insertLesson = database.prepare(`
      INSERT INTO lessons (course_id, module_id, title, material_type, content, media_url, duration_minutes, position, is_preview)
      VALUES (@course_id, @module_id, @title, @material_type, @content, @media_url, @duration_minutes, @position, @is_preview)
    `);
    const insertAttachment = database.prepare(`
      INSERT INTO lesson_attachments (lesson_id, file_name, file_url, file_size_bytes, mime_type)
      VALUES (@lesson_id, @file_name, @file_url, @file_size_bytes, @mime_type)
    `);

    const lmsMod1 = Number(insertModule.run({
      course_id: lmsCourseId,
      title: 'Module 1: LMS Foundations',
      description: 'Core architecture and course setup.',
      position: 1
    }).lastInsertRowid);
    const lmsMod2 = Number(insertModule.run({
      course_id: lmsCourseId,
      title: 'Module 2: Building Course Materials',
      description: 'Lectures, readings, and multimedia integration.',
      position: 2
    }).lastInsertRowid);

    const lmsL1 = Number(insertLesson.run({
      course_id: lmsCourseId,
      module_id: lmsMod1,
      title: '1.1 Introduction to LMS Architecture',
      material_type: 'video',
      content: 'Overview of student, instructor, and admin workflows.',
      media_url: '',
      duration_minutes: 12,
      position: 1,
      is_preview: 1
    }).lastInsertRowid);

    const lmsL2 = Number(insertLesson.run({
      course_id: lmsCourseId,
      module_id: lmsMod2,
      title: '2.1 Video & Audio Lectures',
      material_type: 'video',
      content: 'Structuring multimedia lectures for high retention.',
      media_url: '',
      duration_minutes: 14,
      position: 2,
      is_preview: 0
    }).lastInsertRowid);

    const lmsL3 = Number(insertLesson.run({
      course_id: lmsCourseId,
      module_id: lmsMod2,
      title: '2.2 Setting Up Course Curriculum & Multimedia',
      material_type: 'video',
      content: 'Organize modules into sequential video lectures, downloadable readings, and graded checkpoints.',
      media_url: '',
      duration_minutes: 19,
      position: 3,
      is_preview: 0
    }).lastInsertRowid);

    insertLesson.run({
      course_id: lmsCourseId,
      module_id: lmsMod2,
      title: '2.3 Readings & PDF Resources',
      material_type: 'reading',
      content: 'Detailed reading guide on accessibility and curriculum pacing.',
      media_url: '',
      duration_minutes: 10,
      position: 4,
      is_preview: 0
    });

    insertAttachment.run({
      lesson_id: lmsL3,
      file_name: 'Lecture_2_2_Slides.pdf',
      file_url: '/uploads/Lecture_2_2_Slides.pdf',
      file_size_bytes: 2457600,
      mime_type: 'application/pdf'
    });
    insertAttachment.run({
      lesson_id: lmsL3,
      file_name: 'Curriculum_Starter_Kit.zip',
      file_url: '/uploads/Curriculum_Starter_Kit.zip',
      file_size_bytes: 5898240,
      mime_type: 'application/zip'
    });

    const hciMod1 = Number(insertModule.run({
      course_id: hciCourseId,
      title: 'Module 1: Usability Heuristics',
      description: 'Nielsen heuristics and cognitive load.',
      position: 1
    }).lastInsertRowid);
    const hciL1 = Number(insertLesson.run({
      course_id: hciCourseId,
      module_id: hciMod1,
      title: '1.1 Nielsen 10 Usability Heuristics',
      material_type: 'video',
      content: 'Applying heuristic evaluation to e-learning interfaces.',
      media_url: '',
      duration_minutes: 18,
      position: 1,
      is_preview: 1
    }).lastInsertRowid);
    const hciL2 = Number(insertLesson.run({
      course_id: hciCourseId,
      module_id: hciMod1,
      title: '1.2 Wireframing & Component Systems',
      material_type: 'reading',
      content: 'Building consistent design systems in Figma.',
      media_url: '',
      duration_minutes: 15,
      position: 2,
      is_preview: 0
    }).lastInsertRowid);

    const angMod1 = Number(insertModule.run({
      course_id: angularCourseId,
      title: 'Module 1: Reactive Forms & DI Services',
      description: 'Angular architecture best practices.',
      position: 1
    }).lastInsertRowid);
    const angL1 = Number(insertLesson.run({
      course_id: angularCourseId,
      module_id: angMod1,
      title: '1.1 Reactive Forms & Validators',
      material_type: 'video',
      content: 'Implementing validated reactive forms in Angular.',
      media_url: '',
      duration_minutes: 22,
      position: 1,
      is_preview: 1
    }).lastInsertRowid);

    // Enrollments
    const insertEnrollment = database.prepare(`
      INSERT INTO enrollments (student_id, course_id, progress, status, assigned_by, completed_at)
      VALUES (@student_id, @course_id, @progress, @status, @assigned_by, @completed_at)
    `);
    insertEnrollment.run({
      student_id: sarahId,
      course_id: lmsCourseId,
      progress: 50,
      status: 'in_progress',
      assigned_by: adminId,
      completed_at: null
    });
    insertEnrollment.run({
      student_id: sarahId,
      course_id: hciCourseId,
      progress: 50,
      status: 'in_progress',
      assigned_by: adminId,
      completed_at: null
    });
    insertEnrollment.run({
      student_id: sarahId,
      course_id: angularCourseId,
      progress: 100,
      status: 'completed',
      assigned_by: null,
      completed_at: '2026-12-01T10:00:00Z'
    });
    insertEnrollment.run({
      student_id: omarId,
      course_id: hciCourseId,
      progress: 50,
      status: 'in_progress',
      assigned_by: adminId,
      completed_at: null
    });
    insertEnrollment.run({
      student_id: lailaId,
      course_id: hciCourseId,
      progress: 100,
      status: 'completed',
      assigned_by: null,
      completed_at: '2026-12-02T12:00:00Z'
    });

    // Lesson Progress
    const insertLP = database.prepare(`
      INSERT INTO lesson_progress (student_id, lesson_id, completed) VALUES (?, ?, 1)
    `);
    insertLP.run(sarahId, lmsL1);
    insertLP.run(sarahId, lmsL2);
    insertLP.run(sarahId, hciL1);
    insertLP.run(sarahId, angL1);
    insertLP.run(omarId, hciL1);
    insertLP.run(lailaId, hciL1);
    insertLP.run(lailaId, hciL2);

    // Assignments & Submissions
    const insertAssignment = database.prepare(`
      INSERT INTO assignments (course_id, module_id, title, instructions, due_date, max_points, allowed_file_types)
      VALUES (@course_id, @module_id, @title, @instructions, @due_date, @max_points, @allowed_file_types)
    `);
    const assignHciId = Number(insertAssignment.run({
      course_id: hciCourseId,
      module_id: hciMod1,
      title: 'Lab 4: Course Curriculum & Wireframe Deliverable',
      instructions: 'Upload your complete curriculum map and interactive prototype screenshots.',
      due_date: '2026-12-15T23:59:00Z',
      max_points: 20,
      allowed_file_types: 'pdf,zip'
    }).lastInsertRowid);

    const assignLmsId = Number(insertAssignment.run({
      course_id: lmsCourseId,
      module_id: lmsMod1,
      title: 'Lab 3: Responsive Grid System',
      instructions: 'Submit a responsive 12-column course listing layout.',
      due_date: '2026-12-20T23:59:00Z',
      max_points: 20,
      allowed_file_types: 'pdf,zip,html'
    }).lastInsertRowid);

    const insertSub = database.prepare(`
      INSERT INTO assignment_submissions (assignment_id, student_id, submission_text, file_name, file_url, status, score, feedback, graded_by, graded_at)
      VALUES (@assignment_id, @student_id, @submission_text, @file_name, @file_url, @status, @score, @feedback, @graded_by, @graded_at)
    `);

    insertSub.run({
      assignment_id: assignHciId,
      student_id: sarahId,
      submission_text: 'Attached Figma export and heuristic checklist.',
      file_name: 'Curriculum_Prototype_Sarah.pdf',
      file_url: '/uploads/Curriculum_Prototype_Sarah.pdf',
      status: 'submitted',
      score: null,
      feedback: '',
      graded_by: null,
      graded_at: null
    });

    insertSub.run({
      assignment_id: assignHciId,
      student_id: lailaId,
      submission_text: 'Completed heuristic evaluation report.',
      file_name: 'Laila_HCI_Report.pdf',
      file_url: '/uploads/Laila_HCI_Report.pdf',
      status: 'graded',
      score: 19,
      feedback: 'Excellent heuristic coverage and clear visual hierarchy.',
      graded_by: monaId,
      graded_at: '2026-12-04T15:30:00Z'
    });

    insertSub.run({
      assignment_id: assignLmsId,
      student_id: sarahId,
      submission_text: 'Implemented responsive grid using PrimeNG.',
      file_name: 'Lab3_Grid_Sarah.zip',
      file_url: '/uploads/Lab3_Grid_Sarah.zip',
      status: 'graded',
      score: 19,
      feedback: 'Clean spacing and responsive breakpoints.',
      graded_by: poitrasId,
      graded_at: '2026-12-03T11:00:00Z'
    });

    // Assessments, Questions & Attempts
    const insertAssessment = database.prepare(`
      INSERT INTO assessments (course_id, module_id, title, description, time_limit_minutes, passing_score, due_date, published)
      VALUES (@course_id, @module_id, @title, @description, @time_limit_minutes, @passing_score, @due_date, 1)
    `);
    const quizLmsId = Number(insertAssessment.run({
      course_id: lmsCourseId,
      module_id: lmsMod2,
      title: 'Module 2 Quiz: LMS Architecture & UX',
      description: 'Verify your understanding of curriculum modeling and progress tracking.',
      time_limit_minutes: 30,
      passing_score: 60,
      due_date: '2026-12-18T18:00:00Z'
    }).lastInsertRowid);

    const quizHciId = Number(insertAssessment.run({
      course_id: hciCourseId,
      module_id: hciMod1,
      title: 'Midterm Assessment: Usability Heuristics',
      description: 'Core usability principles and interaction patterns.',
      time_limit_minutes: 25,
      passing_score: 60,
      due_date: '2026-12-16T18:00:00Z'
    }).lastInsertRowid);

    const insertQ = database.prepare(`
      INSERT INTO assessment_questions (assessment_id, prompt, question_type, options_json, correct_answer, points, position)
      VALUES (@assessment_id, @prompt, @question_type, @options_json, @correct_answer, @points, @position)
    `);

    const q1Id = Number(insertQ.run({
      assessment_id: quizLmsId,
      prompt: 'Which component pattern best supports tracking student progress across multi-module courses?',
      question_type: 'mcq',
      options_json: JSON.stringify([
        'Flat ungrouped list of external PDF links',
        'Hierarchical module accordion with completion state & progress bar',
        'Single-page static FAQ without status indicators',
        'Hidden admin-only database table'
      ]),
      correct_answer: 'Hierarchical module accordion with completion state & progress bar',
      points: 5,
      position: 1
    }).lastInsertRowid);

    const q2Id = Number(insertQ.run({
      assessment_id: quizLmsId,
      prompt: 'SQLite foreign keys are enabled automatically without PRAGMA foreign_keys = ON.',
      question_type: 'true_false',
      options_json: JSON.stringify(['True', 'False']),
      correct_answer: 'False',
      points: 5,
      position: 2
    }).lastInsertRowid);

    const hciQ1Id = Number(insertQ.run({
      assessment_id: quizHciId,
      prompt: 'Which Nielsen heuristic focuses on keeping users informed about system state?',
      question_type: 'mcq',
      options_json: JSON.stringify([
        'Visibility of system status',
        'Aesthetic and minimalist design',
        'Match between system and the real world',
        'Flexibility and efficiency of use'
      ]),
      correct_answer: 'Visibility of system status',
      points: 10,
      position: 1
    }).lastInsertRowid);

    database.prepare(`
      INSERT INTO assessment_attempts (assessment_id, student_id, answers_json, score, max_score, status, feedback, graded_by, submitted_at, graded_at)
      VALUES (@assessment_id, @student_id, @answers_json, @score, @max_score, @status, @feedback, @graded_by, @submitted_at, @graded_at)
    `).run({
      assessment_id: quizHciId,
      student_id: sarahId,
      answers_json: JSON.stringify({ [String(hciQ1Id)]: 'Visibility of system status' }),
      score: 10,
      max_score: 10,
      status: 'graded',
      feedback: 'Perfect answer.',
      graded_by: monaId,
      submitted_at: '2026-12-02T14:00:00Z',
      graded_at: '2026-12-02T14:00:00Z'
    });

    // Ensure q1Id/q2Id unused warning doesn't happen
    void q1Id;
    void q2Id;

    // Reviews
    const insertReview = database.prepare(`
      INSERT INTO course_reviews (course_id, student_id, rating, comment) VALUES (?, ?, ?, ?)
    `);
    insertReview.run(lmsCourseId, sarahId, 5, 'Very clear walkthrough of LMS architecture and module design.');
    insertReview.run(hciCourseId, lailaId, 5, 'Best practical HCI course with real prototyping labs.');
    insertReview.run(hciCourseId, omarId, 4, 'Great heuristics examples and helpful instructor feedback.');

    // Discussions
    const insertDisc = database.prepare(`
      INSERT INTO course_discussions (course_id, lesson_id, user_id, parent_id, content)
      VALUES (@course_id, @lesson_id, @user_id, @parent_id, @content)
    `);
    const rootDiscId = Number(insertDisc.run({
      course_id: lmsCourseId,
      lesson_id: lmsL3,
      user_id: sarahId,
      parent_id: null,
      content: 'Should assignment rubrics be attached per module or per lesson?'
    }).lastInsertRowid);
    insertDisc.run({
      course_id: lmsCourseId,
      lesson_id: lmsL3,
      user_id: poitrasId,
      parent_id: rootDiscId,
      content: 'Attach rubrics directly on each module assignment so students see them right before uploading.'
    });
  });

  insertAll();
}

const isCli = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isCli) {
  const database = createDatabase();
  initializeSchema(database);
  seedDatabase(database);
  database.close();

  const uploadDir = getUploadDir();
  mkdirSync(uploadDir, { recursive: true });
  const sampleFiles: Record<string, string> = {
    'Lecture_2_2_Slides.pdf': '%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n% Sample Lecture 2.2 Slides\n',
    'Curriculum_Starter_Kit.zip': 'PK\x05\x06' + '\x00'.repeat(18),
    'Curriculum_Prototype_Sarah.pdf': '%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n% Sample Sarah HCI Prototype Submission\n',
    'Laila_HCI_Report.pdf': '%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n% Sample Laila HCI Report Submission\n',
    'Lab3_Grid_Sarah.zip': 'PK\x05\x06' + '\x00'.repeat(18),
  };
  for (const [name, content] of Object.entries(sampleFiles)) {
    const filePath = join(uploadDir, name);
    if (!existsSync(filePath)) {
      writeFileSync(filePath, content, 'utf8');
    }
  }

  console.log('SQLite database seeded.');
}
