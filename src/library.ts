import { get, set } from "idb-keyval";
export const categories =
  "Test Pass|Exam Test|Book Test|Current Affairs|NCERT Test|Previous Year Papers|Paid PDFs|Free PDFs|General Knowledge|Mathematics|Science|Reasoning|English|Hindi|Computer Knowledge|Mock Test|Daily Quiz|Scholarship Test|Job Preparation|Study Notes".split(
    "|",
  );
export type Material = {
  id: string;
  title: string;
  category: string;
  published: boolean;
  file: File;
  updated: number;
};
const samples = [
  [
    "Algebra essentials",
    "Mathematics",
    "To solve 2x + 6 = 14, subtract 6 from both sides and divide by 2. The result is x = 4.",
  ],
  [
    "The solar system",
    "Science",
    "The four rocky planets are Mercury, Venus, Earth and Mars.",
  ],
  [
    "Parts of speech",
    "English",
    "In 'Birds fly quickly', birds is a noun, fly is a verb and quickly is an adverb.",
  ],
  [
    "Indian geography",
    "General Knowledge",
    "The Western Ghats run parallel to the western coast of India.",
  ],
  [
    "Number series practice",
    "Reasoning",
    "Find the next term in 3, 6, 12, 24. Each term doubles, so the answer is 48.",
  ],
  [
    "Computer fundamentals",
    "Computer Knowledge",
    "RAM stores working data temporarily. Its contents are lost when power is removed.",
  ],
];
const key = "ytds-materials-v1";
export async function load(): Promise<Material[]> {
  const saved = await get<Material[]>(key);
  if (saved) return saved;
  const initial = samples.map(([title, category, body], i) => ({
    id: String(i),
    title,
    category,
    published: i % 3 !== 2,
    file: new File([body], title + ".txt", { type: "text/plain" }),
    updated: Date.now() - i * 86400000,
  }));
  await save(initial);
  return initial;
}
export const save = (items: Material[]) => set(key, items);
