let labels: Promise<Record<string, number[]>> | undefined
export async function rank(vector: Float32Array) {
  labels ??= fetch('/models/labels.json')
    .then(async (res) => {
      if (!res.ok) throw Error()
      return res.json() as Promise<Record<string, number[]>>
    })
    .catch((e) => {
      labels = undefined
      throw e
    })
  const norm = Math.sqrt(vector.reduce((a, b) => a + b * b, 0))
  if (!norm) throw Error('Couldn’t extract features from the item')
  return Object.entries(await labels)
    .map(([key, weights]) => ({
      key,
      score: weights.reduce((sum, w, i) => sum + w * vector[i], 0) / (10000 * norm),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
}
