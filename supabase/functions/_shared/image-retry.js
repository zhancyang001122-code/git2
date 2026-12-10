export function retryableGeminiError(error) {
  return error?.retryable === true
}

export function nextGeminiAttempt(attempt, error, maxAttempts = 2) {
  const currentAttempt = Number(attempt)
  if (!Number.isInteger(currentAttempt) || currentAttempt < 1 || currentAttempt >= maxAttempts) return null
  return retryableGeminiError(error) ? currentAttempt + 1 : null
}
