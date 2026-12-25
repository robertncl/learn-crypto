/* Random selection for the final exam. Pure: pass `random` to make a draw repeatable. */

export function shuffle(list, random = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* One question from every module, then random others up to `length`, in random order.
   Each entry is { id: module, i: question index }. */
export function drawQuestions(quizzes, length, random = Math.random) {
  const byModule = Object.entries(quizzes).map(([id, list]) => shuffle(list.map((_, i) => ({ id, i })), random));
  const picked = byModule.map((list) => list[0]);
  const rest = shuffle(byModule.flatMap((list) => list.slice(1)), random);
  return shuffle([...picked, ...rest.slice(0, length - picked.length)], random);
}
