import bcrypt from 'bcryptjs';
import { connectDB } from './config/db.js';
import mongoose from 'mongoose';
import {
  User, Category, Task, Event, Transaction, Budget, JobApplication, Interview,
  PracticeLog, Document, Habit, HabitLog, Reminder, AiConversation, AiMessage,
} from './models/index.js';
import { addDays, dayKey, monthKey, startOfDay, startOfWeek } from './utils/dates.js';

const DEMO = { name: 'Aarav Mehta', email: 'demo@lifeos.app', password: 'lifeos123' };

await connectDB();

const stale = await User.findOne({ email: DEMO.email });
if (stale) {
  if (process.env.SEED_RESET !== 'true') {
    console.log('[seed] demo account already exists — nothing to do.');
    console.log('[seed] set SEED_RESET=true to wipe and re-seed its demo data.');
    await mongoose.disconnect();
    process.exit(0);
  }
  console.log('[seed] SEED_RESET=true — wiping existing demo data');
  const uid = stale._id;
  await Promise.all([
    Task.deleteMany({ userId: uid }), Event.deleteMany({ userId: uid }), Transaction.deleteMany({ userId: uid }),
    Budget.deleteMany({ userId: uid }), JobApplication.deleteMany({ userId: uid }), Interview.deleteMany({ userId: uid }),
    PracticeLog.deleteMany({ userId: uid }), Document.deleteMany({ userId: uid }), Habit.deleteMany({ userId: uid }),
    HabitLog.deleteMany({ userId: uid }), Reminder.deleteMany({ userId: uid }), Category.deleteMany({ userId: uid }),
    AiConversation.deleteMany({ userId: uid }), AiMessage.deleteMany({ userId: uid }),
  ]);
  await User.deleteOne({ _id: uid });
}

const user = await User.create({
  name: DEMO.name,
  email: DEMO.email,
  passwordHash: await bcrypt.hash(DEMO.password, 10),
  currency: 'INR',
  aiConsent: true,
  goals: ['Land a backend role by March', 'Save ₹40,000 this quarter', 'Read 20 pages daily'],
});

const uid = user._id;
const today = startOfDay();
const at = (dayOffset, hour = 10, minute = 0) => {
  const d = addDays(today, dayOffset);
  d.setHours(hour, minute, 0, 0);
  return d;
};

const cats = await Category.insertMany([
  { userId: uid, name: 'Deep work', type: 'task', color: '#3f6152' },
  { userId: uid, name: 'Admin', type: 'task', color: '#8a6a4f' },
  { userId: uid, name: 'Learning', type: 'task', color: '#5b6b8c' },
  { userId: uid, name: 'Food', type: 'expense', color: '#b4552d' },
  { userId: uid, name: 'Travel', type: 'expense', color: '#5b6b8c' },
  { userId: uid, name: 'Bills', type: 'expense', color: '#8a6a4f' },
  { userId: uid, name: 'Education', type: 'expense', color: '#3f6152' },
  { userId: uid, name: 'Shopping', type: 'expense', color: '#a8763e' },
  { userId: uid, name: 'Stipend', type: 'income', color: '#3f6152' },
  { userId: uid, name: 'Freelance', type: 'income', color: '#5b6b8c' },
]);
const cat = (name) => cats.find((c) => c.name === name)._id;

const tasks = await Task.insertMany([
  { userId: uid, title: 'Finish DSA sheet — trees section', dueAt: at(0, 11), priority: 'high', status: 'doing', categoryId: cat('Learning'), description: '12 problems remaining. Start with iterative traversals.' },
  { userId: uid, title: 'Send project report draft to guide', dueAt: at(0, 17), priority: 'high', status: 'todo', categoryId: cat('Admin') },
  { userId: uid, title: 'Revise Node.js event loop notes', dueAt: at(0, 21), priority: 'medium', status: 'todo', categoryId: cat('Learning'), recurrence: 'weekly' },
  { userId: uid, title: 'Pay electricity bill', dueAt: at(-1, 18), priority: 'high', status: 'todo', categoryId: cat('Admin') },
  { userId: uid, title: 'Update resume with LifeOS project', dueAt: at(1, 12), priority: 'medium', status: 'todo', categoryId: cat('Deep work') },
  { userId: uid, title: 'Mock interview with Riya', dueAt: at(2, 16), priority: 'high', status: 'todo', categoryId: cat('Learning') },
  { userId: uid, title: 'Submit internship form', dueAt: at(4, 23), priority: 'low', status: 'todo', categoryId: cat('Admin') },
  { userId: uid, title: 'Read 20 pages of Designing Data-Intensive Apps', dueAt: at(0, 8), priority: 'low', status: 'done', completedAt: at(0, 8), categoryId: cat('Learning') },
  { userId: uid, title: 'Morning run — 3 km', dueAt: at(0, 6), priority: 'medium', status: 'done', completedAt: at(0, 6) },
  { userId: uid, title: 'Weekly budget review', dueAt: at(-2, 20), priority: 'medium', status: 'done', completedAt: at(-2, 20), recurrence: 'weekly' },
  { userId: uid, title: 'Apply to Razorpay backend intern', dueAt: at(-3, 15), priority: 'high', status: 'done', completedAt: at(-3, 16) },
]);

await Event.insertMany([
  { userId: uid, title: 'Standup with mentor', startAt: at(0, 9, 30), endAt: at(0, 10), location: 'Google Meet', color: '#5b6b8c' },
  { userId: uid, title: 'Data Structures lab', startAt: at(0, 14), endAt: at(0, 16), location: 'Block C, Lab 2' },
  { userId: uid, title: 'Placement cell orientation', startAt: at(1, 11), endAt: at(1, 12, 30), location: 'Seminar Hall' },
  { userId: uid, title: 'Gym', startAt: at(-1, 19), endAt: at(-1, 20), location: 'Anytime Fitness', color: '#b4552d' },
  { userId: uid, title: 'Family dinner', startAt: at(3, 20), endAt: at(3, 22), location: 'Home' },
]);

const expenseRows = [
  ['Food', 340, -0, 'Lunch at campus canteen'],
  ['Travel', 120, 0, 'Auto to college'],
  ['Food', 260, -1, 'Dinner with friends'],
  ['Shopping', 1899, -2, 'Noise-cancelling earbuds'],
  ['Bills', 1450, -3, 'Electricity bill'],
  ['Education', 799, -4, 'Udemy course — system design'],
  ['Food', 180, -5, 'Coffee and sandwich'],
  ['Travel', 640, -6, 'Weekend train ticket'],
  ['Food', 420, -8, 'Groceries'],
  ['Bills', 599, -10, 'Mobile recharge'],
  ['Shopping', 2499, -12, 'Winter jacket'],
  ['Education', 1200, -14, 'GATE test series'],
  ['Food', 310, -16, 'Lunch'],
  ['Travel', 90, -18, 'Metro card top-up'],
  ['Bills', 850, -21, 'Internet bill'],
  ['Food', 520, -24, 'Birthday treat'],
  ['Shopping', 749, -27, 'Desk lamp'],
  ['Education', 450, -30, 'Reference book'],
];

await Transaction.insertMany([
  ...expenseRows.map(([categoryName, amount, day, note]) => ({
    userId: uid, amount, type: 'expense', categoryId: cat(categoryName), categoryName,
    date: at(day, 13), note, method: ['upi', 'cash', 'card'][Math.abs(day) % 3],
  })),
  { userId: uid, amount: 25000, type: 'income', categoryName: 'Stipend', date: at(-20, 10), note: 'Monthly internship stipend', method: 'bank' },
  { userId: uid, amount: 6000, type: 'income', categoryName: 'Freelance', date: at(-9, 18), note: 'Landing page for local bakery', method: 'upi' },
  { userId: uid, amount: 25000, type: 'income', categoryName: 'Stipend', date: new Date(new Date().getFullYear(), new Date().getMonth() - 1, 20), note: 'Previous month stipend', method: 'bank' },
  { userId: uid, amount: 3100, type: 'expense', categoryName: 'Food', date: new Date(new Date().getFullYear(), new Date().getMonth() - 1, 12), note: 'Prev month food', method: 'upi', categoryId: cat('Food') },
]);

await Budget.insertMany([
  { userId: uid, month: monthKey(), categoryName: 'Food', categoryId: cat('Food'), limitAmount: 4000 },
  { userId: uid, month: monthKey(), categoryName: 'Travel', categoryId: cat('Travel'), limitAmount: 2000 },
  { userId: uid, month: monthKey(), categoryName: 'Shopping', categoryId: cat('Shopping'), limitAmount: 3000 },
  { userId: uid, month: monthKey(), categoryName: 'Bills', categoryId: cat('Bills'), limitAmount: 3500 },
  { userId: uid, month: monthKey(), categoryName: 'Education', categoryId: cat('Education'), limitAmount: 2500 },
]);

const apps = await JobApplication.insertMany([
  { userId: uid, company: 'Razorpay', role: 'Backend Engineer Intern', jobUrl: 'https://razorpay.com/jobs', location: 'Bengaluru', source: 'linkedin', appliedAt: at(-3), status: 'interview', salary: 45000, nextActionAt: at(2) },
  { userId: uid, company: 'Zerodha', role: 'Software Engineer — Fresher', jobUrl: 'https://zerodha.com/careers', location: 'Bengaluru', source: 'company', appliedAt: at(-6), status: 'assessment', notes: 'Online assessment on HackerRank, 90 minutes.' },
  { userId: uid, company: 'Postman', role: 'Full Stack Intern', location: 'Remote', source: 'referral', appliedAt: at(-9), status: 'applied' },
  { userId: uid, company: 'Atlassian', role: 'Graduate Engineer', location: 'Bengaluru', source: 'campus', appliedAt: at(-14), status: 'rejected' },
  { userId: uid, company: 'CRED', role: 'Backend Developer', location: 'Bengaluru', source: 'linkedin', appliedAt: at(-1), status: 'saved' },
  { userId: uid, company: 'Freshworks', role: 'Product Engineer Trainee', location: 'Chennai', source: 'naukri', appliedAt: at(-18), status: 'offer', salary: 800000 },
  { userId: uid, company: 'Swiggy', role: 'SDE-1', location: 'Bengaluru', source: 'linkedin', appliedAt: at(-21), status: 'rejected' },
]);

await Interview.insertMany([
  { userId: uid, applicationId: apps[0]._id, scheduledAt: at(2, 15), round: 'Technical Round 2', mode: 'online', notes: 'Focus on system design basics and Node.js internals.' },
  { userId: uid, applicationId: apps[0]._id, scheduledAt: at(-2, 11), round: 'Technical Round 1', mode: 'online', outcome: 'cleared', notes: 'Asked about event loop, streams, MongoDB indexes.' },
  { userId: uid, applicationId: apps[1]._id, scheduledAt: at(4, 18), round: 'Assessment debrief', mode: 'phone', notes: 'Recruiter call to discuss OA score.' },
]);

await PracticeLog.insertMany([
  { userId: uid, topic: 'Arrays', problemName: 'Two Sum', difficulty: 'easy', practicedAt: at(0, 8), minutes: 20, result: 'solved' },
  { userId: uid, topic: 'Trees', problemName: 'Binary Tree Level Order', difficulty: 'medium', practicedAt: at(0, 9), minutes: 35, result: 'solved' },
  { userId: uid, topic: 'Graphs', problemName: 'Number of Islands', difficulty: 'medium', practicedAt: at(-1, 21), minutes: 45, result: 'partial' },
  { userId: uid, topic: 'DP', problemName: 'Longest Increasing Subsequence', difficulty: 'hard', practicedAt: at(-2, 22), minutes: 60, result: 'stuck' },
  { userId: uid, topic: 'Arrays', problemName: 'Container With Most Water', difficulty: 'medium', practicedAt: at(-3, 20), minutes: 30, result: 'solved' },
  { userId: uid, topic: 'Strings', problemName: 'Longest Palindromic Substring', difficulty: 'medium', practicedAt: at(-4, 19), minutes: 40, result: 'solved' },
  { userId: uid, topic: 'Trees', problemName: 'Lowest Common Ancestor', difficulty: 'medium', practicedAt: at(-5, 20), minutes: 25, result: 'solved' },
  { userId: uid, topic: 'OS', problemName: 'Producer Consumer with semaphores', difficulty: 'medium', practicedAt: at(-6, 18), minutes: 50, result: 'partial' },
]);

await Document.insertMany([
  { userId: uid, title: 'Aarav_Mehta_Resume.pdf', type: 'resume', folder: 'Career', tags: ['resume', 'backend'], fileName: 'Aarav_Mehta_Resume.pdf', mimeType: 'application/pdf', sizeBytes: 184320, notes: 'Updated with LifeOS project.' },
  { userId: uid, title: 'AWS Cloud Practitioner Certificate', type: 'certificate', folder: 'Certificates', tags: ['aws', 'cloud'], expiryDate: at(120), issueDate: at(-240) },
  { userId: uid, title: 'Semester 6 Marksheet', type: 'marksheet', folder: 'Academics', tags: ['college', 'sgpa'] },
  { userId: uid, title: 'Laptop Warranty — Dell Inspiron', type: 'warranty', folder: 'Warranty', tags: ['laptop', 'warranty'], expiryDate: at(21), issueDate: at(-344) },
  { userId: uid, title: 'Aadhaar Card', type: 'id', folder: 'Identity', tags: ['id', 'government'], expiryDate: at(900) },
  { userId: uid, title: 'Bike Insurance Renewal', type: 'bill', folder: 'Bills', tags: ['insurance', 'vehicle'], expiryDate: at(9) },
  { userId: uid, title: 'Course Completion — System Design', type: 'certificate', folder: 'Certificates', tags: ['udemy', 'system-design'], issueDate: at(-4) },
]);

const habits = await Habit.insertMany([
  { userId: uid, title: 'Read 20 pages', frequency: 'daily', targetCount: 1, color: '#8a6a4f', reminderAt: '21:30' },
  { userId: uid, title: 'Solve 2 DSA problems', frequency: 'daily', targetCount: 2, color: '#3f6152', reminderAt: '19:00' },
  { userId: uid, title: 'Workout', frequency: 'daily', targetCount: 1, color: '#b4552d', reminderAt: '07:00' },
  { userId: uid, title: 'No social media before 6pm', frequency: 'daily', targetCount: 1, color: '#5b6b8c', reminderAt: '09:00' },
  { userId: uid, title: 'Weekly review', frequency: 'weekly', targetCount: 1, color: '#8a6a4f', reminderAt: '18:00' },
]);

const habitLogs = [];
const patterns = [
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
  [1, 2, 3, 4, 5, 7, 8, 9, 10, 12],
  [2, 4, 6, 8, 10, 11, 13],
  [1, 3, 5, 7, 9, 11],
  [0, 7],
];
habits.forEach((h, idx) => {
  patterns[idx].forEach((offset) => {
    habitLogs.push({ habitId: h._id, userId: uid, logDate: dayKey(addDays(today, -offset)), completed: true });
  });
});
await HabitLog.insertMany(habitLogs);

await Reminder.insertMany([
  { userId: uid, entityType: 'task', entityId: tasks[1]._id, title: 'Due: Send project report draft to guide', remindAt: at(0, 16) },
  { userId: uid, entityType: 'document', entityId: (await Document.findOne({ userId: uid, title: 'Bike Insurance Renewal' }))._id, title: 'Bike Insurance Renewal expires soon', remindAt: at(1, 9) },
]);

const convo = await AiConversation.create({ userId: uid, title: 'What should I focus on today?' });
await AiMessage.insertMany([
  { conversationId: convo._id, userId: uid, role: 'user', message: 'What should I focus on today?' },
  {
    conversationId: convo._id, userId: uid, role: 'assistant',
    message: 'One task is overdue (pay electricity bill). Highest priority today is finishing the trees section of your DSA sheet, then sending the report draft to your guide before 5pm. You also have a 3:00pm interview round in two days — worth blocking an hour tomorrow for prep.',
    sources: [{ label: 'Finish DSA sheet — trees section', kind: 'task', id: String(tasks[0]._id) }],
  },
]);

console.log(`\n  Seeded demo account\n  email:    ${DEMO.email}\n  password: ${DEMO.password}\n`);
console.log(`  tasks ${await Task.countDocuments({ userId: uid })} · transactions ${await Transaction.countDocuments({ userId: uid })} · applications ${await JobApplication.countDocuments({ userId: uid })} · documents ${await Document.countDocuments({ userId: uid })} · habits ${habits.length}\n`);

await mongoose.disconnect();
