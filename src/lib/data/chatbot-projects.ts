export const chatbotProjects = [
  {
    slug: "cc-chatbot",
    title: "CC Course Chatbot",
    kind: "Course assistant",
    status: "Prototype in development",
    summary: "A course assistant for common questions about class logistics and course resources.",
    sampleQuestion: "What kinds of course questions can I ask?",
    sampleAnswer: "Start with questions about class logistics or course resources. The course assistant is designed to point you to approved materials.",
    detail: "The goal is to answer recurring questions from approved course materials and point students to the relevant source.",
  },
  {
    slug: "flow-chatbot",
    title: "FLOW Chatbot",
    kind: "Resource assistant",
    status: "In development",
    summary: "An assistant for finding and understanding resources in Shun Hing College’s FLOW app.",
    sampleQuestion: "How can I restart a habit after missing a few days?",
    sampleAnswer: "Pick one small action and attach it to a routine you already do. Try writing one line in your journal after brushing your teeth.",
    detail: "The first version is scoped to approved articles and videos, with links back to the originals.",
  },
] as const;
