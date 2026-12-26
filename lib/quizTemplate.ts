/**
 * Shared Quiz Template for course editors (used in "Add a Course" guide
 * and inside the AI Quiz Importer).
 */

export const QUIZ_TEMPLATE_TEXT = `# CLP Learning Hub — Quiz Upload Template
# You can write questions in Word (.docx), PDF (.pdf), or plain text (.txt).
# Upload the file in Lesson Quiz -> "Import from File (AI)" and the AI will
# extract all questions, options, and correct answers automatically.
#
# Supported question types:
#   1. Multiple Choice (1 correct answer — also use for True/False)
#   2. Checkboxes (multiple correct answers)
#   3. Short Answer (written / typed answer)

---

Q1. [Multiple Choice] Which marker best reflects average blood sugar over the past 2–3 months?
A) Fasting Insulin
B) HbA1c
C) Triglycerides
D) hs-CRP
Answer: B

Q2. [Checkboxes] Which of the following support a healthy gut microbiome? (Select all that apply)
A) High-fiber plant diversity
B) Ultra-processed refined sugars
C) Fermented foods
D) Chronic sleep deprivation
Answer: A, C

Q3. [Multiple Choice] True or False: Sleep deprivation can reduce insulin sensitivity.
A) True
B) False
Answer: A

Q4. [Short Answer] What is the primary hormone responsible for moving glucose from the bloodstream into cells?
Answer: Insulin
`;

export function downloadQuizTemplate() {
  const blob = new Blob([QUIZ_TEMPLATE_TEXT], { type: "text/plain;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "CLP-Quiz-Template.txt";
  a.click();
  URL.revokeObjectURL(url);
}
