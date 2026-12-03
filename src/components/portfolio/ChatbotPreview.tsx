"use client";

import { useState } from "react";

type Props = { name: string; question: string; answer: string };

export function ChatbotPreview({ name, question, answer }: Props) {
  const [showExample, setShowExample] = useState(false);

  return (
    <section className="chatbot-preview" aria-label={name + " preview"}>
      <header><h2>{name}</h2><p>Interactive preview with a sample conversation. Live chat is closed.</p></header>
      <div className="chatbot-preview-messages" aria-live="polite">
        {showExample && (
          <>
            <p className="chatbot-preview-question"><strong>You</strong>{question}</p>
            <p><strong>Sample reply</strong>{answer}</p>
          </>
        )}
      </div>
      <button type="button" onClick={() => setShowExample(!showExample)}>
        {showExample ? "Reset preview" : question}
      </button>
    </section>
  );
}
