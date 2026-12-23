/*
 * Code snippets for code mode. Original snippets written for TypeFast.
 * Indent with spaces; indentation is shown but skipped while typing,
 * the way an editor auto-indents. Keep lines under ~60 characters.
 */
window.TF_CODE = {
  javascript: [
    `function debounce(fn, wait) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}`,
    `const totals = orders
  .filter(o => o.status === 'paid')
  .reduce((sum, o) => sum + o.amount, 0);
console.log(\`Revenue: \${totals.toFixed(2)}\`);`,
    `async function getUser(id) {
  const res = await fetch(\`/api/users/\${id}\`);
  if (!res.ok) throw new Error('Request failed');
  return res.json();
}`,
    `export function chunk(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}`
  ],
  python: [
    `def word_counts(text):
    counts = {}
    for word in text.lower().split():
        counts[word] = counts.get(word, 0) + 1
    return counts`,
    `import json

with open("config.json") as f:
    config = json.load(f)
print(config.get("name", "unknown"))`,
    `class Stack:
    def __init__(self):
        self.items = []

    def push(self, item):
        self.items.append(item)

    def pop(self):
        return self.items.pop()`,
    `squares = [n * n for n in range(10) if n % 2 == 0]
total = sum(squares)
print(f"Total of even squares: {total}")`
  ],
  sql: [
    `SELECT customer_id, COUNT(*) AS orders
FROM sales.orders
WHERE created_at >= DATE '2026-01-01'
GROUP BY customer_id
HAVING COUNT(*) > 5
ORDER BY orders DESC;`,
    `SELECT d.name, AVG(e.salary) AS avg_salary
FROM employees e
JOIN departments d ON d.id = e.department_id
GROUP BY d.name;`,
    `WITH ranked AS (
  SELECT id, score,
    ROW_NUMBER() OVER (ORDER BY score DESC) AS rn
  FROM results
)
SELECT id, score FROM ranked WHERE rn <= 10;`,
    `UPDATE accounts
SET status = 'inactive'
WHERE last_login < CURRENT_DATE - 90;`
  ]
};
