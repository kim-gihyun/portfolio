export const chatbotProjects = [
  {
    slug: "cc-chatbot",
    title: "CC Course Chatbot",
    kind: "Course assistant",
    appUrl: "https://cc-demo.179-197-244-59.sslip.io/owner-access",
    summary: "A course assistant for common questions about class logistics and course resources.",
    detail: "The goal is to answer recurring questions from approved course materials and point students to the relevant source.",
  },
  {
    slug: "flow-chatbot",
    title: "FLOW Chatbot",
    kind: "Resource assistant",
    appUrl: "https://flow-demo.179-197-244-59.sslip.io/",
    summary: "An assistant for finding and understanding resources in Shun Hing College’s FLOW app.",
    detail: "The first version is scoped to approved articles and videos, with links back to the originals.",
  },
] as const;
