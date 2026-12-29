import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import {
  createAssignment,
  createTraining,
  createUser,
  getAssignmentById,
  getUserByEmail,
  listTrainings,
  makeAssignmentId,
  newId,
} from "../src/lib/store";

// Load local .env automatically when running via `tsx scripts/seed-firestore.ts`
function loadDotEnv() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const idx = trimmed.indexOf("=");
    const key = trimmed.slice(0, idx).trim();
    let val = trimmed.slice(idx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadDotEnv();

  const adminEmail = (
    process.env.SEED_ADMIN_EMAIL || "ahossain@relisource.com"
  ).toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "Rel!@2021";
  const adminName = process.env.SEED_ADMIN_NAME || "Security Administrator";

  let admin = await getUserByEmail(adminEmail);
  if (!admin) {
    const adminHash = await bcrypt.hash(adminPassword, 10);
    admin = await createUser({
      email: adminEmail,
      name: adminName,
      passwordHash: adminHash,
      role: "ADMIN",
      department: "Information Security",
      isActive: true,
    });
    console.log(`Created Admin user: ${adminEmail}`);
  } else {
    console.log(`Admin user already exists: ${adminEmail}`);
  }

  const demoEmail = "employee@company.com";
  let demoEmployee = await getUserByEmail(demoEmail);
  if (!demoEmployee) {
    const demoHash = await bcrypt.hash("Employee123!", 10);
    demoEmployee = await createUser({
      email: demoEmail,
      name: "Alex Morgan",
      passwordHash: demoHash,
      role: "EMPLOYEE",
      department: "Engineering",
      isActive: true,
    });
    console.log(`Created demo Employee user: ${demoEmail}`);
  }

  const existingTrainings = await listTrainings();
  if (existingTrainings.length === 0) {
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 14);
    const dueIso = dueDate.toISOString();

    const training = await createTraining({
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
      publishedAt: new Date().toISOString(),
      defaultDueDate: dueIso,
      createdById: admin.id,
      questions: [
        {
          id: newId(),
          orderIndex: 0,
          prompt:
            "You receive an urgent email claiming to be from the CEO asking you to buy gift cards or wire funds immediately. What is the safest first step?",
          explanation:
            "Always verify unusual or urgent financial requests through a separate, known-good communication channel (such as calling a trusted internal number).",
          options: [
            {
              id: newId(),
              orderIndex: 0,
              text: "Reply to the email asking if they are sure",
              isCorrect: false,
            },
            {
              id: newId(),
              orderIndex: 1,
              text: "Verify the request via an independent, trusted channel (e.g., phone or internal directory) before acting",
              isCorrect: true,
            },
            {
              id: newId(),
              orderIndex: 2,
              text: "Process the request quickly so you don't delay the executive",
              isCorrect: false,
            },
            {
              id: newId(),
              orderIndex: 3,
              text: "Forward the email to your personal Gmail to review later",
              isCorrect: false,
            },
          ],
        },
        {
          id: newId(),
          orderIndex: 1,
          prompt:
            "Which of the following is a strong indicator that an email might be a phishing attempt?",
          explanation:
            "Mismatched sender domains, urgent threats of account suspension, and unexpected login links are classic phishing red flags.",
          options: [
            {
              id: newId(),
              orderIndex: 0,
              text: "The sender domain looks slightly misspelled and the message threatens immediate account suspension",
              isCorrect: true,
            },
            {
              id: newId(),
              orderIndex: 1,
              text: "The email was sent during regular business hours",
              isCorrect: false,
            },
            {
              id: newId(),
              orderIndex: 2,
              text: "The email includes your organization's public footer",
              isCorrect: false,
            },
            {
              id: newId(),
              orderIndex: 3,
              text: "The email has a short subject line",
              isCorrect: false,
            },
          ],
        },
        {
          id: newId(),
          orderIndex: 2,
          prompt:
            "Before entering your corporate password on a web page linked from an email, what should you check?",
          explanation:
            "Never trust display text alone. Inspect the exact browser domain or navigate directly to the official portal via your own bookmark.",
          options: [
            {
              id: newId(),
              orderIndex: 0,
              text: "Whether the page displays the company logo",
              isCorrect: false,
            },
            {
              id: newId(),
              orderIndex: 1,
              text: "The exact domain name in the browser address bar—or open the official site directly from a bookmark instead",
              isCorrect: true,
            },
            {
              id: newId(),
              orderIndex: 2,
              text: "Whether the page has a green or blue color scheme",
              isCorrect: false,
            },
            {
              id: newId(),
              orderIndex: 3,
              text: "Only whether the link text looks normal",
              isCorrect: false,
            },
          ],
        },
        {
          id: newId(),
          orderIndex: 3,
          prompt:
            "What should you do if you accidentally clicked a suspicious link or entered credentials on a suspected phishing page?",
          explanation:
            "Immediate reporting allows the security team to reset credentials, revoke active sessions, and protect other employees.",
          options: [
            {
              id: newId(),
              orderIndex: 0,
              text: "Close the browser tab and say nothing to avoid embarrassment",
              isCorrect: false,
            },
            {
              id: newId(),
              orderIndex: 1,
              text: "Wait until the end of the week to see if anything unusual happens",
              isCorrect: false,
            },
            {
              id: newId(),
              orderIndex: 2,
              text: "Report the incident immediately to IT / Information Security and change your password",
              isCorrect: true,
            },
            {
              id: newId(),
              orderIndex: 3,
              text: "Reply to the phishing email asking them to delete your data",
              isCorrect: false,
            },
          ],
        },
      ],
    });

    const assignmentId = makeAssignmentId(demoEmployee.id, training.id);
    const existingAssignment = await getAssignmentById(assignmentId);
    if (!existingAssignment) {
      await createAssignment({
        userId: demoEmployee.id,
        trainingId: training.id,
        dueDate: dueIso,
      });
    }
    console.log(`Seeded sample training: ${training.title}`);
  } else {
    console.log(`Skipped sample training (${existingTrainings.length} already exist).`);
  }

  console.log("Firestore seed completed successfully!");
}

main().catch((err) => {
  console.error("Firestore seed failed:", err);
  process.exit(1);
});
