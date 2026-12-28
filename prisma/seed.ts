import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || "admin@company.com").toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "AdminPassword123!";
  const adminName = process.env.SEED_ADMIN_NAME || "Security Administrator";

  const adminHash = await bcrypt.hash(adminPassword, 12);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      name: adminName,
      passwordHash: adminHash,
      role: "ADMIN",
      department: "Information Security",
      isActive: true,
    },
  });

  // Optional demo employee so admin & employee portals can be explored right away
  const demoEmployeeEmail = "employee@company.com";
  const demoEmployeeHash = await bcrypt.hash("Employee123!", 12);
  const demoEmployee = await prisma.user.upsert({
    where: { email: demoEmployeeEmail },
    update: {},
    create: {
      email: demoEmployeeEmail,
      name: "Alex Morgan",
      passwordHash: demoEmployeeHash,
      role: "EMPLOYEE",
      department: "Engineering",
      isActive: true,
    },
  });

  // Seed a sample published training module if none exists
  const existingTrainingCount = await prisma.training.count();
  if (existingTrainingCount === 0) {
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 14);

    const sampleTraining = await prisma.training.create({
      data: {
        title: "Phishing & Social Engineering Fundamentals",
        description:
          "Learn how to spot suspicious emails, verify urgent requests, avoid credential harvesting links, and report phishing attempts immediately.",
        category: "Phishing Defense",
        youtubeUrl: "https://www.youtube.com/watch?v=XBkzBrXlle0",
        youtubeVideoId: "XBkzBrXlle0",
        durationSeconds: 180,
        passingScorePercent: 75,
        maxAttempts: 3,
        pauseOnTabBlur: true,
        allowRewind: false,
        shuffleQuestions: true,
        status: "PUBLISHED",
        publishedAt: new Date(),
        defaultDueDate: dueDate,
        createdById: admin.id,
        questions: {
          create: [
            {
              orderIndex: 0,
              prompt:
                "You receive an urgent email claiming to be from the CEO asking you to buy gift cards or wire funds immediately. What is the safest first step?",
              explanation:
                "Always verify unusual or urgent financial requests through a separate, known-good communication channel (such as calling a trusted internal number).",
              options: {
                create: [
                  { orderIndex: 0, text: "Reply to the email asking if they are sure", isCorrect: false },
                  {
                    orderIndex: 1,
                    text: "Verify the request via an independent, trusted channel (e.g., phone or internal directory) before acting",
                    isCorrect: true,
                  },
                  { orderIndex: 2, text: "Process the request quickly so you don't delay the executive", isCorrect: false },
                  { orderIndex: 3, text: "Forward the email to your personal Gmail to review later", isCorrect: false },
                ],
              },
            },
            {
              orderIndex: 1,
              prompt:
                "Which of the following is a strong indicator that an email might be a phishing attempt?",
              explanation:
                "Mismatched sender domains, urgent threats of account suspension, and unexpected login links are classic phishing red flags.",
              options: {
                create: [
                  {
                    orderIndex: 0,
                    text: "The sender domain looks slightly misspelled and the message threatens immediate account suspension",
                    isCorrect: true,
                  },
                  { orderIndex: 1, text: "The email was sent during regular business hours", isCorrect: false },
                  { orderIndex: 2, text: "The email includes your organization's public footer", isCorrect: false },
                  { orderIndex: 3, text: "The email has a short subject line", isCorrect: false },
                ],
              },
            },
            {
              orderIndex: 2,
              prompt:
                "Before entering your corporate password on a web page linked from an email, what should you check?",
              explanation:
                "Never trust display text alone. Inspect the exact browser domain or navigate directly to the official portal via your own bookmark.",
              options: {
                create: [
                  { orderIndex: 0, text: "Whether the page displays the company logo", isCorrect: false },
                  {
                    orderIndex: 1,
                    text: "The exact domain name in the browser address bar—or open the official site directly from a bookmark instead",
                    isCorrect: true,
                  },
                  { orderIndex: 2, text: "Whether the page has a green or blue color scheme", isCorrect: false },
                  { orderIndex: 3, text: "Only whether the link text looks normal", isCorrect: false },
                ],
              },
            },
            {
              orderIndex: 3,
              prompt:
                "What should you do if you accidentally clicked a suspicious link or entered credentials on a suspected phishing page?",
              explanation:
                "Immediate reporting allows the security team to reset credentials, revoke active sessions, and protect other employees.",
              options: {
                create: [
                  { orderIndex: 0, text: "Close the browser tab and say nothing to avoid embarrassment", isCorrect: false },
                  { orderIndex: 1, text: "Wait until the end of the week to see if anything unusual happens", isCorrect: false },
                  {
                    orderIndex: 2,
                    text: "Report the incident immediately to IT / Information Security and change your password",
                    isCorrect: true,
                  },
                  { orderIndex: 3, text: "Reply to the phishing email asking them to delete your data", isCorrect: false },
                ],
              },
            },
          ],
        },
      },
    });

    await prisma.trainingAssignment.upsert({
      where: {
        userId_trainingId: {
          userId: demoEmployee.id,
          trainingId: sampleTraining.id,
        },
      },
      update: {},
      create: {
        userId: demoEmployee.id,
        trainingId: sampleTraining.id,
        status: "NOT_STARTED",
        dueDate,
      },
    });
  }

  console.log("Seed completed successfully:");
  console.log(`  Admin login:    ${adminEmail} / ${adminPassword}`);
  console.log(`  Employee login: ${demoEmployeeEmail} / Employee123!`);
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
