# Kuiz — AI Quiz Studio & Unlimited Assessment Engine

**Live Website:** [https://kuiz-dun.vercel.app](https://kuiz-dun.vercel.app)

**Kuiz** is an AI-powered quiz creation and assessment web application capable of generating **any type of quiz** tailored to your topic, exam format, language, or study notes—with **as many questions as you need** (from quick 5-question checks to 500-question marathons or **Endless Stream Mode**).

## Key Features

- **Any Quiz Topic, Syllabus, or Custom Study Notes**:
  - **Any Topic Prompt**: Generate quizzes on CS/Coding, Mathematics, Physics, Biology, History, Competitive Exams (UPSC, JEE, SAT, GATE), Languages, or niche subjects.
  - **From Notes & Files**: Paste study material or upload `.txt`, `.md`, `.csv`, or `.json` files to generate targeted questions directly from your content.
  - **Conversational AI Quiz Architect**: Chat in plain language (*"Give me a 40-question hard Python & SQL quiz with code scenarios"*) to build and launch custom quizzes in 1 click.
- **Unlimited / Arbitrary Question Counts (Live Batch Streaming)**:
  - Pick preset counts (`5`, `10`, `15`, `25`, `50`, `100`), enter **any custom count up to 500**, or switch to **Endless Stream Mode** (`∞`).
  - Uses progressive multi-batch background streaming so the first batch opens in seconds while remaining questions synthesize seamlessly without hitting LLM token limits.
  - Append `+5`, `+10`, `+25`, or `+50` additional questions on demand right inside any active or completed quiz.
- **5 Combinable Question Formats**:
  - **Multiple Choice (MCQ)**
  - **Multi-Select (Select all that apply)**
  - **True / False**
  - **Fill in the Blank / Short Answer**
  - **Code & Real-World Scenario Analysis**
- **4 Quiz Modes & Exam Rules**:
  - **Practice + AI Tutor**: Instant verification, hints, detailed explanations, and an inline **Ask AI Tutor** drawer on every question.
  - **Timed Exam**: Total exam timer or per-question timer, optional **Competitive Negative Marking (+4 / -1)**, question palette navigator, and review flags.
  - **Survival Streak**: 3 lives and live streak combos.
  - **Flashcard Deck**: Flip-card mode for rapid memorization.
- **Multi-Engine AI Support (Works Zero-Config Out of the Box)**:
  - Works immediately with zero setup via **Auto Instant Cloud AI + Built-in Synthesis Engine**, and supports **Google Gemini**, **Groq**, **OpenAI**, **OpenRouter**, or **Custom OpenAI-Compatible APIs** via `.env` or the in-app **AI Engine Settings** modal.
- **Export, Print & Library**:
  - Auto-saves progress locally, supports **Printable Exam / PDF Study Sheets**, **Markdown Answer Keys**, and **JSON Quiz Packs**.

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Optional Server Environment Variables (`.env.local`)

Kuiz works out of the box without keys, or you can configure server-wide keys:

```env
GEMINI_API_KEY=your_key_here
GROQ_API_KEY=your_key_here
OPENAI_API_KEY=your_key_here
OPENROUTER_API_KEY=your_key_here
```
